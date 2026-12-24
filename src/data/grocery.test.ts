// P07 G01 — Grocery catalogue & batch stock adapter verification.
//
// Verifies the grocery service layer against the real shared E05A
// post_stock_receipt contract: aggregate inventory + WAC, inventory_batches
// FEFO ledger for batch lines, movements, audit, idempotent replay, and the
// tenant/branch/staff authorization matrix. Synthetic fixtures only.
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

      const batch = await queryAsUser<{ batch_number: string; quantity_received: string; quantity_remaining: string; expiry_date: Date | string }>(db, APEX_OWNER,
        `SELECT batch_number, quantity_received, quantity_remaining, expiry_date FROM public.inventory_batches
         WHERE organization_id=$1 AND store_id=$2 AND product_id=$3`,
        [APEX_ORG, APEX_STORE_DT, productId])
      expect(batch).toHaveLength(1)
      expect(batch[0].batch_number).toBe('B-2026-001')
      expect(Number(batch[0].quantity_remaining)).toBe(10.5)
      // PGlite returns date columns as Date objects; compare the calendar date.
      const expiry = batch[0].expiry_date
      expect(expiry instanceof Date ? expiry.toISOString().slice(0, 10) : expiry).toBe('2027-06-30')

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
})
