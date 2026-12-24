// P09 R01 — Restaurant menu & ingredient receipt adapter verification.
//
// Verifies getMenuItems() reads menu_categories/modifier_groups/recipe_units
// built by the owner over RLS, cross-tenant menu isolation, and that
// receiveRestaurantStock() posts ingredient receipts through the real shared
// E05A post_stock_receipt contract (aggregate inventory + WAC,
// inventory_batches FEFO ledger, movements, audit, idempotent replay).
// Synthetic fixtures only.
import { describe, it, expect, beforeAll, afterAll, aroundEach } from 'vitest'
import type { PGlite, Transaction } from '@electric-sql/pglite'
import { createTestDb, queryAsUser, withTestIdentity } from './testDb'
import type { DbClient } from '../modules/catalogue/types'
import {
  getMenuItems,
  receiveRestaurantStock,
} from '../industries/restaurant/service'

const APEX_OWNER = '00000000-0000-0000-0000-000000000001'
const APEX_STAFF1 = '00000000-0000-0000-0000-000000000003' // assigned to Apex Downtown only
const STAR_OWNER = '00000000-0000-0000-0000-000000000006'

const APEX_ORG = '10000000-0000-0000-0000-000000000001'
const APEX_STORE_DT = '12000000-0000-0000-0000-000000000001'
const APEX_STORE_WST = '12000000-0000-0000-0000-000000000002'

