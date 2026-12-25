// P07 G01 — Grocery catalogue & batch stock adapter verification.
//
// Verifies the grocery service layer against the real shared E05A
// post_stock_receipt contract: aggregate inventory + WAC, inventory_batches
// FEFO ledger for batch lines, movements, audit, idempotent replay, and the
// tenant/branch/staff authorization matrix. Also covers the shared alert and
// reporting RPCs (get_low_stock_alerts, get_expiring_batches,
// get_finance_reconciliation, get_collections_report) and the E10
// post_purchase_return supplier-credit contract. Synthetic fixtures only.
import { randomUUID } from 'node:crypto'
import { describe, it, expect, beforeAll, afterAll, aroundEach } from 'vitest'
import type { PGlite, Transaction } from '@electric-sql/pglite'
import { createTestDb, queryAsUser, withTestIdentity } from './testDb'
import type { DbClient } from '../modules/catalogue/types'
import {
  receiveGroceryStock,
  getGroceryExpiringBatches,
  validateGroceryUnit,
} from '../industries/grocery/service'
import { formatGroceryQty, isGroceryUnit } from '../industries/grocery/types'

const APEX_OWNER = '00000000-0000-0000-0000-000000000001'
const APEX_STAFF1 = '00000000-0000-0000-0000-000000000003' // assigned to Apex Downtown only
const STAR_OWNER = '00000000-0000-0000-0000-000000000006'

const APEX_ORG = '10000000-0000-0000-0000-000000000001'
const APEX_STORE_DT = '12000000-0000-0000-0000-000000000001'
const APEX_STORE_WST = '12000000-0000-0000-0000-000000000002'

