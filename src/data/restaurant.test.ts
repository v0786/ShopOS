// P09 R01 — Restaurant menu & stock adapter verification.
//
// Verifies the restaurant service layer against the real schema: menu
// categories/modifier groups/recipe units (20261229000004 migration) over the
// shared E04 catalogue, getMenuItems joins and availability filtering, the
// fixed receiveRestaurantStock on the trusted E05A post_stock_receipt
// contract (batch lines land in the shared inventory_batches ledger), and the
// tenant/branch/staff authorization matrix on the menu tables.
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

describe('P09 R01 — restaurant menu & stock adapter', () => {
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

  async function createProduct(name: string, sku: string) {
    const rows = await queryAsUser<{ id: string }>(db, APEX_OWNER,
      `SELECT (public.create_product($1,$2,$3,NULL,'','','','Kitchen item','piece','',false,0,false,false,250,100)).id AS id`,
      [APEX_ORG, name, sku])
    return rows[0].id
  }

  describe('menu catalogue', () => {
    it('lists menu items with category and modifiers; hides unavailable items', async () => {
      const cat = await queryAsUser<{ id: string }>(db, APEX_OWNER,
        `INSERT INTO public.menu_categories (organization_id, name, sort_order) VALUES ($1,'Mains',1) RETURNING id`,
        [APEX_ORG])
      const categoryId = cat[0].id

      const itemId = await createProduct('Chicken Biryani', 'MENU-R01')
      const ingredientId = await createProduct('Basmati Rice Ingredient', 'ING-R01')
      await queryAsUser(db, APEX_OWNER,
        `UPDATE public.products SET store_id=$2, menu_category_id=$3, available=true, prep_time_minutes=20
         WHERE organization_id=$1 AND id=$4`,
        [APEX_ORG, APEX_STORE_DT, categoryId, itemId])

      const mod = await queryAsUser<{ id: string }>(db, APEX_OWNER,
        `INSERT INTO public.modifier_groups (organization_id, menu_item_id, name, required, min_selection, max_selection, options)
         VALUES ($1,$2,'Size',true,1,1,$3::jsonb) RETURNING id`,
        [APEX_ORG, itemId, JSON.stringify([
          { id: 'reg', name: 'Regular', priceDelta: 0, isDefault: true, available: true },
        ])])
      expect(mod).toHaveLength(1)

      await queryAsUser(db, APEX_OWNER,
        `INSERT INTO public.recipe_units (organization_id, menu_item_id, product_id, quantity, unit, wastage_percent)
         VALUES ($1,$2,$3,0.3,'kg',5)`,
        [APEX_ORG, itemId, ingredientId])

      // Unavailable sibling in the same category must not be listed.
      const offItemId = await createProduct('Garlic Naan', 'MENU-R02')
      await queryAsUser(db, APEX_OWNER,
        `UPDATE public.products SET store_id=$2, menu_category_id=$3, available=false, prep_time_minutes=5
         WHERE organization_id=$1 AND id=$4`,
        [APEX_ORG, APEX_STORE_DT, categoryId, offItemId])

      const items = await getMenuItems(clientFor(APEX_OWNER), APEX_OWNER, APEX_ORG, APEX_STORE_DT)
      expect(items).toHaveLength(1)
      expect(items[0].name).toBe('Chicken Biryani')
      expect(items[0].category).toBe('Mains')
      expect(items[0].price).toBe(250)
      expect(items[0].prepTimeMinutes).toBe(20)
      expect(items[0].available).toBe(true)
      expect(items[0].modifierCount).toBe(1)

      // Category filter narrows results; an unknown category returns none.
      const filtered = await getMenuItems(clientFor(APEX_OWNER), APEX_OWNER, APEX_ORG, APEX_STORE_DT, categoryId)
      expect(filtered).toHaveLength(1)
      const none = await getMenuItems(clientFor(APEX_OWNER), APEX_OWNER, APEX_ORG, APEX_STORE_DT,
        '00000000-0000-0000-0000-0000000000ff')
      expect(none).toHaveLength(0)
    })

    it('lets staff read but not manage menu configuration; denies cross-org reads', async () => {
      await queryAsUser(db, APEX_OWNER,
        `INSERT INTO public.menu_categories (organization_id, name, sort_order) VALUES ($1,'Beverages',2)`,
        [APEX_ORG])

      const staffRead = await queryAsUser<{ name: string }>(db, APEX_STAFF1,
        `SELECT name FROM public.menu_categories WHERE organization_id=$1`, [APEX_ORG])
      expect(staffRead.some(c => c.name === 'Beverages')).toBe(true)

      await expect(queryAsUser(db, APEX_STAFF1,
        `INSERT INTO public.menu_categories (organization_id, name) VALUES ($1,'Hack',0)`, [APEX_ORG]))
        .rejects.toThrow()

      const starRead = await queryAsUser<{ name: string }>(db, STAR_OWNER,
        `SELECT name FROM public.menu_categories WHERE organization_id=$1`, [APEX_ORG])
      expect(starRead).toHaveLength(0)
    })
  })

  describe('ingredient stock receipt (shared E05A contract)', () => {
    it('owner receives batch-tracked ingredient stock', async () => {
      const productId = await createProduct('Tomato', 'ING-R03')
      const result = await receiveRestaurantStock(clientFor(APEX_OWNER), APEX_OWNER, {
        organizationId: APEX_ORG,
        storeId: APEX_STORE_DT,
        supplierName: 'Veg Suppliers',
        invoiceNumber: 'RT-3001',
        invoiceDate: '2026-12-24',
        idempotencyKey: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
        lines: [{ productId, quantity: 12.5, unitCost: 30, batchNumber: 'B-TOM-1', expiryDate: '2026-12-31' }],
      }) as { status: string }
      expect(result.status).toBe('posted')

      const inv = await queryAsUser<{ quantity_on_hand: string }>(db, APEX_OWNER,
        `SELECT quantity_on_hand FROM public.store_inventory
         WHERE organization_id=$1 AND store_id=$2 AND product_id=$3`,
        [APEX_ORG, APEX_STORE_DT, productId])
      expect(Number(inv[0].quantity_on_hand)).toBe(12.5)

      const batches = await queryAsUser<{ c: string }>(db, APEX_OWNER,
        `SELECT count(*)::text AS c FROM public.inventory_batches
         WHERE organization_id=$1 AND product_id=$2 AND batch_number='B-TOM-1'`,
        [APEX_ORG, productId])
      expect(Number(batches[0].c)).toBe(1)
    })

    it('denies cross-tenant ingredient receipt', async () => {
      const productId = await createProduct('Onion', 'ING-R04')
      await expect(receiveRestaurantStock(clientFor(STAR_OWNER), STAR_OWNER, {
        organizationId: APEX_ORG,
        storeId: APEX_STORE_DT,
        supplierName: 'Star Veg',
        invoiceNumber: 'RT-3002',
        invoiceDate: '2026-12-24',
        lines: [{ productId, quantity: 1, unitCost: 10 }],
      })).rejects.toThrow(/Workspace access denied/)
    })
  })
})
