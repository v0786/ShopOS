// PH04.01 — Pharmacy dispense/stock authority (Q07).
//
// Proves dispensing is recorded only through trusted authority tied to a verified
// shared sale allocation, and pharmacy stock metadata cannot become a second
// quantity truth or be mutated by direct client DML. Synthetic only.
import { randomUUID } from 'node:crypto'
import { describe, it, expect, beforeAll, afterAll, aroundEach } from 'vitest'
import type { PGlite, Transaction } from '@electric-sql/pglite'
import { createTestDb, queryAsUser } from './testDb'

const APEX_OWNER = '00000000-0000-0000-0000-000000000001'
const APEX_STAFF1 = '00000000-0000-0000-0000-000000000003'
const STAR_OWNER = '00000000-0000-0000-0000-000000000006'

const APEX_ORG = '10000000-0000-0000-0000-000000000001'
const APEX_STORE_DT = '12000000-0000-0000-0000-000000000001'
const STAR_STORE_MN = '12000000-0000-0000-0000-000000000003'

type SaleResult = { sale_id: string; invoice_number: string; total: number; payment_status: string; duplicate: boolean }

describe('PH04.01 pharmacy dispense authority', () => {
  let cluster: PGlite
  let db: Transaction

  beforeAll(async () => { cluster = await createTestDb() }, 60_000)
  afterAll(async () => { await cluster?.close() })

  aroundEach(async run => {
    await cluster.transaction(async tx => {
      db = tx
      try { await run() } finally { await tx.rollback() }
    })
  })

  async function createProduct(name: string, sku: string) {
    const rows = await queryAsUser<{ id: string }>(db, APEX_OWNER,
      `SELECT (public.create_product($1,$2,$3,NULL,'Apex','','1 strip','','strip','3004',true,5,false,false,120,80)).id AS id`,
      [APEX_ORG, name, sku])
    return rows[0].id
  }

  async function seedStock(productId: string, qty: number) {
    await db.query(`
      INSERT INTO public.store_inventory (organization_id, store_id, product_id, quantity_on_hand, selling_price, purchase_price, cost_basis, average_cost_source)
      VALUES ($1,$2,$3,$4,120,80,80,'receipt_weighted_average')
      ON CONFLICT (organization_id, store_id, product_id) DO UPDATE SET quantity_on_hand = EXCLUDED.quantity_on_hand, updated_at = now()
    `, [APEX_ORG, APEX_STORE_DT, productId, qty])
  }

  async function insertBatch(opts: { productId: string; batch: string; expiry: string | null; received: number; remaining: number; quarantined?: boolean }) {
    const id = randomUUID()
    await db.query(`
      INSERT INTO public.inventory_batches (
        id, organization_id, store_id, product_id, batch_number, expiry_date,
        quantity_received, quantity_remaining, unit_cost, is_quarantined
      ) VALUES ($1,$2,$3,$4,$5,$6::date,$7,$8,80,$9)
    `, [id, APEX_ORG, APEX_STORE_DT, opts.productId, opts.batch, opts.expiry, opts.received, opts.remaining, opts.quarantined ?? false])
    return id
  }

  async function postSale(productId: string, quantity: number, actor = APEX_OWNER) {
    const rows = await queryAsUser<{ r: SaleResult }>(db, actor, `
      SELECT public.post_sale($1,$2,NULL,$3,$4,$5::jsonb,$6::jsonb,false,NULL) AS r
    `, [
      APEX_ORG,
      APEX_STORE_DT,
      randomUUID(),
      `ph-sale-${randomUUID().slice(0, 8)}`,
      JSON.stringify([{ product_id: productId, quantity }]),
      JSON.stringify([{ method: 'cash', amount: quantity * 120 }]),
    ])
    return rows[0].r
  }

  async function createMedicine(productId: string, name = 'Amoxicillin 500mg') {
    const rows = await queryAsUser<{ id: string }>(db, APEX_OWNER, `
      INSERT INTO public.pharmacy_medicines (organization_id, store_id, product_id, name, requires_prescription, is_active)
      VALUES ($1,$2,$3,$4,true,true) RETURNING id
    `, [APEX_ORG, APEX_STORE_DT, productId, name])
    return rows[0].id
  }

  async function createPrescription(medicineName = 'Amoxicillin 500mg') {
    const rows = await queryAsUser<{ id: string }>(db, APEX_OWNER, `
      INSERT INTO public.pharmacy_prescriptions (
        organization_id, store_id, patient_name, prescriber_name, prescriber_registration_number,
        medicine_name, medicine_quantity, issue_date, status
      ) VALUES ($1,$2,'Test Patient','Dr. Test','REG-001',$3,'10',CURRENT_DATE,'active')
      RETURNING id
    `, [APEX_ORG, APEX_STORE_DT, medicineName])
    return rows[0].id
  }

  async function inventoryRemaining(batchId: string) {
    const rows = await db.query<{ q: string }>(`SELECT quantity_remaining::text AS q FROM public.inventory_batches WHERE id=$1`, [batchId])
    return Number(rows.rows[0].q)
  }

  it('positive: pharmacist/admin records dispensing only against verified sale allocation; inventory batch remains single quantity truth', async () => {
    const productId = await createProduct('Amoxicillin', `AMOX-${randomUUID().slice(0, 8)}`)
    const medicineId = await createMedicine(productId)
    const prescriptionId = await createPrescription('Amoxicillin 500mg')
    await seedStock(productId, 10)
    const batchId = await insertBatch({ productId, batch: 'B-PH-01', expiry: '2099-01-01', received: 10, remaining: 10 })

    // Link pharmacy metadata to authoritative lot via trusted RPC.
    const linked = await queryAsUser<{ r: { id: string; quantity: number } }>(db, APEX_OWNER, `
      SELECT public.record_pharmacy_stock_batch_metadata($1,$2,$3,$4,NULL,80) AS r
    `, [APEX_ORG, APEX_STORE_DT, medicineId, batchId])
    expect(linked[0].r.id).toBeTruthy()

    const sale = await postSale(productId, 2, APEX_OWNER)
    expect(sale.duplicate).toBe(false)
    expect(await inventoryRemaining(batchId)).toBe(8)

    const dispensed = await queryAsUser<{ r: { event_id: string; sale_id: string; batch_number: string } }>(db, APEX_OWNER, `
      SELECT public.record_pharmacy_dispensing_event($1,$2,$3,$4,$5,$6,$7,$8::date,$9) AS r
    `, [APEX_ORG, APEX_STORE_DT, prescriptionId, sale.sale_id, 'Amoxicillin 500mg', 'B-PH-01', 2, '2099-01-01', 'synthetic test'])
    expect(dispensed[0].r.sale_id).toBe(sale.sale_id)
    expect(dispensed[0].r.batch_number).toBe('B-PH-01')

    // Quantity truth remains shared inventory batch (no second deduction).
    expect(await inventoryRemaining(batchId)).toBe(8)
    const mirror = await db.query<{ quantity: string; inventory_batch_id: string }>(
      `SELECT quantity::text AS quantity, inventory_batch_id FROM public.pharmacy_stock_batches WHERE medicine_id=$1`, [medicineId])
    expect(Number(mirror.rows[0].quantity)).toBe(8)
    expect(mirror.rows[0].inventory_batch_id).toBe(batchId)

    const audit = await db.query<{ c: string }>(
      `SELECT count(*)::text AS c FROM public.audit_events WHERE organization_id=$1 AND entity_type='pharmacy_dispensing_event' AND entity_id=$2`,
      [APEX_ORG, dispensed[0].r.event_id])
    expect(Number(audit.rows[0].c)).toBe(1)
  })

  it('negative: unauthorized role, wrong tenant/branch, forged actor, and missing/mismatched refs are denied', async () => {
    const productId = await createProduct('Dolo', `DOLO-${randomUUID().slice(0, 8)}`)
    await createMedicine(productId, 'Dolo 650')
    const prescriptionId = await createPrescription('Dolo 650')
    await seedStock(productId, 5)
    await insertBatch({ productId, batch: 'B-PH-02', expiry: '2099-01-01', received: 5, remaining: 5 })
    const sale = await postSale(productId, 1)

    await expect(queryAsUser(db, APEX_STAFF1, `SELECT public.record_pharmacy_dispensing_event($1,$2,$3,$4,$5,$6,$7,NULL,NULL) AS r`,
      [APEX_ORG, APEX_STORE_DT, prescriptionId, sale.sale_id, 'Dolo 650', 'B-PH-02', 1])).rejects.toThrow()

    await expect(queryAsUser(db, STAR_OWNER, `SELECT public.record_pharmacy_dispensing_event($1,$2,$3,$4,$5,$6,$7,NULL,NULL) AS r`,
      [APEX_ORG, APEX_STORE_DT, prescriptionId, sale.sale_id, 'Dolo 650', 'B-PH-02', 1])).rejects.toThrow()

    await expect(queryAsUser(db, APEX_OWNER, `SELECT public.record_pharmacy_dispensing_event($1,$2,$3,$4,$5,$6,$7,NULL,NULL) AS r`,
      [APEX_ORG, STAR_STORE_MN, prescriptionId, sale.sale_id, 'Dolo 650', 'B-PH-02', 1])).rejects.toThrow()

    await expect(queryAsUser(db, APEX_OWNER, `SELECT public.record_pharmacy_dispensing_event($1,$2,$3,$4,$5,$6,$7,NULL,NULL) AS r`,
      [APEX_ORG, APEX_STORE_DT, prescriptionId, randomUUID(), 'Dolo 650', 'B-PH-02', 1])).rejects.toThrow()

    await expect(queryAsUser(db, APEX_OWNER, `SELECT public.record_pharmacy_dispensing_event($1,$2,$3,$4,$5,$6,$7,NULL,NULL) AS r`,
      [APEX_ORG, APEX_STORE_DT, randomUUID(), sale.sale_id, 'Dolo 650', 'B-PH-02', 1])).rejects.toThrow()

    await expect(queryAsUser(db, APEX_OWNER, `SELECT public.record_pharmacy_dispensing_event($1,$2,$3,$4,$5,$6,$7,NULL,NULL) AS r`,
      [APEX_ORG, APEX_STORE_DT, prescriptionId, sale.sale_id, 'Wrong Medicine', 'B-PH-02', 1])).rejects.toThrow()

    const count = await db.query<{ c: string }>(`SELECT count(*)::text AS c FROM public.pharmacy_dispensing_events WHERE organization_id=$1`, [APEX_ORG])
    expect(Number(count.rows[0].c)).toBe(0)
  })

  it('negative: expired/quarantined lot, nonpositive qty, and direct DML are denied', async () => {
    const productId = await createProduct('Cough Syrup', `SYR-${randomUUID().slice(0, 8)}`)
    const medicineId = await createMedicine(productId, 'Cough Syrup')
    const prescriptionId = await createPrescription('Cough Syrup')
    await seedStock(productId, 5)
    const expiredBatch = await insertBatch({ productId, batch: 'B-EXP', expiry: '2001-01-01', received: 5, remaining: 5 })
    await queryAsUser(db, APEX_OWNER, `SELECT public.record_pharmacy_stock_batch_metadata($1,$2,$3,$4,NULL,50)`, [APEX_ORG, APEX_STORE_DT, medicineId, expiredBatch])
    // Expired sale would be blocked by E05B; create a clean sale for another batch to test dispense guard.
    const goodProduct = await createProduct('Good Med', `GOOD-${randomUUID().slice(0, 8)}`)
    await createMedicine(goodProduct, 'Good Med')
    const goodPrescription = await createPrescription('Good Med')
    await seedStock(goodProduct, 5)
    const goodBatch = await insertBatch({ productId: goodProduct, batch: 'B-GOOD', expiry: '2099-01-01', received: 5, remaining: 5 })
    const sale = await postSale(goodProduct, 1)

    await expect(queryAsUser(db, APEX_OWNER, `SELECT public.record_pharmacy_dispensing_event($1,$2,$3,$4,$5,$6,$7,NULL,NULL) AS r`,
      [APEX_ORG, APEX_STORE_DT, prescriptionId, sale.sale_id, 'Cough Syrup', 'B-EXP', 1])).rejects.toThrow(/batch|sale|allocation/i)

    await db.query(`UPDATE public.inventory_batches SET is_quarantined=true, expiry_date='2099-01-01' WHERE id=$1`, [goodBatch])
    await expect(queryAsUser(db, APEX_OWNER, `SELECT public.record_pharmacy_dispensing_event($1,$2,$3,$4,$5,$6,$7,NULL,NULL) AS r`,
      [APEX_ORG, APEX_STORE_DT, goodPrescription, sale.sale_id, 'Good Med', 'B-GOOD', 1])).rejects.toThrow(/Quarantined/i)

    await db.query(`UPDATE public.inventory_batches SET is_quarantined=false, expiry_date='2001-01-01' WHERE id=$1`, [goodBatch])
    await expect(queryAsUser(db, APEX_OWNER, `SELECT public.record_pharmacy_dispensing_event($1,$2,$3,$4,$5,$6,$7,NULL,NULL) AS r`,
      [APEX_ORG, APEX_STORE_DT, goodPrescription, sale.sale_id, 'Good Med', 'B-GOOD', 1])).rejects.toThrow(/Expired/i)

    await db.query(`UPDATE public.inventory_batches SET expiry_date='2099-01-01' WHERE id=$1`, [goodBatch])
    await expect(queryAsUser(db, APEX_OWNER, `SELECT public.record_pharmacy_dispensing_event($1,$2,$3,$4,$5,$6,$7,NULL,NULL) AS r`,
      [APEX_ORG, APEX_STORE_DT, goodPrescription, sale.sale_id, 'Good Med', 'B-GOOD', 0])).rejects.toThrow(/greater than zero/i)

    // Direct DML must be denied.
    await expect(queryAsUser(db, APEX_OWNER, `
      INSERT INTO public.pharmacy_dispensing_events (organization_id,store_id,prescription_id,sale_id,medicine_name,batch_number,quantity_dispensed,dispensed_by)
      VALUES ($1,$2,$3,$4,'Good Med','B-GOOD',1,$5)
    `, [APEX_ORG, APEX_STORE_DT, goodPrescription, sale.sale_id, APEX_OWNER])).rejects.toThrow()

    await expect(queryAsUser(db, APEX_OWNER, `UPDATE public.pharmacy_stock_batches SET quantity = 999 WHERE medicine_id=$1`, [medicineId])).rejects.toThrow()
    await expect(queryAsUser(db, APEX_OWNER, `DELETE FROM public.pharmacy_stock_batches WHERE medicine_id=$1`, [medicineId])).rejects.toThrow()
  })
})
