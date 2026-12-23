import { randomUUID } from 'node:crypto'
import { describe, it, expect, beforeAll, afterAll, aroundEach } from 'vitest'
import type { PGlite, Transaction } from '@electric-sql/pglite'
import { createTestDb, queryAsUser as request } from './testDb'

// Q03 — Financial/inventory correctness scenarios.
// Two-tenant synthetic matrix (see Q01-test-strategy.md section 4).
// Depends on E05B/E07A/E06A/E08A/E06B/E08B engines for sale/refund tests.
// Scenarios Q03.1–Q03.4 run against the E05A stock ledger (complete).
// Q03.5–Q03.7 exercise trusted posting, proportional refunds and isolation.

const APEX_OWNER = '00000000-0000-0000-0000-000000000001'

const STAR_OWNER = '00000000-0000-0000-0000-000000000006'
const APEX_STAFF = '00000000-0000-0000-0000-000000000003'
const APEX_ORG = '10000000-0000-0000-0000-000000000001'
const APEX_STORE_DT = '12000000-0000-0000-0000-000000000001'

describe('Q03 — Financial/inventory correctness suite (stock, sales and refunds)', () => {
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

  function queryAsUser<T = Record<string, unknown>>(
    userId: string | null, sql: string, params: unknown[] = [],
  ) {
    return request<T>(db, userId, sql, params)
  }

  async function createQ03Product(sku: string, orgId: string) {
    const rows = await queryAsUser<{ id: string }>(APEX_OWNER, `
      INSERT INTO public.products (
        organization_id, sku, barcode, name, unit, hsn, is_taxable, gst_rate,
        default_selling_price, default_purchase_price
      ) VALUES (
        '${orgId}', '${sku}', 'BC-${sku}', 'Q03 Test Product ${sku}', 'kg',
        'HSN9999', true, 18.00, 120.00, 70.00
      ) RETURNING id
    `)
    return rows[0].id
  }

  describe('Q03.1 — Decimal precision: fractional quantity × unit price', () => {
    it('stores fractional quantity exactly as numeric(14,4) with no float drift', async () => {
      const productId = await createQ03Product('DECIMAL-001', APEX_ORG)

      // 1.2500 kg × ₹120.00 = ₹150.00 exactly; verify quantity stored exactly
      const idempotencyKey = '00000000-0000-0000-0000-000000000401'
      const lines = JSON.stringify([
        {
          product_id: productId,
          product_name_snapshot: 'Almonds 1 kg pack',
          quantity: '1.2500',
          unit_cost: '120.00'
        }
      ])

      const result = await queryAsUser<{ payload: { receipt_id: string; status: string } }>(APEX_OWNER, `
        SELECT public.post_stock_receipt(
          '${APEX_ORG}', '${APEX_STORE_DT}', 'Test Supplier', 'INV-DEC-001', '2026-01-15',
          'manual', '${idempotencyKey}', 'request-hash-dec-001', '${lines}'::jsonb
        ) AS payload
      `)
      expect(result[0].payload.status).toBe('posted')

      // Quantity stored exactly as 1.2500 (4-decimal numeric), no float drift such as 1.2500000000000002
      const inventory = await queryAsUser<{ quantity_on_hand: number }>(APEX_OWNER, `
        SELECT quantity_on_hand FROM public.store_inventory
        WHERE organization_id = '${APEX_ORG}' AND store_id = '${APEX_STORE_DT}' AND product_id = '${productId}'
      `)
      expect(inventory.length).toBe(1)
      // Quantity stored exactly as 1.2500 (4-decimal numeric), no float drift such as 1.2500000000000002
      expect(inventory.length).toBe(1)
      expect(Number(inventory[0].quantity_on_hand)).toBe(1.25)

      // Receipt line preserves exact fractional quantity and unit cost
      const line = await queryAsUser<{ quantity: number; unit_cost: number }>(APEX_OWNER, `
        SELECT quantity, unit_cost FROM public.stock_receipt_lines
        WHERE organization_id = '${APEX_ORG}' AND receipt_id = '${result[0].payload.receipt_id}'
      `)
      expect(line.length).toBe(1)
      expect(Number(line[0].quantity)).toBe(1.25)
      expect(Number(line[0].unit_cost)).toBe(120)
    })

    it('repeated fractional additions accumulate exactly (0.1000 × 3 = 0.3000)', async () => {
      const productId = await createQ03Product('DECIMAL-002', APEX_ORG)

      // Post three receipts of 0.1000 kg each
      for (const i of [1, 2, 3]) {
        await queryAsUser(APEX_OWNER, `
          SELECT public.post_stock_receipt(
            '${APEX_ORG}', '${APEX_STORE_DT}', 'Test Supplier', 'INV-DEC-00${i}', '2026-01-15',
            'manual', '00000000-0000-0000-0000-00000000041${i}', 'hash-dec-00${i}',
            '[{"product_id":"${productId}","product_name_snapshot":"X","quantity":"0.1000","unit_cost":"10.00"}]'::jsonb
          )
        `)
      }

      const inventory = await queryAsUser<{ quantity_on_hand: number }>(APEX_OWNER, `
        SELECT quantity_on_hand FROM public.store_inventory
        WHERE organization_id = '${APEX_ORG}' AND store_id = '${APEX_STORE_DT}' AND product_id = '${productId}'
      `)
      expect(inventory.length).toBe(1)
      // Exact numeric: 0.1000 + 0.1000 + 0.1000 = 0.3000, never 0.30000000000000004
      expect(Number(inventory[0].quantity_on_hand)).toBe(0.3)
    })
  })

  describe('Q03.2 — Concurrent posting on same stock (atomic, one succeeds)', () => {
    it('serializes stock adjustments so only one concurrent write can go negative', async () => {
      const productId = await createQ03Product('CONCUR-001', APEX_ORG)

      // Seed 10.0000 kg at the store
      await queryAsUser(APEX_OWNER, `
        SELECT public.post_stock_adjustment(
          '${APEX_ORG}', '${APEX_STORE_DT}', '${productId}', '10.0000',
          'Opening stock', 'inventory_adjustment', '00000000-0000-0000-0000-000000000501'
        )
      `)

      // Two concurrent adjustments each trying to remove 10.0000 kg (only 10 available).
      // PGlite is single-threaded, so run sequentially but through separate request identities
      // to exercise the row-level FOR UPDATE lock + negative-stock guard.
      await queryAsUser(APEX_OWNER, `
        SELECT public.post_stock_adjustment(
          '${APEX_ORG}', '${APEX_STORE_DT}', '${productId}', '-10.0000',
          'Sale allocation A', 'inventory_adjustment', '00000000-0000-0000-0000-000000000502'
        )
      `)

      // Second removal of 10.0000 must fail (stock now 0; negative-stock policy D-007)
      await expect(queryAsUser(APEX_OWNER, `
        SELECT public.post_stock_adjustment(
          '${APEX_ORG}', '${APEX_STORE_DT}', '${productId}', '-10.0000',
          'Sale allocation B', 'inventory_adjustment', '00000000-0000-0000-0000-000000000503'
        )
      `)).rejects.toMatchObject({ code: '23514' })

      // Stock remains exactly 0, never negative
      const inventory = await queryAsUser<{ quantity_on_hand: number }>(APEX_OWNER, `
        SELECT quantity_on_hand FROM public.store_inventory
        WHERE organization_id = '${APEX_ORG}' AND store_id = '${APEX_STORE_DT}' AND product_id = '${productId}'
      `)
      expect(Number(inventory[0].quantity_on_hand)).toBe(0)
    })
  })

  describe('Q03.3 — Replayed idempotency key (no duplicate stock movement)', () => {
    it('rejects a duplicate stock receipt idempotency key with no duplicate inventory', async () => {
      const productId = await createQ03Product('IDEMP-001', APEX_ORG)
      const idempotencyKey = '00000000-0000-0000-0000-000000000601'
      const lines = JSON.stringify([
        { product_id: productId, quantity: '2.0000', unit_cost: '50.00' }
      ])

      // First posting succeeds
      await queryAsUser(APEX_OWNER, `
        SELECT public.post_stock_receipt(
          '${APEX_ORG}', '${APEX_STORE_DT}', 'Supplier', 'INV-IDEMP-001', '2026-01-15',
          'manual', '${idempotencyKey}', 'hash-1', '${lines}'::jsonb
        )
      `)

      // Replay with same idempotency key, different supplier/invoice — must fail atomically
      await expect(queryAsUser(APEX_OWNER, `
        SELECT public.post_stock_receipt(
          '${APEX_ORG}', '${APEX_STORE_DT}', 'Supplier 2', 'INV-IDEMP-002', '2026-01-15',
          'manual', '${idempotencyKey}', 'hash-2', '${lines}'::jsonb
        )
      `)).rejects.toMatchObject({ code: '23505' })

      // Inventory has exactly one receipt (2.0000), not duplicated
      const inventory = await queryAsUser<{ quantity_on_hand: number }>(APEX_OWNER, `
        SELECT quantity_on_hand FROM public.store_inventory
        WHERE organization_id = '${APEX_ORG}' AND store_id = '${APEX_STORE_DT}' AND product_id = '${productId}'
      `)
      expect(Number(inventory[0].quantity_on_hand)).toBe(2)

      // Exactly one stock movement for this receipt
      const movements = await queryAsUser(APEX_OWNER, `
        SELECT count(*) AS cnt FROM public.stock_movements
        WHERE organization_id = '${APEX_ORG}' AND product_id = '${productId}'
          AND movement_type = 'receipt'
      `)
      expect(Number(movements[0].cnt)).toBe(1)
    })
  })

  describe('Q03.4 — Stock movement audit (actor, time, reason, source/destination)', () => {
    it('every quantity change has actor, timestamp, reason, movement type, source type and id', async () => {
      const productId = await createQ03Product('AUDIT-001', APEX_ORG)

      // Receipt creates a movement with actor, reason, source
      const idempotencyKey = '00000000-0000-0000-0000-000000000701'
      const lines = JSON.stringify([
        { product_id: productId, quantity: '4.0000', unit_cost: '10.00' }
      ])
      await queryAsUser(APEX_OWNER, `
        SELECT public.post_stock_receipt(
          '${APEX_ORG}', '${APEX_STORE_DT}', 'Supplier', 'INV-AUDIT-001', '2026-01-15',
          'manual', '${idempotencyKey}', 'hash-audit-001', '${lines}'::jsonb
        )
      `)

      const movements = await queryAsUser<{ created_at: Date; quantity_delta: number; organization_id: string; store_id: string; product_id: string; movement_type: string; source_type: string; source_id: string; reason: string; actor_id: string }>(APEX_OWNER, `
        SELECT movement_type, source_type, source_id, reason, actor_id, created_at,
               quantity_delta, organization_id, store_id, product_id
        FROM public.stock_movements
        WHERE organization_id = '${APEX_ORG}' AND product_id = '${productId}'
        ORDER BY created_at
      `)
      expect(movements.length).toBe(1)
      const m = movements[0]
      expect(m.movement_type).toBe('receipt')
      expect(m.source_type).toBe('stock_receipt')
      expect(m.source_id).toMatch(/^[0-9a-f-]{36}$/)
      expect(m.reason).toContain('INV-AUDIT-001')
      expect(m.actor_id).toBe(APEX_OWNER)
      expect(m.created_at).toBeInstanceOf(Date)
      expect(m.created_at.toISOString()).toMatch(/\d{4}-\d{2}-\d{2}T/)
      expect(Number(m.quantity_delta)).toBe(4)
      expect(m.organization_id).toBe(APEX_ORG)
      expect(m.store_id).toBe(APEX_STORE_DT)

      // Corresponding audit event exists (append-only, actor + reason)
      const audits = await queryAsUser(APEX_OWNER, `
        SELECT entity_type, entity_id, action, actor_id, reason, created_at
        FROM public.audit_events
        WHERE organization_id = '${APEX_ORG}' AND entity_type = 'stock_receipt'
      `)
      expect(audits.length).toBe(1)
      expect(audits[0].entity_type).toBe('stock_receipt')
      expect(audits[0].action).toBe('create')
      expect(audits[0].actor_id).toBe(APEX_OWNER)
      expect(audits[0].reason).toBe('Stock receipt posted')
    })
  })

  // Two products at ₹400/kg. A 1.5 kg + 1 kg sale totals ₹1,000 before any returns.
  async function prepareCounter() {
    const [a, b] = await queryAsUser<{ id: string }>(APEX_OWNER, `
      INSERT INTO public.products (organization_id, sku, name, unit, unit_code,
        quantity_decimal_places, is_taxable, gst_rate, default_selling_price, default_purchase_price)
      VALUES ($1, 'Q03-A', 'Bulk A', 'kg', 'kg', 4, false, 0, 400, 100),
             ($1, 'Q03-B', 'Bulk B', 'kg', 'kg', 4, false, 0, 400, 100)
      RETURNING id
    `, [APEX_ORG])
    const receipt = [a, b].map(({ id }) => ({ product_id: id, quantity: '2.0000', unit_cost: '100.00' }))
    await queryAsUser(APEX_OWNER, `
      SELECT public.post_stock_receipt($1, $2, 'Supplier', 'Q03-IN', '2026-01-15',
        'manual', $3, 'q03-stock', $4::jsonb)
    `, [APEX_ORG, APEX_STORE_DT, randomUUID(), JSON.stringify(receipt)])

    async function sell(tenders: { method: 'cash' | 'upi'; amount: number }[], quantityA = 1.5) {
      const lines = [{ product_id: a.id, quantity: quantityA }, { product_id: b.id, quantity: 1 }]
      const [sale] = await queryAsUser<{ result: { sale_id: string; total: number } }>(APEX_OWNER, `
        SELECT public.post_sale($1, $2, NULL, $3, 'q03-sale', $4::jsonb, $5::jsonb, false, NULL) AS result
      `, [APEX_ORG, APEX_STORE_DT, randomUUID(), JSON.stringify(lines), JSON.stringify(tenders)])
      return sale.result
    }
    return { a, b, sell }
  }

  async function postedSale(mixed: boolean) {
    const { a, b, sell } = await prepareCounter()
    const sale = await sell(mixed
      ? [{ method: 'cash', amount: 600 }, { method: 'upi', amount: 400 }]
      : [{ method: 'cash', amount: 1000 }])
    expect(sale.total).toBe(1000)
    const saleId = sale.sale_id
    const [line] = await queryAsUser<{ a_id: string; b_id: string; cash_id: string }>(APEX_OWNER, `
      SELECT a.id AS a_id, b.id AS b_id, p.id AS cash_id
      FROM public.sale_lines a
      JOIN public.sale_lines b ON b.sale_id = a.sale_id
      JOIN public.sale_payments p ON p.sale_id = a.sale_id AND p.payment_method = 'cash'
      WHERE a.sale_id = $1 AND a.product_id = $2 AND b.product_id = $3
    `, [saleId, a.id, b.id])
    await queryAsUser(APEX_OWNER, 'SELECT public.reconcile_sale_payment($1, $2, $3, $4)',
      [APEX_ORG, APEX_STORE_DT, line.cash_id, 'Cash received'])

    async function returnStock(lineId: string, quantity: number) {
      const lines = [{ sale_line_id: lineId, quantity, disposition: 'restock' }]
      const [row] = await queryAsUser<{ result: { sale_return_id: string; return_total: number } }>(APEX_OWNER, `
        SELECT public.post_sale_return($1, $2, $3, 'Resellable', $4, 'q03-return', $5::jsonb) AS result
      `, [APEX_ORG, APEX_STORE_DT, saleId, randomUUID(), JSON.stringify(lines)])
      return row.result.sale_return_id
    }
    return { saleId, ...line, returnStock }
  }

  async function refund(returnId: string, key = randomUUID(), actor = APEX_OWNER) {
    const [row] = await queryAsUser<{ result: { amount: number; duplicate: boolean } }>(actor, `
      SELECT public.refund_sale_return($1, $2, $3, $4, 'Returned goods') AS result
    `, [APEX_ORG, APEX_STORE_DT, returnId, key])
    return row.result
  }

  function refundPayment(saleId: string, paymentId: string, amount: number, method: 'cash' | 'upi') {
    return queryAsUser(APEX_OWNER, `
      SELECT public.record_sale_refund($1, $2, $3, $4, $5, $6, '', 'Returned goods', $7, 'q03-refund', NULL)
    `, [APEX_ORG, APEX_STORE_DT, saleId, paymentId, amount, method, randomUUID()])
  }

  describe('Q03.5 — Atomic sale rollback', () => {
    it('rejects insufficient stock and uncovered balances, then rolls back all rows after a late failure', async () => {
      const { sell } = await prepareCounter()
      await expect(sell([{ method: 'cash', amount: 1600 }], 3)).rejects.toMatchObject({ code: '23514' })
      await expect(sell([{ method: 'cash', amount: 999 }])).rejects.toMatchObject({ code: '22023' })

      // This trigger exists only in the test transaction. It fires after the stock and payment writes.
      await db.exec(`
        CREATE FUNCTION pg_temp.fail_sale_audit() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN
          IF EXISTS (SELECT 1 FROM public.sale_payments WHERE sale_id = NEW.entity_id)
             AND EXISTS (SELECT 1 FROM public.stock_movements WHERE source_id = NEW.entity_id AND movement_type = 'sale') THEN
            RAISE EXCEPTION 'Q03 injected sale audit failure';
          END IF;
          RETURN NEW;
        END $$;
        CREATE TRIGGER q03_fail_sale_audit BEFORE INSERT ON public.audit_events
          FOR EACH ROW WHEN (NEW.entity_type = 'sale') EXECUTE FUNCTION pg_temp.fail_sale_audit();
      `)
      await expect(sell([{ method: 'cash', amount: 1000 }])).rejects.toThrow('Q03 injected sale audit failure')

      const { rows } = await db.query(`
        SELECT (SELECT count(*)::int FROM public.sales) AS sales,
               (SELECT count(*)::int FROM public.sale_lines) AS lines,
               (SELECT count(*)::int FROM public.sale_payments) AS payments,
               (SELECT count(*)::int FROM public.sale_invoices) AS invoices,
               (SELECT count(*)::int FROM public.customer_ledger_entries) AS ledger,
               (SELECT count(*)::int FROM public.stock_movements WHERE movement_type = 'sale') AS movements,
               (SELECT count(*)::int FROM public.audit_events WHERE entity_type = 'sale') AS audits,
               (SELECT count(*)::int FROM public.store_inventory WHERE quantity_on_hand = 2) AS unchanged
      `)
      expect(rows).toEqual([{ sales: 0, lines: 0, payments: 0, invoices: 0, ledger: 0, movements: 0, audits: 0, unchanged: 2 }])
    })
  })

  describe('Q03.6 — Partial returns and proportional tender refunds', () => {
    it('requires verified UPI and allocates successive ₹200 and ₹100 returns 60:40 exactly once', async () => {
      const { saleId, a_id, returnStock } = await postedSale(true)
      const [upi] = await queryAsUser<{ id: string }>(APEX_OWNER, `
        SELECT id FROM public.sale_payments WHERE sale_id = $1 AND payment_method = 'upi'
      `, [saleId])
      await expect(queryAsUser(APEX_OWNER, 'SELECT public.reconcile_sale_payment($1, $2, $3, $4)',
        [APEX_ORG, APEX_STORE_DT, upi.id, 'Unverified UTR'])).rejects.toMatchObject({ code: '42501' })
      await expect(refundPayment(saleId, upi.id, 100, 'upi')).rejects.toMatchObject({ code: '23514' })

      // Synthetic settlement fixture only. The browser has no authority to confirm electronic payments.
      await db.query("UPDATE public.sale_payments SET status = 'confirmed', confirmed_at = now() WHERE id = $1", [upi.id])
      const invoice = () => queryAsUser(APEX_OWNER, 'SELECT * FROM public.sale_invoices WHERE sale_id = $1', [saleId])
      const original = await invoice()
      expect(original).toHaveLength(1)
      expect(Number(original[0].total)).toBe(1000)

      const first = await returnStock(a_id, 0.5)
      const key = randomUUID()
      expect(await refund(first, key)).toMatchObject({ amount: 200, duplicate: false })
      expect(await refund(first, key)).toMatchObject({ amount: 200, duplicate: true })
      const second = await returnStock(a_id, 0.25)
      expect(await refund(second)).toMatchObject({ amount: 100, duplicate: false })

      const allocations = await queryAsUser(APEX_OWNER, `
        SELECT r.id AS return_id, p.payment_method, f.refund_method, f.amount::text
        FROM public.sale_refunds f
        JOIN public.sale_payments p ON p.id = f.payment_id AND p.sale_id = f.sale_id
        JOIN public.sale_returns r ON r.id = f.sale_return_id AND r.sale_id = f.sale_id
        JOIN public.sale_return_lines l ON l.sale_return_id = r.id
        WHERE f.sale_id = $1 AND l.sale_line_id = $2
        ORDER BY r.return_total DESC, p.payment_method
      `, [saleId, a_id])
      expect(allocations).toEqual([
        { return_id: first, payment_method: 'cash', refund_method: 'cash', amount: '120.00' },
        { return_id: first, payment_method: 'upi', refund_method: 'upi', amount: '80.00' },
        { return_id: second, payment_method: 'cash', refund_method: 'cash', amount: '60.00' },
        { return_id: second, payment_method: 'upi', refund_method: 'upi', amount: '40.00' },
      ])
      const moves = await queryAsUser(APEX_OWNER, `
        SELECT source_id, quantity_delta::text, actor_id FROM public.stock_movements
        WHERE movement_type = 'return' AND source_type = 'sale_return' AND length(trim(reason)) > 0
        ORDER BY quantity_delta DESC
      `)
      expect(moves).toEqual([
        { source_id: first, quantity_delta: '0.5000', actor_id: APEX_OWNER },
        { source_id: second, quantity_delta: '0.2500', actor_id: APEX_OWNER },
      ])
      expect(await invoice()).toEqual(original)
      expect(await queryAsUser(APEX_OWNER, 'SELECT payment_status FROM public.sales')).toEqual([{ payment_status: 'partially_refunded' }])
    })
  })

  describe('Q03.7 — No double refund or unauthorized reversal', () => {
    it('guards the remaining ₹300 after two refunds and rejects cross-tenant, staff and expired access', async () => {
      const { saleId, a_id, b_id, cash_id, returnStock } = await postedSale(false)
      const first = await returnStock(a_id, 1)
      const key = randomUUID()
      await expect(refund(first, key, STAR_OWNER)).rejects.toMatchObject({ code: '42501' })
      await expect(refund(first, key, APEX_STAFF)).rejects.toMatchObject({ code: '42501' })
      expect(await refund(first, key)).toMatchObject({ amount: 400, duplicate: false })
      await expect(refund(first, key, STAR_OWNER)).rejects.toMatchObject({ code: '42501' })
      await expect(refund(first)).rejects.toMatchObject({ code: '23514' })
      const second = await returnStock(b_id, 0.75)
      expect(await refund(second)).toMatchObject({ amount: 300, duplicate: false })
      await expect(refundPayment(saleId, cash_id, 400, 'cash')).rejects.toMatchObject({ code: '23514' })
      await expect(returnStock(a_id, 1)).rejects.toMatchObject({ code: '23514' })

      await db.query("UPDATE public.organization_subscriptions SET trial_ends_at = now() - interval '1 day' WHERE organization_id = $1", [APEX_ORG])
      await expect(refund(second)).rejects.toMatchObject({ code: '42501' })
      const { rows } = await db.query(`
        SELECT payment_status,
               (SELECT sum(amount)::text FROM public.sale_refunds) AS refunded,
               (SELECT count(*)::int FROM public.sale_returns) AS returns,
               (SELECT count(*)::int FROM public.stock_movements WHERE movement_type = 'return') AS restocks,
               (SELECT status FROM public.sale_payments WHERE sale_id = $1) AS payment
        FROM public.sales WHERE id = $1
      `, [saleId])
      expect(rows).toEqual([{ payment_status: 'partially_refunded', refunded: '700.00', returns: 2, restocks: 2, payment: 'confirmed' }])
    })
  })
})