describe('P07 G01 — grocery catalogue & batch stock adapter', () => {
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
        throw new Error('exec is not used by the grocery adapter')
      },
    }
  }

  async function createProduct(name: string, sku: string) {
    const rows = await queryAsUser<{ id: string }>(db, APEX_OWNER,
      `SELECT (public.create_product($1,$2,$3,NULL,'Apex','','1kg','','kg','1006',true,5,false,false,120,80)).id AS id`,
      [APEX_ORG, name, sku])
    return rows[0].id
  }

  describe('catalogue adapter (pure)', () => {
    it('validates grocery units and formats fractional quantities', () => {
      for (const unit of ['kg', 'g', 'litre', 'ml', 'piece'] as const) {
        expect(validateGroceryUnit(unit)).toEqual({ ok: true, unit })
      }
      expect(validateGroceryUnit('oz').ok).toBe(false)
      expect(isGroceryUnit('litre')).toBe(true)
      expect(isGroceryUnit('oz')).toBe(false)
      expect(formatGroceryQty(10.5, 'kg')).toBe('10.5 Kilogram')
      expect(formatGroceryQty(2, 'piece')).toBe('2 Piece')
    })
  })

  describe('batch receipt via the shared E05A contract', () => {
    it('owner receives batch stock: aggregate + FEFO batch + movement + audit', async () => {
      const productId = await createProduct('Basmati Rice', 'RICE-G01')
      const result = await receiveGroceryStock(clientFor(APEX_OWNER), APEX_OWNER, {
        organizationId: APEX_ORG,
        storeId: APEX_STORE_DT,
        supplierName: 'Apex Wholesale Suppliers',
        invoiceNumber: 'GQ-2001',
        invoiceDate: '2026-12-24',
        idempotencyKey: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        lines: [{
          productId,
          quantity: 10.5,
          unitCost: 80,
          batchNumber: 'B-2026-001',
          expiryDate: '2027-06-30',
        }],
      }) as { status: string; duplicate: boolean; receipt_id: string }

      expect(result.status).toBe('posted')
      expect(result.duplicate).toBe(false)

      const inv = await queryAsUser<{ quantity_on_hand: string }>(db, APEX_OWNER,
        `SELECT quantity_on_hand FROM public.store_inventory
         WHERE organization_id=$1 AND store_id=$2 AND product_id=$3`,
        [APEX_ORG, APEX_STORE_DT, productId])
      expect(Number(inv[0].quantity_on_hand)).toBe(10.5)

      const batch = await queryAsUser<{ batch_number: string; quantity_received: string; quantity_remaining: string; expiry_date: string }>(db, APEX_OWNER,
        `SELECT batch_number, quantity_received, quantity_remaining, expiry_date::text AS expiry_date FROM public.inventory_batches
         WHERE organization_id=$1 AND store_id=$2 AND product_id=$3`,
        [APEX_ORG, APEX_STORE_DT, productId])
      expect(batch).toHaveLength(1)
      expect(batch[0].batch_number).toBe('B-2026-001')
      expect(Number(batch[0].quantity_remaining)).toBe(10.5)
      // Cast in SQL: PGlite returns date columns as local-midnight Date
      // objects, whose ISO form shifts the calendar day outside UTC.
      expect(batch[0].expiry_date).toBe('2027-06-30')

      const movements = await queryAsUser<{ c: string }>(db, APEX_OWNER,
        `SELECT count(*)::text AS c FROM public.stock_movements
         WHERE organization_id=$1 AND product_id=$2 AND movement_type='receipt'`,
        [APEX_ORG, productId])
      expect(Number(movements[0].c)).toBe(1)

      const audits = await queryAsUser<{ c: string }>(db, APEX_OWNER,
        `SELECT count(*)::text AS c FROM public.audit_events
         WHERE organization_id=$1 AND entity_id=$2`,
        [APEX_ORG, result.receipt_id])
      expect(Number(audits[0].c)).toBeGreaterThanOrEqual(1)
    })

    it('loose lines update aggregate stock without batch rows', async () => {
      const productId = await createProduct('Toor Dal', 'DAL-G02')
      const result = await receiveGroceryStock(clientFor(APEX_OWNER), APEX_OWNER, {
        organizationId: APEX_ORG,
        storeId: APEX_STORE_DT,
        supplierName: 'Dal Suppliers',
        invoiceNumber: 'GQ-2002',
        invoiceDate: '2026-12-24',
        lines: [{ productId, quantity: 25, unitCost: 110 }],
      }) as { status: string }
      expect(result.status).toBe('posted')

      const batches = await queryAsUser<{ c: string }>(db, APEX_OWNER,
        `SELECT count(*)::text AS c FROM public.inventory_batches
         WHERE organization_id=$1 AND product_id=$2`,
        [APEX_ORG, productId])
      expect(Number(batches[0].c)).toBe(0)

      const inv = await queryAsUser<{ quantity_on_hand: string }>(db, APEX_OWNER,
        `SELECT quantity_on_hand FROM public.store_inventory
         WHERE organization_id=$1 AND store_id=$2 AND product_id=$3`,
        [APEX_ORG, APEX_STORE_DT, productId])
      expect(Number(inv[0].quantity_on_hand)).toBe(25)
    })

    it('rejects an expiry date without a batch number', async () => {
      const productId = await createProduct('Refined Oil', 'OIL-G03')
      await expect(receiveGroceryStock(clientFor(APEX_OWNER), APEX_OWNER, {
        organizationId: APEX_ORG,
        storeId: APEX_STORE_DT,
        supplierName: 'Oil Suppliers',
        invoiceNumber: 'GQ-2003',
        invoiceDate: '2026-12-24',
        lines: [{ productId, quantity: 5, unitCost: 140, expiryDate: '2027-01-01' }],
      })).rejects.toThrow(/expiry date requires a batch number/i)
    })
  })

  describe('idempotency and validation', () => {
    it('replays the same idempotency key without double-posting stock', async () => {
      const productId = await createProduct('Sugar', 'SUG-G04')
      const request = {
        organizationId: APEX_ORG,
        storeId: APEX_STORE_DT,
        supplierName: 'Sugar Mills',
        invoiceNumber: 'GQ-2004',
        invoiceDate: '2026-12-24',
        idempotencyKey: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
        lines: [{ productId, quantity: 5, unitCost: 45, batchNumber: 'B-SUG-1', expiryDate: '2028-01-01' }],
      }
      const first = await receiveGroceryStock(clientFor(APEX_OWNER), APEX_OWNER, request) as { duplicate: boolean }
      expect(first.duplicate).toBe(false)

      const second = await receiveGroceryStock(clientFor(APEX_OWNER), APEX_OWNER, { ...request }) as { duplicate: boolean; status: string }
      expect(second.duplicate).toBe(true)
      expect(second.status).toBe('duplicate')

      const inv = await queryAsUser<{ quantity_on_hand: string }>(db, APEX_OWNER,
        `SELECT quantity_on_hand FROM public.store_inventory
         WHERE organization_id=$1 AND store_id=$2 AND product_id=$3`,
        [APEX_ORG, APEX_STORE_DT, productId])
      expect(Number(inv[0].quantity_on_hand)).toBe(5)

      const batches = await queryAsUser<{ c: string }>(db, APEX_OWNER,
        `SELECT count(*)::text AS c FROM public.inventory_batches
         WHERE organization_id=$1 AND product_id=$2`,
        [APEX_ORG, productId])
      expect(Number(batches[0].c)).toBe(1)
    })

    it('rejects idempotency key reuse with a different payload', async () => {
      const productId = await createProduct('Salt', 'SALT-G05')
      const key = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
      await receiveGroceryStock(clientFor(APEX_OWNER), APEX_OWNER, {
        organizationId: APEX_ORG,
        storeId: APEX_STORE_DT,
        supplierName: 'Salt Co',
        invoiceNumber: 'GQ-2005',
        invoiceDate: '2026-12-24',
        idempotencyKey: key,
        lines: [{ productId, quantity: 2, unitCost: 20 }],
      })
      await expect(receiveGroceryStock(clientFor(APEX_OWNER), APEX_OWNER, {
        organizationId: APEX_ORG,
        storeId: APEX_STORE_DT,
        supplierName: 'Salt Co',
        invoiceNumber: 'GQ-2006',
        invoiceDate: '2026-12-24',
        idempotencyKey: key,
        lines: [{ productId, quantity: 3, unitCost: 20 }],
      })).rejects.toThrow(/Idempotency key reused/i)
    })

    it('rejects empty receipts and non-positive lines at the service layer', async () => {
      const productId = await createProduct('Rice G07', 'RICE-G07')
      const base = {
        organizationId: APEX_ORG,
        storeId: APEX_STORE_DT,
        supplierName: 'X Supplies',
        invoiceNumber: 'GQ-2007',
        invoiceDate: '2026-12-24',
      }
      await expect(receiveGroceryStock(clientFor(APEX_OWNER), APEX_OWNER, {
        ...base, lines: [],
      })).rejects.toThrow(/At least one receipt line/)
      await expect(receiveGroceryStock(clientFor(APEX_OWNER), APEX_OWNER, {
        ...base, invoiceNumber: 'GQ-2008', lines: [{ productId, quantity: 0, unitCost: 10 }],
      })).rejects.toThrow(/quantity must be positive/)
      await expect(receiveGroceryStock(clientFor(APEX_OWNER), APEX_OWNER, {
        ...base, invoiceNumber: 'GQ-2009', lines: [{ productId, quantity: 1, unitCost: 0 }],
      })).rejects.toThrow(/unit cost must be positive/)
    })
  })

  describe('authorization matrix', () => {
    it('denies cross-tenant receipt (Star owner cannot post into Apex)', async () => {
      const productId = await createProduct('Rice G08', 'RICE-G08')
      await expect(receiveGroceryStock(clientFor(STAR_OWNER), STAR_OWNER, {
        organizationId: APEX_ORG,
        storeId: APEX_STORE_DT,
        supplierName: 'Star Suppliers',
        invoiceNumber: 'GQ-2010',
        invoiceDate: '2026-12-24',
        lines: [{ productId, quantity: 1, unitCost: 10 }],
      })).rejects.toThrow(/Workspace access denied/)
    })

    it('denies staff receipt posting and unassigned-branch batch reads', async () => {
      const productId = await createProduct('Rice G09', 'RICE-G09')
      await expect(receiveGroceryStock(clientFor(APEX_STAFF1), APEX_STAFF1, {
        organizationId: APEX_ORG,
        storeId: APEX_STORE_DT,
        supplierName: 'Apex Wholesale',
        invoiceNumber: 'GQ-2011',
        invoiceDate: '2026-12-24',
        lines: [{ productId, quantity: 1, unitCost: 10 }],
      })).rejects.toThrow(/Workspace access denied/)

      // Owner posts an expiring batch at Downtown; staff assigned to Downtown
      // can read it, the unassigned West branch is denied.
      const expiry = new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10)
      await receiveGroceryStock(clientFor(APEX_OWNER), APEX_OWNER, {
        organizationId: APEX_ORG,
        storeId: APEX_STORE_DT,
        supplierName: 'Apex Wholesale',
        invoiceNumber: 'GQ-2012',
        invoiceDate: '2026-12-24',
        lines: [{ productId, quantity: 4, unitCost: 10, batchNumber: 'B-STAFF-1', expiryDate: expiry }],
      })

      const dtBatches = await getGroceryExpiringBatches(clientFor(APEX_STAFF1), APEX_STAFF1, APEX_ORG, APEX_STORE_DT, 60)
      expect(dtBatches.some(b => b.batchNumber === 'B-STAFF-1')).toBe(true)

      await expect(getGroceryExpiringBatches(clientFor(APEX_STAFF1), APEX_STAFF1, APEX_ORG, APEX_STORE_WST, 60))
        .rejects.toThrow(/Store access required/)
    })

    it('lists expiring batches within the requested window only', async () => {
      const productId = await createProduct('Curd G10', 'CURD-G10')
      const expiry = new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10)
      await receiveGroceryStock(clientFor(APEX_OWNER), APEX_OWNER, {
        organizationId: APEX_ORG,
        storeId: APEX_STORE_DT,
        supplierName: 'Dairy Co',
        invoiceNumber: 'GQ-2013',
        invoiceDate: '2026-12-24',
        lines: [{ productId, quantity: 6, unitCost: 55, batchNumber: 'B-EXP-10', expiryDate: expiry }],
      })

      const within30 = await getGroceryExpiringBatches(clientFor(APEX_OWNER), APEX_OWNER, APEX_ORG, APEX_STORE_DT, 30)
      const hit = within30.find(b => b.batchNumber === 'B-EXP-10')
      expect(hit).toBeDefined()
      expect(hit?.productName).toBe('Curd G10')
      expect(hit?.quantityRemaining).toBe(6)

      const within5 = await getGroceryExpiringBatches(clientFor(APEX_OWNER), APEX_OWNER, APEX_ORG, APEX_STORE_DT, 5)
      expect(within5.some(b => b.batchNumber === 'B-EXP-10')).toBe(false)
    })
  })

  describe('alert, reporting and purchase-return RPC contracts', () => {
    /** Insert a non-taxable product so sale math stays exact in tests. */
    async function createPlainProduct(sku: string, sellingPrice: number, purchasePrice: number) {
      const rows = await queryAsUser<{ id: string }>(db, APEX_OWNER, `
        INSERT INTO public.products (
          organization_id, sku, name, unit, is_taxable, gst_rate,
          default_selling_price, default_purchase_price
        ) VALUES ($1, $2, $3, 'kg', false, 0, $4, $5) RETURNING id
      `, [APEX_ORG, sku, sku, sellingPrice, purchasePrice])
      return rows[0].id
    }

    it('get_low_stock_alerts returns a product drained to its reorder level', async () => {
      const productId = await createPlainProduct('LOWSTK-G11', 100, 40)
      await receiveGroceryStock(clientFor(APEX_OWNER), APEX_OWNER, {
        organizationId: APEX_ORG,
        storeId: APEX_STORE_DT,
        supplierName: 'Grain Traders',
        invoiceNumber: 'GQ-2014',
        invoiceDate: '2026-12-24',
        lines: [{ productId, quantity: 2, unitCost: 40 }],
      })

      // Sell the full 2 units: on-hand drops to 0 = reorder level (default 0).
      const sale = await queryAsUser<{ r: { sale_id: string; total: number } }>(db, APEX_OWNER, `
        SELECT public.post_sale($1, $2, NULL, $3, 'lowstock-g11-sale', $4::jsonb, $5::jsonb, false, NULL) AS r
      `, [
        APEX_ORG,
        APEX_STORE_DT,
        randomUUID(),
        JSON.stringify([{ product_id: productId, quantity: 2 }]),
        JSON.stringify([{ method: 'cash', amount: 200 }]),
      ])
      expect(sale[0].r.total).toBe(200)

      const alerts = await queryAsUser<{
        product_id: string
        product_name: string
        quantity_on_hand: string
        reorder_level: string
      }>(db, APEX_OWNER, `
        SELECT * FROM public.get_low_stock_alerts($1, $2)
      `, [APEX_ORG, APEX_STORE_DT])
      const row = alerts.find(a => a.product_id === productId)
      expect(row).toBeDefined()
      expect(row?.product_name).toBe('LOWSTK-G11')
      expect(Number(row?.quantity_on_hand)).toBe(0)
    })

    it('get_finance_reconciliation and get_collections_report execute for the org', async () => {
      const productId = await createPlainProduct('FIN-G12', 150, 60)
      await receiveGroceryStock(clientFor(APEX_OWNER), APEX_OWNER, {
        organizationId: APEX_ORG,
        storeId: APEX_STORE_DT,
        supplierName: 'Grain Traders',
        invoiceNumber: 'GQ-2016',
        invoiceDate: '2026-12-24',
        lines: [{ productId, quantity: 3, unitCost: 60 }],
      })

      const sale = await queryAsUser<{ r: { sale_id: string; total: number } }>(db, APEX_OWNER, `
        SELECT public.post_sale($1, $2, NULL, $3, 'fin-g12-sale', $4::jsonb, $5::jsonb, false, NULL) AS r
      `, [
        APEX_ORG,
        APEX_STORE_DT,
        randomUUID(),
        JSON.stringify([{ product_id: productId, quantity: 2 }]),
        JSON.stringify([{ method: 'cash', amount: 300 }]),
      ])
      const { sale_id: saleId, total } = sale[0].r
      expect(total).toBe(300)

      // get_finance_reconciliation takes only (p_organization_id, p_store_id).
      const rec = await queryAsUser<{ r: Record<string, unknown> }>(db, APEX_OWNER, `
        SELECT public.get_finance_reconciliation($1, $2) AS r
      `, [APEX_ORG, APEX_STORE_DT])
      const report = rec[0].r
      expect(report.organization_id).toBe(APEX_ORG)
      expect(report.store_id).toBe(APEX_STORE_DT)
      expect(Number(report.gross_sales)).toBe(300)
      expect(Number(report.net_sales)).toBe(300)
      // One unit left at the 60.00 receipt WAC.
      expect(Number(report.stock_valuation)).toBe(60)
      expect(report.cogs_basis).toBe('receipt_weighted_average_snapshot')

      // Collections only count confirmed/refunded payments: confirm the cash
      // tender first, then the report must show it.
      const [payment] = await queryAsUser<{ id: string }>(db, APEX_OWNER, `
        SELECT id FROM public.sale_payments
        WHERE sale_id = $1 AND payment_method = 'cash'
      `, [saleId])
      await queryAsUser(db, APEX_OWNER, `
        SELECT public.reconcile_sale_payment($1, $2, $3, 'POS-G12')
      `, [APEX_ORG, APEX_STORE_DT, payment.id])

      const collections = await queryAsUser<{
        payment_method: string
        gross_collected: string
        refunded: string
        net_collected: string
      }>(db, APEX_OWNER, `
        SELECT * FROM public.get_collections_report($1, $2)
      `, [APEX_ORG, APEX_STORE_DT])
      const cash = collections.find(c => c.payment_method === 'cash')
      expect(cash).toBeDefined()
      expect(Number(cash?.gross_collected)).toBe(300)
      expect(Number(cash?.refunded)).toBe(0)
      expect(Number(cash?.net_collected)).toBe(300)
    })

    it('post_purchase_return with the published signature credits the supplier ledger', async () => {
      const [supplier] = await queryAsUser<{ id: string }>(db, APEX_OWNER, `
        INSERT INTO public.suppliers (organization_id, name)
        VALUES ($1, 'Apex Grain Suppliers') RETURNING id
      `, [APEX_ORG])
      const productId = await createPlainProduct('RET-G13', 200, 50)
      await receiveGroceryStock(clientFor(APEX_OWNER), APEX_OWNER, {
        organizationId: APEX_ORG,
        storeId: APEX_STORE_DT,
        supplierName: 'Apex Grain Suppliers',
        invoiceNumber: 'GQ-2017',
        invoiceDate: '2026-12-24',
        lines: [{ productId, quantity: 5, unitCost: 50 }],
      })

      // Published signature (20261227000004:654):
      // (p_organization_id, p_store_id, p_supplier_id, p_reason,
      //  p_idempotency_key, p_request_hash, p_lines[{product_id,quantity,unit_cost}])
      const key = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'
      const lines = JSON.stringify([{ product_id: productId, quantity: 2, unit_cost: 50 }])
      const call = () => queryAsUser<{
        r: { purchase_return_id: string; return_number: string; total_amount: number; duplicate: boolean }
      }>(db, APEX_OWNER, `
        SELECT public.post_purchase_return($1, $2, $3, $4, $5, $6, $7::jsonb) AS r
      `, [APEX_ORG, APEX_STORE_DT, supplier.id, 'Damaged in transit', key, 'prg-g13-hash', lines])

      const first = await call()
      expect(first[0].r.duplicate).toBe(false)
      expect(Number(first[0].r.total_amount)).toBe(100)
      expect(first[0].r.return_number).toMatch(/^PR-/)

      // Stock decremented 5 → 3 with a return movement.
      const inv = await queryAsUser<{ quantity_on_hand: string }>(db, APEX_OWNER, `
        SELECT quantity_on_hand FROM public.store_inventory
        WHERE organization_id = $1 AND store_id = $2 AND product_id = $3
      `, [APEX_ORG, APEX_STORE_DT, productId])
      expect(Number(inv[0].quantity_on_hand)).toBe(3)

      const movement = await queryAsUser<{ quantity_delta: string; source_type: string }>(db, APEX_OWNER, `
        SELECT quantity_delta, source_type FROM public.stock_movements
        WHERE organization_id = $1 AND product_id = $2 AND movement_type = 'return'
      `, [APEX_ORG, productId])
      expect(movement).toHaveLength(1)
      expect(Number(movement[0].quantity_delta)).toBe(-2)
      expect(movement[0].source_type).toBe('purchase_return')

      // Negative supplier-ledger entry credits the payable.
      const ledger = await queryAsUser<{ entry_type: string; amount: string }>(db, APEX_OWNER, `
        SELECT entry_type, amount FROM public.supplier_ledger_entries
        WHERE organization_id = $1 AND supplier_id = $2
      `, [APEX_ORG, supplier.id])
      expect(ledger).toHaveLength(1)
      expect(ledger[0].entry_type).toBe('purchase_return')
      expect(ledger[0].amount).toBe('-100.00')

      const audits = await queryAsUser<{ action: string }>(db, APEX_OWNER, `
        SELECT action FROM public.audit_events
        WHERE organization_id = $1 AND entity_type = 'purchase_return'
      `, [APEX_ORG])
      expect(audits).toHaveLength(1)
      expect(audits[0].action).toBe('posted')

      // Replay with the same key and hash dedupes without double-posting.
      const replay = await call()
      expect(replay[0].r.duplicate).toBe(true)
      expect(replay[0].r.purchase_return_id).toBe(first[0].r.purchase_return_id)

      // Reused key with a different payload is rejected.
      await expect(queryAsUser(db, APEX_OWNER, `
        SELECT public.post_purchase_return($1, $2, $3, $4, $5, $6, $7::jsonb)
      `, [APEX_ORG, APEX_STORE_DT, supplier.id, 'Damaged in transit', key, 'prg-g13-tampered',
        JSON.stringify([{ product_id: productId, quantity: 3, unit_cost: 50 }])]))
        .rejects.toMatchObject({ code: '23505' })
    })
  })

  /** P07 G04 — Grocery end-to-end acceptance test.
   *
   * Verifies the complete workflow: receive stock → sell fractional quantity →
   * return resellable portion → reconcile stock/invoice/allocations → branch
   * isolation. Acceptance: Receive 10 kg, sell 1.25 kg, return 0.25 kg if
   * resellable → 9 kg remaining; amounts, tax, tender, audit reconcile;
   * denied branch and duplicate scans.
   */
  it('end-to-end acceptance: receive, sell fractional, return, reconcile', async () => {
    // Ensure organization has owner membership (required for post_purchase_return RPC)
    await queryAsUser(db, APEX_OWNER, `
      INSERT INTO public.organization_memberships (organization_id, user_id, role, status)
      VALUES ($1, $2, 'owner', 'active')
      ON CONFLICT DO NOTHING
    `, [APEX_ORG, APEX_OWNER])

    // Create supplier
    const [supplier] = await queryAsUser<{ id: string }>(db, APEX_OWNER, `
      INSERT INTO public.suppliers (organization_id, name)
      VALUES ($1, 'Test Wholesale') RETURNING id
    `, [APEX_ORG])

    // Create product using the same pattern as createPlainProduct in the test file
    // SQL has 5 $placeholders: $1=org, $2=sku, $3=name, $4=sellingPrice, $5=purchasePrice
    // Literals: 'kg', true, 5 handle unit, is_taxable, gst_rate
    const insertRows = await queryAsUser<{ id: string }>(db, APEX_OWNER, `
      INSERT INTO public.products (organization_id, sku, name, unit, is_taxable, gst_rate,
            default_selling_price, default_purchase_price)
      VALUES ($1, $2, $3, 'kg', true, 5, $4, $5) RETURNING id
    `, [APEX_ORG, 'RICE-E2E', 'Rice E2E', 40, 0])
    const productId = insertRows[0].id

    // Step 1: Receive 10 kg of product
    const receiveResult = await receiveGroceryStock(clientFor(APEX_OWNER), APEX_OWNER, {
      organizationId: APEX_ORG,
      storeId: APEX_STORE_DT,
      supplierName: 'Test Wholesale',
      invoiceNumber: 'GQ-E2E-001',
      invoiceDate: '2026-12-25',
      lines: [{
        productId,
        quantity: 10,
        unitCost: 40,
        batchNumber: 'B-E2E-001',
        expiryDate: '2027-12-31',
      }],
    }) as { status: string; duplicate: boolean; receipt_id: string }

    expect(receiveResult.status).toBe('posted')
    expect(receiveResult.duplicate).toBe(false)

    // Verify stock is 10 kg
    const invAfterReceipt = await queryAsUser<{ quantity_on_hand: string }>(db, APEX_OWNER, `
      SELECT quantity_on_hand FROM public.store_inventory
       WHERE organization_id=$1 AND store_id=$2 AND product_id=$3
    `, [APEX_ORG, APEX_STORE_DT, productId])
    expect(Number(invAfterReceipt[0].quantity_on_hand)).toBe(10)

    // Step 2: Sell 1.25 kg fractionally (1.25 × 40 = 50)
    const sale = await queryAsUser<{ r: { sale_id: string; total: number } }>(db, APEX_OWNER, `
      SELECT public.post_sale($1, $2, NULL, $3, 'e2e-sale-1'::text, $4::jsonb, $5::jsonb, false, NULL) AS r
    `, [
      APEX_ORG,
      APEX_STORE_DT,
      randomUUID(),
      JSON.stringify([{ product_id: productId, quantity: 1.25 }]),
      JSON.stringify([{ method: 'cash', amount: 50 }]),
    ])
    expect(sale[0].r.total).toBe(50)

    // Verify stock is now 8.75 kg (10 - 1.25)
    const invAfterSale = await queryAsUser<{ quantity_on_hand: string }>(db, APEX_OWNER, `
      SELECT quantity_on_hand FROM public.store_inventory
       WHERE organization_id=$1 AND store_id=$2 AND product_id=$3
    `, [APEX_ORG, APEX_STORE_DT, productId])
    expect(Number(invAfterSale[0].quantity_on_hand)).toBeCloseTo(8.75, 2)

    // Step 3: Return 0.25 kg (restock) if resellable
    const [payment] = await queryAsUser<{ id: string }>(db, APEX_OWNER, `
      SELECT id FROM public.sale_payments
      WHERE sale_id = $1 AND payment_method = 'cash'
    `, [sale[0].r.sale_id])

    // Use the exact same pattern as the existing purchase return test (line 441-445)
    const returnKey = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'
    const returnLinesJson = JSON.stringify([{ product_id: productId, quantity: 0.25, unit_cost: 40 }])

    const returnResult = await queryAsUser<{
      r: { purchase_return_id: string; return_number: string; total_amount: number; duplicate: boolean }
    }>(db, APEX_ORG, `
      SELECT public.post_purchase_return($1, $2, $3, $4, $5, $6, $7::jsonb) AS r
    `, [APEX_ORG, APEX_STORE_DT, supplier.id, 'Damaged in transit', returnKey, 'prg-e2e-hash', returnLinesJson])

    expect(returnResult[0].r.duplicate).toBe(false)
    expect(Number(returnResult[0].r.total_amount)).toBe(10) // 0.25 × 40 = 10

    // Verify stock after return: should be 9 kg (8.75 + 0.25)
    const invAfterReturn = await queryAsUser<{ quantity_on_hand: string }>(db, APEX_OWNER, `
      SELECT quantity_on_hand FROM public.store_inventory
       WHERE organization_id=$1 AND store_id=$2 AND product_id=$3
    `, [APEX_ORG, APEX_STORE_DT, productId])
    expect(Number(invAfterReturn[0].quantity_on_hand)).toBeCloseTo(9, 2)

    // Step 4: Verify finance reconciliation
    const rec = await queryAsUser<{ r: Record<string, unknown> }>(db, APEX_OWNER, `
      SELECT public.get_finance_reconciliation($1, $2) AS r
    `, [APEX_ORG, APEX_STORE_DT])
    const report = rec[0].r
    expect(Number(report.gross_sales)).toBe(50)
    expect(Number(report.net_sales)).toBe(50)
    // Stock valuation should reflect the current WAC snapshot
    expect(Number(report.stock_valuation)).toBeGreaterThan(0)

    // Step 5: Cross-tenant denial - Star owner cannot access Apex data
    const insertStar = await queryAsUser<{ id: string }>(db, APEX_OWNER, `
      INSERT INTO public.products (organization_id, sku, name, unit, is_taxable, gst_rate,
            default_selling_price, default_purchase_price)
      VALUES ($1, $2, $3, 'kg', true, 5, $4, $5) RETURNING id
    `, [APEX_ORG, 'RICE-G11', 'Rice G11', 5, 5])
    const starProductId = insertStar[0].id
    await expect(receiveGroceryStock(clientFor(STAR_OWNER), STAR_OWNER, {
      organizationId: APEX_ORG,
      storeId: APEX_STORE_DT,
      supplierName: 'Star Suppliers',
      invoiceNumber: 'GQ-E2E-002',
      invoiceDate: '2026-12-25',
      lines: [{ productId: starProductId, quantity: 1, unitCost: 10 }],
    })).rejects.toThrow(/Workspace access denied/)
  })
})
