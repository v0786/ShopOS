// E05B.01 — Eligible-lot stock consumption safety (Q07).
//
// Proves sales allocate only non-expired, non-quarantined FEFO lots; expired or
// quarantined stock cannot be sold or silently deducted; transfers preserve
// ineligibility; and legitimate disposal/restoration paths still work.
// Runs against the real migration chain + seed (PGlite, no mocks).
import { randomUUID } from 'node:crypto'
import { describe, it, expect, beforeAll, afterAll, aroundEach } from 'vitest'
import type { PGlite, Transaction } from '@electric-sql/pglite'
import { createTestDb, queryAsUser } from './testDb'

const APEX_OWNER = '00000000-0000-0000-0000-000000000001'
const APEX_ADMIN = '00000000-0000-0000-0000-000000000002'
const APEX_STAFF1 = '00000000-0000-0000-0000-000000000003'
const STAR_OWNER = '00000000-0000-0000-0000-000000000006'

const APEX_ORG = '10000000-0000-0000-0000-000000000001'
const STAR_ORG = '10000000-0000-0000-0000-000000000002'
const APEX_STORE_DT = '12000000-0000-0000-0000-000000000001'
const APEX_STORE_WST = '12000000-0000-0000-0000-000000000002'

type SaleResult = {
  sale_id: string
  invoice_number: string
  total: number
  payment_status: string
  duplicate: boolean
}