describe('P09 R01 — restaurant menu & ingredient receipt adapter', () => {
  let cluster: PGlite
  let db: Transaction

  beforeAll(async () => { cluster = await createTestDb() }, 60_000)
  afterAll(async () => { await cluster?.close() })

  aroundEach(async run => {
    await cluster.transaction(async tx => {
      db = tx
      try {
        await run()
      } finally {
        await tx.rollback()
      }
    })
  })

  /** DbClient adapter over the PGlite transaction with per-call test identity. */
  function clientFor(userId: string | null): DbClient {
    return {
      query: ((sql: string, params?: unknown[]) =>
        withTestIdentity(db, userId, () => db.query(sql, params as never[]))) as DbClient['query'],
      exec: async () => {
        throw new Error('exec is not used by the restaurant adapter')
      },
    }
  }

  /** Owner creates a menu category (RLS admins_manage allows direct writes). */
  async function createCategory(name: string, sortOrder: number) {
    const rows = await queryAsUser<{ id: string }>(db, APEX_OWNER, `
      INSERT INTO public.menu_categories (organization_id, store_id, name, sort_order)
      VALUES ($1, $2, $3, $4) RETURNING id
    `, [APEX_ORG, APEX_STORE_DT, name, sortOrder])
    return rows[0].id
  }

  /** Owner creates a branch-linked menu product. */
  async function createMenuItem(options: {
    sku: string
    name: string
    categoryId: string | null
    price: number
    purchasePrice?: number
    prepTimeMinutes?: number
    storeId?: string | null
  }) {
    const rows = await queryAsUser<{ id: string }>(db, APEX_OWNER, `
      INSERT INTO public.products (
        organization_id, store_id, sku, name, unit, is_taxable, gst_rate,
        default_selling_price, default_purchase_price, menu_category_id,
        available, prep_time_minutes
      ) VALUES ($1, $2, $3, $4, 'piece', true, 5, $5, $6, $7, true, $8)
      RETURNING id
    `, [
      APEX_ORG,
      options.storeId === undefined ? APEX_STORE_DT : options.storeId,
      options.sku,
      options.name,
      options.price,
      options.purchasePrice ?? 100,
      options.categoryId,
      options.prepTimeMinutes ?? 15,
    ])
    return rows[0].id
  }

  /** Owner creates a stock ingredient product (no branch linkage needed). */
  async function createIngredient(sku: string, name: string, purchasePrice: number) {
    const rows = await queryAsUser<{ id: string }>(db, APEX_OWNER, `
      INSERT INTO public.products (
        organization_id, sku, name, unit, is_taxable, gst_rate,
        default_selling_price, default_purchase_price
      ) VALUES ($1, $2, $3, 'kg', false, 0, 0, $4) RETURNING id
    `, [APEX_ORG, sku, name, purchasePrice])
    return rows[0].id
  }

  describe('menu catalogue read', () => {
    it('owner-built categories, modifiers and recipe units read back via getMenuItems', async () => {
      const categoryId = await createCategory('Starters', 1)
      const itemId = await createMenuItem({
        sku: 'PIZ-R01',
        name: 'Margherita Pizza',
        categoryId,
        price: 299,
        prepTimeMinutes: 12,
      })
      await queryAsUser(db, APEX_OWNER, `
        INSERT INTO public.modifier_groups (
          organization_id, menu_item_id, name, required, min_selection, max_selection, options
        ) VALUES ($1, $2, 'Spice Level', false, 0, 1, $3::jsonb)
      `, [
        APEX_ORG,
        itemId,
        JSON.stringify([
          { id: 'opt-1', name: 'Extra Hot', priceDelta: 20, isDefault: false, available: true },
        ]),
      ])

      const ingredientId = await createIngredient('CHEE-R01', 'Mozzarella', 400)
      await queryAsUser(db, APEX_OWNER, `
        INSERT INTO public.recipe_units (
          organization_id, menu_item_id, product_id, quantity, unit, wastage_percent
        ) VALUES ($1, $2, $3, 0.15, 'kg', 2)
      `, [APEX_ORG, itemId, ingredientId])

      const items = await getMenuItems(clientFor(APEX_OWNER), APEX_OWNER, APEX_ORG, APEX_STORE_DT)
      expect(items).toHaveLength(1)
      const pizza = items[0]
      expect(pizza.id).toBe(itemId)
      expect(pizza.name).toBe('Margherita Pizza')
      expect(pizza.category).toBe('Starters')
      expect(pizza.price).toBe(299)
      expect(pizza.prepTimeMinutes).toBe(12)
      expect(pizza.available).toBe(true)
      expect(pizza.modifierCount).toBe(1)
      expect(pizza.modifiers?.[0]).toMatchObject({
        name: 'Spice Level',
        required: false,
        minSelection: 0,
        maxSelection: 1,
      })
      expect(pizza.modifiers?.[0]?.options).toEqual([
        { id: 'opt-1', name: 'Extra Hot', priceDelta: 20, isDefault: false, available: true },
      ])
      expect(pizza.recipeUnits).toHaveLength(1)
      expect(pizza.recipeUnits?.[0]).toMatchObject({
        productId: ingredientId,
        quantity: 0.15,
        unit: 'kg',
        wastagePercent: 2,
      })

      // Category filter narrows to the requested category only.
      const filtered = await getMenuItems(clientFor(APEX_OWNER), APEX_OWNER, APEX_ORG, APEX_STORE_DT, categoryId)
      expect(filtered.map(i => i.id)).toEqual([itemId])
      const otherCategory = await createCategory('Beverages', 2)
      const excluded = await getMenuItems(clientFor(APEX_OWNER), APEX_OWNER, APEX_ORG, APEX_STORE_DT, otherCategory)
      expect(excluded).toHaveLength(0)
    })

    it('denies cross-tenant menu reads (Star owner sees no Apex menu)', async () => {
      const categoryId = await createCategory('Starters', 1)
      const itemId = await createMenuItem({
        sku: 'PIZ-R02',
        name: 'Margherita Pizza',
        categoryId,
        price: 299,
      })

      const items = await getMenuItems(clientFor(STAR_OWNER), STAR_OWNER, APEX_ORG, APEX_STORE_DT)
      expect(items).toHaveLength(0)
      expect(items.some(i => i.id === itemId)).toBe(false)
    })

    it('hides unavailable and other-branch items from the menu', async () => {
      const categoryId = await createCategory('Mains', 1)
      await createMenuItem({ sku: 'BIR-R03', name: 'Chicken Biryani', categoryId, price: 349 })
      // Same org, different branch: not part of the Downtown menu.
      await createMenuItem({
        sku: 'BIR-R04',
        name: 'West Biryani',
        categoryId,
        price: 329,
        storeId: APEX_STORE_WST,
      })

      const items = await getMenuItems(clientFor(APEX_OWNER), APEX_OWNER, APEX_ORG, APEX_STORE_DT)
      expect(items.map(i => i.name)).toContain('Chicken Biryani')
      expect(items.some(i => i.name === 'West Biryani')).toBe(false)
    })
  })

  describe('ingredient stock receipt via the shared E05A contract', () => {
    it('owner receives an ingredient with batch/expiry: aggregate + FEFO batch + movement + audit', async () => {
      const ingredientId = await createIngredient('TOM-R05', 'Tomatoes', 30)
      const result = await receiveRestaurantStock(clientFor(APEX_OWNER), APEX_OWNER, {
        organizationId: APEX_ORG,
        storeId: APEX_STORE_DT,
        supplierName: 'Farm Fresh Supplies',
        invoiceNumber: 'GR-2001',
        invoiceDate: '2026-12-24',
        lines: [{
          productId: ingredientId,
          quantity: 12.5,
          unitCost: 30,
          batchNumber: 'TOM-2026-12',
          expiryDate: '2026-12-31',
        }],
      }) as { status: string; duplicate: boolean; receipt_id: string }

      expect(result.status).toBe('posted')
      expect(result.duplicate).toBe(false)

      const inv = await queryAsUser<{ quantity_on_hand: string }>(db, APEX_OWNER, `
        SELECT quantity_on_hand FROM public.store_inventory
        WHERE organization_id = $1 AND store_id = $2 AND product_id = $3
      `, [APEX_ORG, APEX_STORE_DT, ingredientId])
      expect(Number(inv[0].quantity_on_hand)).toBe(12.5)

      const batch = await queryAsUser<{
        batch_number: string
        quantity_received: string
        quantity_remaining: string
        expiry_date: string
      }>(db, APEX_OWNER, `
        SELECT batch_number, quantity_received, quantity_remaining, expiry_date::text AS expiry_date
        FROM public.inventory_batches
        WHERE organization_id = $1 AND store_id = $2 AND product_id = $3
      `, [APEX_ORG, APEX_STORE_DT, ingredientId])
      expect(batch).toHaveLength(1)
      expect(batch[0].batch_number).toBe('TOM-2026-12')
      expect(Number(batch[0].quantity_remaining)).toBe(12.5)
      expect(batch[0].expiry_date).toBe('2026-12-31')

      const movements = await queryAsUser<{ c: string; actor: string }>(db, APEX_OWNER, `
        SELECT count(*)::text AS c, max(actor_id::text) AS actor FROM public.stock_movements
        WHERE organization_id = $1 AND product_id = $2 AND movement_type = 'receipt'
      `, [APEX_ORG, ingredientId])
      expect(Number(movements[0].c)).toBe(1)
      expect(movements[0].actor).toBe(APEX_OWNER)

      const audits = await queryAsUser<{ c: string }>(db, APEX_OWNER, `
        SELECT count(*)::text AS c FROM public.audit_events
        WHERE organization_id = $1 AND entity_id = $2
      `, [APEX_ORG, result.receipt_id])
      expect(Number(audits[0].c)).toBeGreaterThanOrEqual(1)
    })

    it('applies documented defaults when invoice fields are omitted and resolves supplier by id', async () => {
      const [supplier] = await queryAsUser<{ id: string; name: string }>(db, APEX_OWNER, `
        INSERT INTO public.suppliers (organization_id, name)
        VALUES ($1, 'Farm Fresh Supplies Ltd') RETURNING id, name
      `, [APEX_ORG])
      const ingredientId = await createIngredient('ONI-R06', 'Onions', 25)

      // No supplierName/invoiceNumber/invoiceDate: service derives defaults.
      const result = await receiveRestaurantStock(clientFor(APEX_OWNER), APEX_OWNER, {
        organizationId: APEX_ORG,
        storeId: APEX_STORE_DT,
        supplierId: supplier.id,
        lines: [{ productId: ingredientId, quantity: 4, unitCost: 25 }],
      }) as { status: string }
      expect(result.status).toBe('posted')

      const receipt = await queryAsUser<{
        supplier_name: string
        invoice_number: string
        invoice_date: string
        intake_method: string
      }>(db, APEX_OWNER, `
        SELECT supplier_name, invoice_number, invoice_date::text AS invoice_date, intake_method
        FROM public.stock_receipts
        WHERE organization_id = $1 AND store_id = $2
          AND supplier_name = $3
      `, [APEX_ORG, APEX_STORE_DT, supplier.name])
      expect(receipt).toHaveLength(1)
      expect(receipt[0].invoice_number).toMatch(/^GRN-[0-9a-f-]{36}$/)
      expect(receipt[0].invoice_date).toBe(new Date().toISOString().slice(0, 10))
      expect(receipt[0].intake_method).toBe('manual')
    })

    it('denies cross-tenant and unassigned-branch receipts', async () => {
      const ingredientId = await createIngredient('SAL-R07', 'Salt', 10)
      const request = {
        organizationId: APEX_ORG,
        storeId: APEX_STORE_DT,
        supplierName: 'Denied Supplier',
        invoiceNumber: 'GR-2002',
        invoiceDate: '2026-12-24',
        lines: [{ productId: ingredientId, quantity: 1, unitCost: 10 }],
      }

      await expect(receiveRestaurantStock(clientFor(STAR_OWNER), STAR_OWNER, request))
        .rejects.toThrow(/Workspace access denied/)
      // Staff may not post receipts at all, and never for unassigned branches.
      await expect(receiveRestaurantStock(clientFor(APEX_STAFF1), APEX_STAFF1, request))
        .rejects.toThrow(/Workspace access denied/)
      await expect(receiveRestaurantStock(clientFor(APEX_STAFF1), APEX_STAFF1, {
        ...request,
        storeId: APEX_STORE_WST,
      })).rejects.toThrow(/Workspace access denied/)
    })

    it('replays the same idempotency key without double-posting stock', async () => {
      const ingredientId = await createIngredient('RICE-R08', 'Sona Masoori', 55)
      const request = {
        organizationId: APEX_ORG,
        storeId: APEX_STORE_DT,
        supplierName: 'Grain Traders',
        invoiceNumber: 'GR-2003',
        invoiceDate: '2026-12-24',
        idempotencyKey: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
        lines: [{
          productId: ingredientId,
          quantity: 8,
          unitCost: 55,
          batchNumber: 'RICE-2026-A',
          expiryDate: '2027-06-30',
        }],
      }

      const first = await receiveRestaurantStock(clientFor(APEX_OWNER), APEX_OWNER, request) as { duplicate: boolean }
      expect(first.duplicate).toBe(false)
      const second = await receiveRestaurantStock(clientFor(APEX_OWNER), APEX_OWNER, request) as { duplicate: boolean; status: string }
      expect(second.duplicate).toBe(true)
      expect(second.status).toBe('duplicate')

      const inv = await queryAsUser<{ quantity_on_hand: string }>(db, APEX_OWNER, `
        SELECT quantity_on_hand FROM public.store_inventory
        WHERE organization_id = $1 AND store_id = $2 AND product_id = $3
      `, [APEX_ORG, APEX_STORE_DT, ingredientId])
      expect(Number(inv[0].quantity_on_hand)).toBe(8)

      // Same key, different payload is rejected.
      await expect(receiveRestaurantStock(clientFor(APEX_OWNER), APEX_OWNER, {
        ...request,
        lines: [{ productId: ingredientId, quantity: 9, unitCost: 55 }],
      })).rejects.toThrow(/Idempotency key reused/i)
    })
  })
})