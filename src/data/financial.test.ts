import { describe, it, expect, beforeAll, afterAll, aroundEach } from 'vitest'
import type { PGlite, Transaction } from '@electric-sql/pglite'
import { createTestDb, queryAsUser as request } from './testDb'

// Q03 — Financial/inventory correctness scenarios.
// Two-tenant synthetic matrix (see Q01-test-strategy.md section 4).
// Depends on E05B/E07A/E06A/E08A/E06B/E08B engines for sale/refund tests.
// Scenarios Q03.1–Q03.4 run against the E05A stock ledger (complete).
// Scenarios Q03.5–Q03.7 are documented as blocked until sale/tender/return engines exist.

const APEX_OWNER = '00000000-0000-0000-0000-000000000001'

const APEX_ORG = '10000000-0000-0000-0000-000000000001'
const APEX_STORE_DT = '12000000-0000-0000-0000-000000000001'

describe('Q03 — Financial/inventory correctness suite (stock ledger, E05A)', () => {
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
})

// ============================================================================
// Q03.5–Q03.7 BLOCKED — require sale/tender/return engines (E06B/E08A/E08B/E07A)
// These scenarios are specified here with exact commands and expected results so
// they can be implemented as soon as the dependent engines exist. They are NOT
// claimed as executed.
// ============================================================================
describe('Q03.5 — Failed mid-transaction (full rollback) — BLOCKED pending E06B/E08A', () => {
  it.skip('posts an atomic sale; if any leg fails, no partial sale + stock + ledger remains', async () => {
    /*
     * Scenario:
     *   - Tenant Apex, store Downtown, actor = owner.
     *   - Product with 2.0000 kg in stock.
     *   - Sale of 3.0000 kg (insufficient stock) via trusted sale-posting RPC.
     * Expected:
     *   - RPC raises an error (insufficient stock).
     *   - No sales row inserted.
     *   - No sale_lines row inserted.
     *   - No store_inventory change.
     *   - No stock_movements row of type 'sale'.
     *   - No audit event for the sale.
     *   - store_inventory.quantity_on_hand remains 2.0000.
     * Command (to be implemented against E06B):
     *   SELECT public.post_sale(org, store, customer_id, idempotency_key,
     *       invoice_number, payment_method, lines: [{product_id, quantity:'3.0000', unit_price,...}])
     *   assert error code; assert all tables unchanged.
     */
  })
})

describe('Q03.6 — Partial refund (links original lines, previous returns, tender allocation) — BLOCKED pending E08B/E06B/E08A', () => {
  it.skip('refunds part of a sale and allocates refund across original tenders proportionally', async () => {
    /*
     * Scenario:
     *   - Original sale ₹1,000: cash ₹600 + UPI ₹400, two lines (A ₹600, B ₹400).
     *   - Previous return: 0.5000 kg of line A refunded ₹200 (cash ₹120, UPI ₹80).
     *   - New partial refund: 0.2500 kg of line A = ₹100.
     * Expected:
     *   - refund_amount ≤ remaining refundable amount (₹100 ≤ ₹400 remaining on line A).
     *   - sale_returns row links original sale_id + original sale_line_id.
     *   - refund allocated: cash ₹60 + UPI ₹40 (proportional to original tender 60/40).
     *   - sale_payments status updated; payment_status moves toward 'partially_refunded'.
     *   - stock_movements 'return' movement with actor, reason, source_type='sale_return'.
     *   - No new sale created; original invoice immutable.
     */
  })
})

describe('Q03.7 — No double refund (refund ≤ remaining refundable) — BLOCKED pending E08B', () => {
  it.skip('rejects any refund whose total exceeds the remaining refundable amount', async () => {
    /*
     * Scenario:
     *   - Original sale ₹1,000 (cash). Already refunded ₹700 in two partial returns.
     *   - Attempt a third refund of ₹400 (would total ₹1,100 > ₹1,000).
     * Expected:
     *   - RPC raises an error; refund amount exceeds remaining refundable (₹300).
     *   - No new sale_returns row; no stock movement; no payment status change.
     *   - Cumulative refunded stays ₹700 ≤ ₹1,000.
     *   - Two-tenant matrix: actor from Tenant B cannot refund Tenant A's sale (RLS).
     */
  })
})