describe('E05B.01 eligible-lot stock consumption safety', () => {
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

  async function createProduct(name: string, sku: string) {
    const rows = await queryAsUser<{ id: string }>(db, APEX_OWNER,
      `SELECT (public.create_product($1,$2,$3,NULL,'Apex','','1kg','','kg','1006',true,5,false,false,120,80)).id AS id`,
      [APEX_ORG, name, sku])
    return rows[0].id
  }

  async function seedStock(productId: string, qty: number, storeId = APEX_STORE_DT) {
    await db.query(`
      INSERT INTO public.store_inventory (organization_id, store_id, product_id, quantity_on_hand, selling_price, purchase_price, cost_basis, average_cost_source)
      VALUES ($1,$2,$3,$4,120,80,80,'receipt_weighted_average')
      ON CONFLICT (organization_id, store_id, product_id) DO UPDATE SET quantity_on_hand = EXCLUDED.quantity_on_hand, updated_at = now()
    `, [APEX_ORG, storeId, productId, qty])
  }

  async function insertBatch(opts: {
    productId: string
    storeId?: string
    batch: string
    expiry: string | null
    received: number
    remaining: number
    quarantined?: boolean
  }) {
    const id = randomUUID()
    await db.query(`
      INSERT INTO public.inventory_batches (
        id, organization_id, store_id, product_id, batch_number, expiry_date,
        quantity_received, quantity_remaining, unit_cost, is_quarantined
      ) VALUES ($1,$2,$3,$4,$5,$6::date,$7,$8,80,$9)
    `, [
      id,
      APEX_ORG,
      opts.storeId ?? APEX_STORE_DT,
      opts.productId,
      opts.batch,
      opts.expiry,
      opts.received,
      opts.remaining,
      opts.quarantined ?? false,
    ])
    return id
  }

  async function postSale(productId: string, quantity: number, opts?: { storeId?: string; idempotencyKey?: string; actor?: string }) {
    const rows = await queryAsUser<{ r: SaleResult }>(db, opts?.actor ?? APEX_OWNER, `
      SELECT public.post_sale($1,$2,NULL,$3,$4,$5::jsonb,$6::jsonb,false,NULL) AS r
    `, [
      APEX_ORG,
      opts?.storeId ?? APEX_STORE_DT,
      opts?.idempotencyKey ?? randomUUID(),
      `elig-sale-${randomUUID().slice(0, 8)}`,
      JSON.stringify([{ product_id: productId, quantity }]),
      JSON.stringify([{ method: 'cash', amount: quantity * 120 }]),
    ])
    return rows[0].r
  }

  async function stockOnHand(productId: string, storeId = APEX_STORE_DT) {
    const rows = await db.query<{ q: string }>(
      `SELECT quantity_on_hand::text AS q FROM public.store_inventory WHERE organization_id=$1 AND store_id=$2 AND product_id=$3`,
      [APEX_ORG, storeId, productId])
    return rows.rows[0] ? Number(rows.rows[0].q) : null
  }

  async function batchRemaining(batchId: string) {
    const rows = await db.query<{ q: string; quarantined: boolean }>(
      `SELECT quantity_remaining::text AS q, is_quarantined AS quarantined FROM public.inventory_batches WHERE id=$1`,
      [batchId])
    return { remaining: Number(rows.rows[0].q), quarantined: rows.rows[0].quarantined }
  }

  async function saleAllocations(saleId: string) {
    const rows = await db.query<{ batch_id: string; quantity: string }>(
      `SELECT a.batch_id, a.quantity::text AS quantity
       FROM public.sale_batch_allocations a
       JOIN public.sale_lines l ON l.id = a.sale_line_id
       WHERE l.sale_id = $1 ORDER BY a.quantity DESC, a.batch_id`, [saleId])
    return rows.rows.map(r => ({ batch_id: r.batch_id, quantity: Number(r.quantity) }))
  }

  async function movementCount(productId: string, type: string) {
    const rows = await db.query<{ c: string }>(
      `SELECT count(*)::text AS c FROM public.stock_movements WHERE organization_id=$1 AND product_id=$2 AND movement_type=$3`,
      [APEX_ORG, productId, type])
    return Number(rows.rows[0].c)
  }
  it('positive: FEFO sale consumes earliest non-expired, non-quarantined lots with exact allocations/movements', async () => {
    const productId = await createProduct('E05B Rice', 'RICE-E05B-01')
    await seedStock(productId, 10)
    const early = await insertBatch({ productId, batch: 'B-EARLY', expiry: '2099-01-01', received: 6, remaining: 6 })
    const late = await insertBatch({ productId, batch: 'B-LATE', expiry: '2099-06-01', received: 4, remaining: 4 })

    const sale = await postSale(productId, 7)

    expect(sale.duplicate).toBe(false)
    expect(sale.total).toBe(840)
    expect(await stockOnHand(productId)).toBe(3)
    expect((await batchRemaining(early)).remaining).toBe(0)
    expect((await batchRemaining(late)).remaining).toBe(3)

    const allocs = await saleAllocations(sale.sale_id)
    expect(allocs).toEqual([
      { batch_id: early, quantity: 6 },
      { batch_id: late, quantity: 1 },
    ])
    expect(await movementCount(productId, 'sale')).toBe(1)
  })

  it('negative: expired-only stock blocks post_sale atomically (no aggregate deduction, no allocation, no movement)', async () => {
    const productId = await createProduct('Expired Milk', 'MILK-E05B-02')
    await seedStock(productId, 5)
    const expired = await insertBatch({ productId, batch: 'B-EXPIRED', expiry: '2001-01-01', received: 5, remaining: 5 })

    await expect(postSale(productId, 2)).rejects.toMatchObject({ code: '23514' })

    expect(await stockOnHand(productId)).toBe(5)
    expect((await batchRemaining(expired)).remaining).toBe(5)
    const allocCount = await db.query<{ c: string }>(
      `SELECT count(*)::text AS c FROM public.sale_batch_allocations a JOIN public.inventory_batches b ON b.id=a.batch_id WHERE b.product_id=$1`,
      [productId])
    expect(Number(allocCount.rows[0].c)).toBe(0)
    expect(await movementCount(productId, 'sale')).toBe(0)
    const sales = await db.query<{ c: string }>(`SELECT count(*)::text AS c FROM public.sales WHERE organization_id=$1`, [APEX_ORG])
    // No sale row should be committed (rolled back).
    expect(Number(sales.rows[0].c)).toBe(0)
  })

  it('negative: quarantined-only stock blocks post_sale atomically', async () => {
    const productId = await createProduct('Quarantined Oil', 'OIL-E05B-03')
    await seedStock(productId, 4)
    const quarantined = await insertBatch({ productId, batch: 'B-Q', expiry: '2099-01-01', received: 4, remaining: 4, quarantined: true })

    await expect(postSale(productId, 1)).rejects.toMatchObject({ code: '23514' })

    expect(await stockOnHand(productId)).toBe(4)
    expect((await batchRemaining(quarantined)).remaining).toBe(4)
    expect(await movementCount(productId, 'sale')).toBe(0)
  })
  it('negative: mixed eligible + expired/quarantined stock consumes ONLY eligible lots', async () => {
    const productId = await createProduct('Mixed Lots', 'MIX-E05B-04')
    await seedStock(productId, 9)
    const expired = await insertBatch({ productId, batch: 'B-OLD', expiry: '2001-01-01', received: 3, remaining: 3 })
    const quarantined = await insertBatch({ productId, batch: 'B-Q2', expiry: '2099-01-01', received: 2, remaining: 2, quarantined: true })
    const goodEarly = await insertBatch({ productId, batch: 'B-GOOD-1', expiry: '2099-02-01', received: 2, remaining: 2 })
    const goodLate = await insertBatch({ productId, batch: 'B-GOOD-2', expiry: '2099-03-01', received: 2, remaining: 2 })

    const sale = await postSale(productId, 3)

    expect(await stockOnHand(productId)).toBe(6)
    expect((await batchRemaining(expired)).remaining).toBe(3)
    expect((await batchRemaining(quarantined)).remaining).toBe(2)
    expect((await batchRemaining(goodEarly)).remaining).toBe(0)
    expect((await batchRemaining(goodLate)).remaining).toBe(1)
    expect(await saleAllocations(sale.sale_id)).toEqual([
      { batch_id: goodEarly, quantity: 2 },
      { batch_id: goodLate, quantity: 1 },
    ])
  })

  it('negative: expired/quarantined lot cannot be re-enabled by transfer to another branch', async () => {
    const productId = await createProduct('Transfer Bad', 'TRN-E05B-05')
    await seedStock(productId, 5, APEX_STORE_DT)
    await seedStock(productId, 0, APEX_STORE_WST)
    const expired = await insertBatch({ productId, storeId: APEX_STORE_DT, batch: 'B-TRN-EXP', expiry: '2001-01-01', received: 5, remaining: 5, quarantined: false })

    const transfer = await queryAsUser<{ r: { transfer_id: string; duplicate: boolean } }>(db, APEX_OWNER, `
      SELECT public.post_stock_transfer($1,$2,$3,$4,$5,$6::jsonb,$7) AS r
    `, [
      APEX_ORG,
      APEX_STORE_DT,
      APEX_STORE_WST,
      randomUUID(),
      `elig-transfer-${randomUUID().slice(0, 8)}`,
      JSON.stringify([{ product_id: productId, quantity: 5 }]),
      'Move expired lot to west for disposal',
    ])
    expect(transfer[0].r.duplicate).toBe(false)

    // Source drained, destination received same lot attributes.
    expect(await stockOnHand(productId, APEX_STORE_DT)).toBe(0)
    expect(await stockOnHand(productId, APEX_STORE_WST)).toBe(5)
    const dest = await db.query<{ expiry_date: string | null; is_quarantined: boolean; quantity_remaining: string; store_id: string }>(
      `SELECT expiry_date::text AS expiry_date, is_quarantined, quantity_remaining::text AS quantity_remaining, store_id
       FROM public.inventory_batches WHERE organization_id=$1 AND product_id=$2 AND store_id=$3`,
      [APEX_ORG, productId, APEX_STORE_WST])
    expect(dest.rows).toHaveLength(1)
    expect(dest.rows[0].expiry_date).toBe('2001-01-01')
    expect(dest.rows[0].is_quarantined).toBe(false)
    expect(Number(dest.rows[0].quantity_remaining)).toBe(5)
    expect((await batchRemaining(expired)).remaining).toBe(0)

    // Destination sale must still be blocked (expired lot stayed expired).
    await expect(postSale(productId, 1, { storeId: APEX_STORE_WST })).rejects.toMatchObject({ code: '23514' })
    expect(await stockOnHand(productId, APEX_STORE_WST)).toBe(5)
  })
  it('positive: approved write-off/disposal of expired or quarantined stock still works', async () => {
    const productId = await createProduct('Disposal Item', 'DISP-E05B-06')
    await seedStock(productId, 5)
    const expired = await insertBatch({ productId, batch: 'B-DISP', expiry: '2001-01-01', received: 5, remaining: 5, quarantined: true })

    const writeOff = await queryAsUser<{ r: { status: string; quantity_after: number; duplicate: boolean } }>(db, APEX_OWNER, `
      SELECT public.adjust_stock_quantity($1,$2,$3,$4,$5,$6,$7,$8) AS r
    `, [
      APEX_ORG,
      APEX_STORE_DT,
      productId,
      -5,
      'write_off',
      'Expired/quarantined disposal approved',
      randomUUID(),
      `disp-${randomUUID().slice(0, 8)}`,
    ])

    expect(writeOff[0].r.status).toBe('posted')
    expect(writeOff[0].r.duplicate).toBe(false)
    expect(Number(writeOff[0].r.quantity_after)).toBe(0)
    expect(await stockOnHand(productId)).toBe(0)
    expect((await batchRemaining(expired)).remaining).toBe(0)
    expect(await movementCount(productId, 'write_off')).toBe(1)
  })

  it('positive: sale return restores original lots and does not make expired lot sale-eligible', async () => {
    const productId = await createProduct('Return Item', 'RET-E05B-07')
    await seedStock(productId, 4)
    const lot = await insertBatch({ productId, batch: 'B-RET', expiry: '2099-01-01', received: 4, remaining: 4 })

    const sale = await postSale(productId, 2)
    expect((await batchRemaining(lot)).remaining).toBe(2)
    const saleLine = await db.query<{ id: string }>(`SELECT id FROM public.sale_lines WHERE sale_id=$1`, [sale.sale_id])
    const saleLineId = saleLine.rows[0].id

    // Make the lot expired AFTER sale (simulates lapse while return is processed).
    await db.query(`UPDATE public.inventory_batches SET expiry_date = '2001-01-01' WHERE id=$1`, [lot])

    const ret = await queryAsUser<{ r: { sale_return_id: string; duplicate: boolean; return_total: number } }>(db, APEX_OWNER, `
      SELECT public.post_sale_return($1,$2,$3,$4,$5,$6,$7::jsonb) AS r
    `, [
      APEX_ORG,
      APEX_STORE_DT,
      sale.sale_id,
      'Customer returned within policy',
      randomUUID(),
      `ret-${randomUUID().slice(0, 8)}`,
      JSON.stringify([{ sale_line_id: saleLineId, quantity: 2, disposition: 'restock' }]),
    ])
    expect(ret[0].r.duplicate).toBe(false)

    // Original lot restored (physical truth)...
    expect(await stockOnHand(productId)).toBe(4)
    expect((await batchRemaining(lot)).remaining).toBe(4)
    // ...but it remains expired, so a new sale must be blocked atomically.
    await expect(postSale(productId, 1)).rejects.toMatchObject({ code: '23514' })
    expect(await stockOnHand(productId)).toBe(4)
    expect((await batchRemaining(lot)).remaining).toBe(4)
  })

  it('negative: cross-tenant / unauthorized quarantine or consumption denied', async () => {
    const productId = await createProduct('Tenant Guard', 'TEN-E05B-08')
    await seedStock(productId, 3)
    const batchId = await insertBatch({ productId, batch: 'B-TEN', expiry: '2099-01-01', received: 3, remaining: 3 })

    // Cross-tenant owner cannot quarantine Apex batch.
    await expect(queryAsUser(db, STAR_OWNER,
      `SELECT public.set_inventory_batch_quarantine($1,$2,$3,true,$4)`,
      [APEX_ORG, APEX_STORE_DT, batchId, 'cross-tenant attempt']
    )).rejects.toThrow()

    // Staff (no inventory manager role) cannot quarantine.
    await expect(queryAsUser(db, APEX_STAFF1,
      `SELECT public.set_inventory_batch_quarantine($1,$2,$3,true,$4)`,
      [APEX_ORG, APEX_STORE_DT, batchId, 'staff attempt']
    )).rejects.toThrow()

    // Cross-tenant owner cannot post sale into Apex store.
    await expect(postSale(productId, 1, { actor: STAR_OWNER })).rejects.toThrow()

    // State unchanged.
    expect((await batchRemaining(batchId)).quarantined).toBe(false)
    expect((await batchRemaining(batchId)).remaining).toBe(3)
    expect(await stockOnHand(productId)).toBe(3)
  })
})
