import { describe, it, expect, beforeAll, afterAll, aroundEach } from 'vitest'
import type { PGlite, Transaction } from '@electric-sql/pglite'
import { createTestDb, withTestIdentity } from '../data/testDb'

import { postStockReceipt, adjustStockQuantity, postStockTransfer, getLowStockAlerts, getExpiringBatches } from './stock/service'
import { createPurchaseOrder, receivePurchaseOrder, postPurchaseReturn, recordSupplierPayment } from './purchasing/service'
import { postSale, reconcileSalePayment, postSaleReturn, recordSaleRefund, getInvoiceSnapshot } from './sale/service'
import { recordCustomerPayment, getCustomerStatement } from './crm/service'
import { recordExpense, voidExpense, openCashSession, closeCashSession } from './finance/service'
import { bookAppointment, rescheduleAppointment, cancelAppointment } from './scheduling/service'
import { enqueueNotification } from './notifications/service'
import { registerStorageObject, softDeleteStorageObject } from './files/service'
import { recordIntegrationEvent } from './integrations/service'
import { getFinanceReconciliation, getCollectionsReport } from './reports/service'
import { getOrganizationAccessState, hasWorkspaceEntitlement } from './entitlements/service'
import { SHARED_ENGINE_REGISTRY } from './registry'

const APEX_OWNER = '00000000-0000-0000-0000-000000000001'
const APEX_STAFF1 = '00000000-0000-0000-0000-000000000003' // assigned APEX_STORE_DT only
const APEX_DEACTIVATED = '00000000-0000-0000-0000-000000000005'
const STAR_OWNER = '00000000-0000-0000-0000-000000000006'
const PLATFORM_ADMIN = '00000000-0000-0000-0000-000000000009'

const APEX_ORG = '10000000-0000-0000-0000-000000000001'
const STAR_ORG = '20000000-0000-0000-0000-000000000001'
const APEX_STORE_DT = '12000000-0000-0000-0000-000000000001'
const APEX_STORE_WST = '12000000-0000-0000-0000-000000000002'
const STAR_STORE_CTR = '22000000-0000-0000-0000-000000000001'

describe('Phase 0 Shared Backend — EQA, Q02 Security & Q03 Financial Correctness', () => {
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

  const asUser = <T>(userId: string, fn: () => Promise<T>) => withTestIdentity(db, userId, fn)
  const asAnon = <T>(fn: () => Promise<T>) => withTestIdentity(db, null, fn)
  const client = {
    query: <T>(sql: string, params?: unknown[]) => db.query<T>(sql, params),
  }

  it('publishes complete stable E01–E18 registry contract', () => {
    expect(Object.keys(SHARED_ENGINE_REGISTRY)).toHaveLength(18)
    for (let i = 1; i <= 18; i++) {
      const id = `E${String(i).padStart(2, '0')}` as keyof typeof SHARED_ENGINE_REGISTRY
      expect(SHARED_ENGINE_REGISTRY[id]).toBeDefined()
      expect(SHARED_ENGINE_REGISTRY[id].name.length).toBeGreaterThan(0)
    }
  })

  it('S03: enforces trial clock, paid expiry, and blocks tenant self-activation', async () => {
    // Active trial allows access & entitlements
    const state = await asUser(APEX_OWNER, () => getOrganizationAccessState(client, APEX_OWNER, APEX_ORG))
    expect(state.status).toBe('trialing')
    expect(state.has_access).toBe(true)
    expect(await asUser(APEX_OWNER, () => hasWorkspaceEntitlement(client, APEX_OWNER, APEX_ORG, 'sales'))).toBe(true)
    expect(await asUser(APEX_OWNER, () => hasWorkspaceEntitlement(client, APEX_OWNER, APEX_ORG, 'inventory'))).toBe(true)

    // Tenant owner CANNOT self-activate a paid subscription
    const selfActivate = await asUser(APEX_OWNER, async () => {
      const res = await db.query(
        `UPDATE public.organization_subscriptions SET status = 'active', paid_through = now() + interval '1 year' WHERE organization_id = $1 RETURNING organization_id`,
        [APEX_ORG],
      )
      return res.rows.length
    })
    expect(selfActivate).toBe(0)

    // Platform admin sets trial expired -> entitlement denied!
    await asUser(PLATFORM_ADMIN, async () => {
      await db.query(
        `UPDATE public.organization_subscriptions SET status = 'trialing', trial_ends_at = now() - interval '1 day' WHERE organization_id = $1`,
        [APEX_ORG],
      )
    })
    const expired = await asUser(APEX_OWNER, () => getOrganizationAccessState(client, APEX_OWNER, APEX_ORG))
    expect(expired.status).toBe('expired')
    expect(expired.has_access).toBe(false)
    expect(await asUser(APEX_OWNER, () => hasWorkspaceEntitlement(client, APEX_OWNER, APEX_ORG, 'sales'))).toBe(false)

    // Platform admin activates paid subscription -> allowed again
    await asUser(PLATFORM_ADMIN, async () => {
      await db.query(
        `UPDATE public.organization_subscriptions SET status = 'active', paid_through = now() + interval '1 year' WHERE organization_id = $1`,
        [APEX_ORG],
      )
    })
    expect(await asUser(APEX_OWNER, () => hasWorkspaceEntitlement(client, APEX_OWNER, APEX_ORG, 'sales'))).toBe(true)

    // Cross-tenant access state query denied
    await expect(asUser(STAR_OWNER, () => getOrganizationAccessState(client, STAR_OWNER, APEX_ORG))).rejects.toThrow()
  })

  it('EQA + Q03: full purchase -> batch/WAC stock -> fractional sale -> mixed tender -> partial return -> refund -> cash -> reconciliation', async () => {
    // 1. Configure GST exclusive tax settings for Apex
    await asUser(APEX_OWNER, async () => {
      await db.query(
        `SELECT public.set_business_settings($1, 'Apex Mobiles', 'Apex Pvt Ltd', '29ABCDE1234F1Z5', 'MG Road', '+918000000000', 'a@apex.local', '29', 'APX', 'exclusive', true, false)`,
        [APEX_ORG],
      )
    })

    // 2. Create fractional product (Rice 18% omitted -> 5% GST) & serialized mobile product
    const grainId = await asUser(APEX_OWNER, async () => {
      const r = await db.query<{ id: string }>(
        `SELECT (public.create_product($1,'Basmati Rice','RICE-1','890123','Apex','','1kg','', 'kg','1006',true,5,false,false,100,60)).id AS id`,
        [APEX_ORG],
      )
      return r.rows[0].id
    })

    const supplierId = await asUser(APEX_OWNER, async () => {
      const r = await db.query<{ id: string }>(
        `INSERT INTO public.suppliers (organization_id, name) VALUES ($1, 'Grain Depot') RETURNING id`,
        [APEX_ORG],
      )
      return r.rows[0].id
    })

    // 3. E10: Create & receive purchase order (10 kg @ 60 = 600)
    const po = await asUser(APEX_OWNER, () =>
      createPurchaseOrder(client, APEX_OWNER, {
        organizationId: APEX_ORG,
        storeId: APEX_STORE_DT,
        supplierId,
        idempotencyKey: '30000000-0000-0000-0000-000000000001',
        lines: [{ productId: grainId, quantity: 10, unitCost: 60 }],
      }),
    )
    expect(Number(po.total_amount)).toBe(600)

    const recv = await asUser(APEX_OWNER, () =>
      receivePurchaseOrder(client, APEX_OWNER, {
        organizationId: APEX_ORG,
        storeId: APEX_STORE_DT,
        purchaseOrderId: po.purchase_order_id,
        invoiceNumber: 'SUP-INV-1',
        invoiceDate: '2026-12-01',
        idempotencyKey: '30000000-0000-0000-0000-000000000002',
        requestHash: 'hash-po-recv-1',
      }),
    )
    expect(Number(recv.payable_added)).toBe(600)

    // Idempotent duplicate PO receive does not double inventory
    const recvDup = await asUser(APEX_OWNER, () =>
      receivePurchaseOrder(client, APEX_OWNER, {
        organizationId: APEX_ORG,
        storeId: APEX_STORE_DT,
        purchaseOrderId: po.purchase_order_id,
        invoiceNumber: 'SUP-INV-1',
        invoiceDate: '2026-12-01',
        idempotencyKey: '30000000-0000-0000-0000-000000000002',
        requestHash: 'hash-po-recv-1',
      }),
    )
    expect(recvDup.duplicate).toBe(true)

    // 4. E05A/E05B: Second stock receipt with batch/expiry -> weighted average cost!
    // (10 @ 60 + 5 @ 90) / 15 = 1050 / 15 = 70.00
    const r2 = await asUser(APEX_OWNER, () =>
      postStockReceipt(client, APEX_OWNER, {
        organizationId: APEX_ORG,
        storeId: APEX_STORE_DT,
        supplierId,
        supplierName: 'Grain Depot',
        invoiceNumber: 'SUP-INV-2',
        invoiceDate: '2026-12-02',
        intakeMethod: 'manual',
        idempotencyKey: '30000000-0000-0000-0000-000000000003',
        requestHash: 'hash-r2',
        lines: [{ productId: grainId, quantity: 5, unitCost: 90, batchNumber: 'B-DEC', expiryDate: '2027-01-10' }],
      }),
    )
    expect(r2.status).toBe('posted')

    // Reusing idempotency key with DIFFERENT payload is rejected
    await expect(
      asUser(APEX_OWNER, () =>
        postStockReceipt(client, APEX_OWNER, {
          organizationId: APEX_ORG,
          storeId: APEX_STORE_DT,
          supplierName: 'Grain Depot',
          invoiceNumber: 'SUP-INV-2',
          invoiceDate: '2026-12-02',
          intakeMethod: 'manual',
          idempotencyKey: '30000000-0000-0000-0000-000000000003',
          requestHash: 'hash-TAMPERED',
          lines: [{ productId: grainId, quantity: 99, unitCost: 1 }],
        }),
      ),
    ).rejects.toThrow(/different payload/i)

    const invAfterReceipts = await asUser(APEX_OWNER, () =>
      db.query<{ quantity_on_hand: string; average_cost: string }>(
        `SELECT quantity_on_hand, average_cost FROM public.store_inventory WHERE store_id = $1 AND product_id = $2`,
        [APEX_STORE_DT, grainId],
      ),
    )
    expect(Number(invAfterReceipts.rows[0].quantity_on_hand)).toBe(15)
    expect(Number(invAfterReceipts.rows[0].average_cost)).toBe(70)

    // Expiring batch query works
    const expiring = await asUser(APEX_OWNER, () => getExpiringBatches(client, APEX_OWNER, APEX_ORG, APEX_STORE_DT, 60))
    expect(expiring.length).toBe(1)

    // Negative stock adjustment rejected
    await expect(
      asUser(APEX_OWNER, () =>
        adjustStockQuantity(client, APEX_OWNER, {
          organizationId: APEX_ORG,
          storeId: APEX_STORE_DT,
          productId: grainId,
          quantityDelta: -999,
          adjustmentType: 'adjustment',
          reason: 'Bad count',
          idempotencyKey: '30000000-0000-0000-0000-000000000004',
          requestHash: 'hash-adj-bad',
        }),
      ),
    ).rejects.toThrow(/negative stock/i)

    // Branch transfer 2.5 kg DT -> WST (leaves 12.5 kg @ DT, 2.5 kg @ WST)
    await asUser(APEX_OWNER, () =>
      postStockTransfer(client, APEX_OWNER, {
        organizationId: APEX_ORG,
        fromStoreId: APEX_STORE_DT,
        toStoreId: APEX_STORE_WST,
        idempotencyKey: '30000000-0000-0000-0000-000000000005',
        requestHash: 'hash-tr-1',
        lines: [{ productId: grainId, quantity: 2.5 }],
        notes: 'Balance branches',
      }),
    )

    // Purchase return 1 kg @ 60 (leaves 11.5 kg @ DT, reduces supplier payable by 60 -> 540)
    await asUser(APEX_OWNER, () =>
      postPurchaseReturn(client, APEX_OWNER, {
        organizationId: APEX_ORG,
        storeId: APEX_STORE_DT,
        supplierId,
        reason: 'Damaged bag',
        idempotencyKey: '30000000-0000-0000-0000-000000000006',
        requestHash: 'hash-pret-1',
        lines: [{ productId: grainId, quantity: 1, unitCost: 60 }],
      }),
    )
    await asUser(APEX_OWNER, () =>
      recordSupplierPayment(client, APEX_OWNER, {
        organizationId: APEX_ORG,
        storeId: APEX_STORE_DT,
        supplierId,
        amount: 200,
        idempotencyKey: '30000000-0000-0000-0000-000000000007',
      }),
    )

    // 5. E11: Open cash session (opening 1000)
    const cashSession = await asUser(APEX_OWNER, () =>
      openCashSession(client, APEX_OWNER, APEX_ORG, APEX_STORE_DT, 1000),
    )

    // 6. E06B: Fractional sale 2.500 kg @ 100 = 250 + 5% GST (12.50) = 262.50
    // Mixed tender: cash 162.50 + upi 100.00
    const sale = await asUser(APEX_OWNER, () =>
      postSale(client, APEX_OWNER, {
        organizationId: APEX_ORG,
        storeId: APEX_STORE_DT,
        idempotencyKey: '30000000-0000-0000-0000-000000000010',
        requestHash: 'hash-sale-1',
        lines: [{ productId: grainId, quantity: 2.5 }],
        tenders: [
          { method: 'cash', amount: 162.5 },
          { method: 'upi', amount: 100, externalReference: 'UTR123' },
        ],
      }),
    )
    expect(Number(sale.taxable_subtotal)).toBe(250)
    expect(Number(sale.tax_total)).toBe(12.5)
    expect(Number(sale.total)).toBe(262.5)
    expect(sale.invoice_number).toMatch(/^APX-APEX-DT-\d{4}-\d{2}-000001$/)

    // Replay same sale idempotency key -> duplicate, no double stock deduction!
    const saleDup = await asUser(APEX_OWNER, () =>
      postSale(client, APEX_OWNER, {
        organizationId: APEX_ORG,
        storeId: APEX_STORE_DT,
        idempotencyKey: '30000000-0000-0000-0000-000000000010',
        requestHash: 'hash-sale-1',
        lines: [{ productId: grainId, quantity: 2.5 }],
        tenders: [
          { method: 'cash', amount: 162.5 },
          { method: 'upi', amount: 100, externalReference: 'UTR123' },
        ],
      }),
    )
    expect(saleDup.duplicate).toBe(true)
    await expect(asUser(APEX_OWNER, () => postSale(client, APEX_OWNER, {
      organizationId: APEX_ORG, storeId: APEX_STORE_DT,
      idempotencyKey: '30000000-0000-0000-0000-000000000010',
      requestHash: 'hash-sale-1', lines: [{ productId: grainId, quantity: 2.5 }],
      tenders: [{ method: 'cash', amount: 262.5 }],
    }))).rejects.toMatchObject({ code: '23505' })

    const snapshot = await asUser(APEX_OWNER, () => getInvoiceSnapshot(client, APEX_OWNER, APEX_ORG, APEX_STORE_DT, sale.sale_id))
    expect(snapshot.lines).toHaveLength(1)
    expect(snapshot.payments).toHaveLength(2)

    const cashPayment = snapshot.payments.find((p: any) => p.payment_method === 'cash')
    await asUser(APEX_OWNER, () => reconcileSalePayment(client, APEX_OWNER, APEX_ORG, APEX_STORE_DT, cashPayment.id, 'CASH-OK'))

    // 7. E08B: Partial fractional return 0.5 kg (taxable 50 + tax 2.50 = 52.50) restocked!
    const ret = await asUser(APEX_OWNER, () =>
      postSaleReturn(client, APEX_OWNER, {
        organizationId: APEX_ORG,
        storeId: APEX_STORE_DT,
        saleId: sale.sale_id,
        reason: 'Customer returned half kg',
        idempotencyKey: '30000000-0000-0000-0000-000000000011',
        requestHash: 'hash-ret-1',
        lines: [{ saleLineId: snapshot.lines[0].id, quantity: 0.5, disposition: 'restock' }],
      }),
    )
    expect(Number(ret.return_total)).toBe(52.5)

    // Over-return rejected (2.5 sold - 0.5 returned = 2.0 left; trying 2.5!)
    await expect(
      asUser(APEX_OWNER, () =>
        postSaleReturn(client, APEX_OWNER, {
          organizationId: APEX_ORG,
          storeId: APEX_STORE_DT,
          saleId: sale.sale_id,
          reason: 'Over return',
          idempotencyKey: '30000000-0000-0000-0000-000000000012',
          requestHash: 'hash-ret-over',
          lines: [{ saleLineId: snapshot.lines[0].id, quantity: 2.5, disposition: 'restock' }],
        }),
      ),
    ).rejects.toThrow(/exceeds sold quantity/i)

    // Refund 52.50 cash against the 162.50 cash payment
    const refund = await asUser(APEX_OWNER, () =>
      recordSaleRefund(client, APEX_OWNER, {
        organizationId: APEX_ORG,
        storeId: APEX_STORE_DT,
        saleId: sale.sale_id,
        paymentId: cashPayment.id,
        amount: 52.5,
        refundMethod: 'cash',
        reason: 'Partial return refund',
        idempotencyKey: '30000000-0000-0000-0000-000000000013',
        requestHash: 'hash-ref-1',
        saleReturnId: ret.sale_return_id,
      }),
    )
    expect(refund.sale_payment_status).toBe('partially_refunded')

    // Over-refund rejected (remaining on cash payment is 110.00; trying 150.00!)
    await expect(
      asUser(APEX_OWNER, () =>
        recordSaleRefund(client, APEX_OWNER, {
          organizationId: APEX_ORG,
          storeId: APEX_STORE_DT,
          saleId: sale.sale_id,
          paymentId: cashPayment.id,
          amount: 150,
          refundMethod: 'cash',
          reason: 'Double refund attempt',
          idempotencyKey: '30000000-0000-0000-0000-000000000014',
          requestHash: 'hash-ref-over',
        }),
      ),
    ).rejects.toThrow(/exceeds remaining refundable/i)

    // 8. E11: Record active cash expense (50) + voided expense (999)
    await asUser(APEX_OWNER, () =>
      recordExpense(client, APEX_OWNER, {
        organizationId: APEX_ORG,
        storeId: APEX_STORE_DT,
        category: 'Electricity',
        amount: 50,
        paymentMethod: 'cash',
        expenseDate: '2026-12-23',
        idempotencyKey: '30000000-0000-0000-0000-000000000020',
      }),
    )
    const expVoid = await asUser(APEX_OWNER, () =>
      recordExpense(client, APEX_OWNER, {
        organizationId: APEX_ORG,
        storeId: APEX_STORE_DT,
        category: 'Mistake',
        amount: 999,
        paymentMethod: 'cash',
        expenseDate: '2026-12-23',
        idempotencyKey: '30000000-0000-0000-0000-000000000021',
      }),
    )
    await asUser(APEX_OWNER, () => voidExpense(client, APEX_OWNER, APEX_ORG, APEX_STORE_DT, expVoid.expense_id, 'Entered by mistake'))

    // Close cash session: opening 1000 + cash_in 162.50 - cash_refund 52.50 - active_exp 50 = 1060.00!
    const closed = await asUser(APEX_OWNER, () =>
      closeCashSession(client, APEX_OWNER, APEX_ORG, APEX_STORE_DT, cashSession.session_id, 1060),
    )
    expect(Number(closed.expected_closing_cash)).toBe(1060)
    expect(Number(closed.variance)).toBe(0)

    // 9. E14: Finance reconciliation & collections report reconcile 100%!
    const rec = await asUser(APEX_OWNER, () => getFinanceReconciliation(client, APEX_OWNER, APEX_ORG, APEX_STORE_DT))
    expect(Number(rec.gross_sales)).toBe(262.5)
    expect(Number(rec.returns_total)).toBe(52.5)
    expect(Number(rec.net_sales)).toBe(210)
    expect(Number(rec.refunds_total)).toBe(52.5)
    expect(Number(rec.expenses_active_total)).toBe(50)
    // Supplier payable = 600 (PO recv) - 60 (return) - 200 (payment) = 340
    expect(Number(rec.supplier_dues_payable)).toBe(340)
    expect(rec.cogs_basis).toBe('receipt_weighted_average_snapshot')

    // Inventory on hand at DT: 10 + 5 - 2.5 (tr) - 1 (pret) - 2.5 (sale) + 0.5 (ret) = 9.5 kg @ WAC 70 = 665.00
    expect(Number(rec.stock_valuation)).toBe(665)

    const collections = await asUser(APEX_OWNER, () => getCollectionsReport(client, APEX_OWNER, APEX_ORG, APEX_STORE_DT))
    const cashCol = collections.find((c: any) => c.payment_method === 'cash')
    expect(Number(cashCol.gross_collected)).toBe(162.5)
    expect(Number(cashCol.refunded)).toBe(52.5)
    expect(Number(cashCol.net_collected)).toBe(110)

    // Low stock alerts callable
    const alerts = await asUser(APEX_OWNER, () => getLowStockAlerts(client, APEX_OWNER, APEX_ORG, APEX_STORE_DT))
    expect(Array.isArray(alerts)).toBe(true)
  }, 30_000)

  it('E09B + E08A: credit policy strictly gates credit sales and tracks customer balance', async () => {
    const prodId = await asUser(APEX_OWNER, async () => {
      const r = await db.query<{ id: string }>(
        `SELECT (public.create_product($1,'Phone Case','CASE-1','','Apex','','','', 'piece','',false,0,false,false,200,100)).id AS id`,
        [APEX_ORG],
      )
      return r.rows[0].id
    })
    await asUser(APEX_OWNER, () =>
      postStockReceipt(client, APEX_OWNER, {
        organizationId: APEX_ORG,
        storeId: APEX_STORE_DT,
        supplierName: 'Case Supply',
        invoiceNumber: 'CS-1',
        invoiceDate: '2026-12-01',
        intakeMethod: 'manual',
        idempotencyKey: '40000000-0000-0000-0000-000000000001',
        requestHash: 'cs-1',
        lines: [{ productId: prodId, quantity: 10, unitCost: 100 }],
      }),
    )
    const custId = await asUser(APEX_OWNER, async () => {
      const r = await db.query<{ id: string }>(
        `INSERT INTO public.customers (organization_id, store_id, name, phone) VALUES ($1, $2, 'Regular Buyer', '+919999999999') RETURNING id`,
        [APEX_ORG, APEX_STORE_DT],
      )
      return r.rows[0].id
    })

    // Credit disabled by default -> denied!
    await expect(
      asUser(APEX_OWNER, () =>
        postSale(client, APEX_OWNER, {
          organizationId: APEX_ORG,
          storeId: APEX_STORE_DT,
          customerId: custId,
          idempotencyKey: '40000000-0000-0000-0000-000000000002',
          requestHash: 'credit-denied',
          lines: [{ productId: prodId, quantity: 1 }],
          tenders: [{ method: 'credit', amount: 200 }],
        }),
      ),
    ).rejects.toThrow(/credit policy is disabled/i)

    // Enable org + customer credit limit = 300
    await asUser(APEX_OWNER, async () => {
      await db.query(`SELECT public.set_business_settings($1,'Apex','Apex','','','','','29','APX','exclusive',false,true)`, [APEX_ORG])
      await db.query(
        `UPDATE public.customers SET credit_limit = 300 WHERE organization_id = $1 AND id = $2`,
        [APEX_ORG, custId],
      )
    })

    // 200 credit sale succeeds
    await asUser(APEX_OWNER, () =>
      postSale(client, APEX_OWNER, {
        organizationId: APEX_ORG,
        storeId: APEX_STORE_DT,
        customerId: custId,
        idempotencyKey: '40000000-0000-0000-0000-000000000003',
        requestHash: 'credit-ok',
        lines: [{ productId: prodId, quantity: 1 }],
        tenders: [{ method: 'credit', amount: 200 }],
      }),
    )

    // Second 200 credit sale exceeds 300 limit -> denied!
    await expect(
      asUser(APEX_OWNER, () =>
        postSale(client, APEX_OWNER, {
          organizationId: APEX_ORG,
          storeId: APEX_STORE_DT,
          customerId: custId,
          idempotencyKey: '40000000-0000-0000-0000-000000000004',
          requestHash: 'credit-over',
          lines: [{ productId: prodId, quantity: 1 }],
          tenders: [{ method: 'credit', amount: 200 }],
        }),
      ),
    ).rejects.toThrow(/credit limit exceeded/i)

    // Customer pays 120 -> balance becomes 80
    await asUser(APEX_OWNER, () =>
      recordCustomerPayment(client, APEX_OWNER, {
        organizationId: APEX_ORG,
        storeId: APEX_STORE_DT,
        customerId: custId,
        amount: 120,
        idempotencyKey: '40000000-0000-0000-0000-000000000005',
      }),
    )
    const stmt = await asUser(APEX_OWNER, () => getCustomerStatement(client, APEX_OWNER, APEX_ORG, custId))
    expect(Number(stmt.balance_due)).toBe(80)
  })

  it('E12 + E13 + E17 + E18: scheduling overlap, notification consent/dedupe, file isolation, integration dedupe', async () => {
    const custId = await asUser(APEX_OWNER, async () => {
      const r = await db.query<{ id: string }>(
        `INSERT INTO public.customers (organization_id, name, phone) VALUES ($1, 'Client A', '+919111111111') RETURNING id`,
        [APEX_ORG],
      )
      return r.rows[0].id
    })

    // E12: Resource scheduling rejects overlap, allows back-to-back, cancel frees slot
    const resId = await asUser(APEX_OWNER, async () => {
      const r = await db.query<{ id: string }>(
        `INSERT INTO public.service_resources (organization_id, store_id, name, resource_type) VALUES ($1,$2,'Chair 1','chair') RETURNING id`,
        [APEX_ORG, APEX_STORE_DT],
      )
      return r.rows[0].id
    })
    const a1 = await asUser(APEX_OWNER, () =>
      bookAppointment(client, APEX_OWNER, {
        organizationId: APEX_ORG,
        storeId: APEX_STORE_DT,
        resourceId: resId,
        customerId: custId,
        startsAt: '2026-12-25T10:00:00+05:30',
        endsAt: '2026-12-25T11:00:00+05:30',
      }),
    )
    await expect(
      asUser(APEX_OWNER, () =>
        bookAppointment(client, APEX_OWNER, {
          organizationId: APEX_ORG,
          storeId: APEX_STORE_DT,
          resourceId: resId,
          startsAt: '2026-12-25T10:30:00+05:30',
          endsAt: '2026-12-25T11:30:00+05:30',
        }),
      ),
    ).rejects.toThrow(/overlapping/i)

    const a2 = await asUser(APEX_OWNER, () =>
      bookAppointment(client, APEX_OWNER, {
        organizationId: APEX_ORG,
        storeId: APEX_STORE_DT,
        resourceId: resId,
        startsAt: '2026-12-25T11:00:00+05:30',
        endsAt: '2026-12-25T12:00:00+05:30',
      }),
    )
    await expect(
      asUser(APEX_OWNER, () =>
        rescheduleAppointment(client, APEX_OWNER, APEX_ORG, APEX_STORE_DT, a2.appointment_id, '2026-12-25T10:30:00+05:30', '2026-12-25T11:30:00+05:30'),
      ),
    ).rejects.toThrow(/conflicts/i)
    await asUser(APEX_OWNER, () => cancelAppointment(client, APEX_OWNER, APEX_ORG, APEX_STORE_DT, a1.appointment_id))
    await asUser(APEX_OWNER, () =>
      rescheduleAppointment(client, APEX_OWNER, APEX_ORG, APEX_STORE_DT, a2.appointment_id, '2026-12-25T10:15:00+05:30', '2026-12-25T11:15:00+05:30'),
    )

    // E13: Notification outbox suppresses without consent & dedupes
    const n1 = await asUser(APEX_OWNER, () =>
      enqueueNotification(client, APEX_OWNER, {
        organizationId: APEX_ORG,
        customerId: custId,
        channel: 'whatsapp',
        templateKey: 'booking_confirmed',
        recipient: '+919111111111',
        dedupeKey: 'bk-1',
      }),
    )
    expect(n1.status).toBe('suppressed_no_consent')
    const n1Dup = await asUser(APEX_OWNER, () =>
      enqueueNotification(client, APEX_OWNER, {
        organizationId: APEX_ORG,
        customerId: custId,
        channel: 'whatsapp',
        templateKey: 'booking_confirmed',
        recipient: '+919111111111',
        dedupeKey: 'bk-1',
      }),
    )
    expect(n1Dup.duplicate).toBe(true)

    await asUser(APEX_OWNER, () =>
      db.query(`INSERT INTO public.notification_consents (organization_id, customer_id, channel, opted_in) VALUES ($1,$2,'whatsapp',true)`, [APEX_ORG, custId]),
    )
    const n2 = await asUser(APEX_OWNER, () =>
      enqueueNotification(client, APEX_OWNER, {
        organizationId: APEX_ORG,
        customerId: custId,
        channel: 'whatsapp',
        templateKey: 'booking_reminder',
        recipient: '+919111111111',
        dedupeKey: 'bk-2',
      }),
    )
    expect(n2.status).toBe('pending')

    // E17: File metadata scoped to tenant prefix + soft delete
    const f1 = await asUser(APEX_OWNER, () =>
      registerStorageObject(client, APEX_OWNER, {
        organizationId: APEX_ORG,
        storeId: APEX_STORE_DT,
        bucketId: 'business-files',
        purpose: 'invoice_document',
        objectPath: `${APEX_ORG}/${APEX_STORE_DT}/inv-1.pdf`,
        mimeType: 'application/pdf',
        sizeBytes: 1024,
      }),
    )
    await expect(
      asUser(APEX_OWNER, () =>
        db.query(`SELECT public.register_file_object($1,$2,'business-files',$3,'bill.pdf','application/pdf',100,'invoice_document','')`, [APEX_ORG, APEX_STORE_DT, `${STAR_ORG}/steal.pdf`]),
      ),
    ).rejects.toThrow(/prefixed with organization_id/i)
    await asUser(APEX_OWNER, () => softDeleteStorageObject(client, APEX_OWNER, APEX_ORG, f1.file_id))
    const visible = await asUser(APEX_OWNER, () => db.query(`SELECT id FROM public.file_objects WHERE id = $1 AND status = 'active'`, [f1.file_id]))
    expect(visible.rows.length).toBe(0)

    // E18: Integration event dedupe & role guard
    const ev1 = await asUser(APEX_OWNER, () =>
      recordIntegrationEvent(client, APEX_OWNER, {
        organizationId: APEX_ORG,
        adapterKey: 'webhook_sandbox',
        direction: 'inbound',
        eventType: 'order.ping',
        dedupeKey: 'evt-1',
        payload: { ok: true },
      }),
    )
    const ev1Dup = await asUser(APEX_OWNER, () =>
      recordIntegrationEvent(client, APEX_OWNER, {
        organizationId: APEX_ORG,
        adapterKey: 'webhook_sandbox',
        direction: 'inbound',
        eventType: 'order.ping',
        dedupeKey: 'evt-1',
        payload: { ok: true },
      }),
    )
    expect(ev1.duplicate).toBe(false)
    expect(ev1Dup.duplicate).toBe(true)
    await expect(
      asUser(APEX_STAFF1, () =>
        recordIntegrationEvent(client, APEX_STAFF1, {
          organizationId: APEX_ORG,
          adapterKey: 'webhook_sandbox',
          direction: 'inbound',
          eventType: 'order.ping',
          dedupeKey: 'evt-staff',
          payload: {},
        }),
      ),
    ).rejects.toThrow(/Owner\/admin role required/i)
  })

  it('Q02: enforces cross-tenant, unassigned-branch, deactivated, anon, and immutability denials', async () => {
    // 1. Deactivated user denied all org/report access
    await expect(asUser(APEX_DEACTIVATED, () => getFinanceReconciliation(client, APEX_DEACTIVATED, APEX_ORG))).rejects.toThrow()

    // 2. Staff assigned to DT denied WST & denied Star org
    await expect(asUser(APEX_STAFF1, () => getFinanceReconciliation(client, APEX_STAFF1, APEX_ORG, APEX_STORE_WST))).rejects.toThrow()
    await expect(asUser(APEX_STAFF1, () => getFinanceReconciliation(client, APEX_STAFF1, STAR_ORG, STAR_STORE_CTR))).rejects.toThrow()

    // 3. Cross-tenant owner cannot read Apex records or call Apex RPCs
    await expect(
      asUser(STAR_OWNER, () =>
        postStockReceipt(client, STAR_OWNER, {
          organizationId: APEX_ORG,
          storeId: APEX_STORE_DT,
          supplierName: 'Evil',
          invoiceNumber: 'EVIL-1',
          invoiceDate: '2026-12-01',
          intakeMethod: 'manual',
          idempotencyKey: '50000000-0000-0000-0000-000000000001',
          requestHash: 'evil',
          lines: [{ productId: '50000000-0000-0000-0000-000000000002', quantity: 1, unitCost: 1 }],
        }),
      ),
    ).rejects.toMatchObject({ code: '42501' })

    // 4. Anon cannot execute transactional RPCs or read tenant tables
    await expect(asAnon(() => db.query(`SELECT public.get_finance_reconciliation($1, $2)`, [APEX_ORG, APEX_STORE_DT]))).rejects.toThrow()
    await expect(asAnon(() => db.query(`SELECT * FROM public.sales`))).rejects.toThrow()

    // 5. Direct client audit forging revoked from authenticated
    await expect(
      asUser(APEX_OWNER, () =>
        db.query(`SELECT public.record_audit_event($1,$2,$3,'sale',gen_random_uuid(),'forged')`, [APEX_ORG, APEX_STORE_DT, STAR_OWNER]),
      ),
    ).rejects.toThrow(/permission denied/i)

    // 6. Audit events are strictly immutable (UPDATE/DELETE rejected even at superuser level)
    await db.exec(`SELECT public.append_audit_event('${APEX_ORG}'::uuid, '${APEX_STORE_DT}'::uuid, 'test', gen_random_uuid(), 'created', NULL, '{}'::jsonb, 'init', '${APEX_OWNER}'::uuid)`)
    await db.exec('SAVEPOINT audit_change')
    await expect(db.exec(`UPDATE public.audit_events SET action = 'tampered'`)).rejects.toThrow(/immutable/i)
    await db.exec('ROLLBACK TO SAVEPOINT audit_change')
    await expect(db.exec(`DELETE FROM public.audit_events`)).rejects.toThrow(/immutable/i)
    await db.exec('ROLLBACK TO SAVEPOINT audit_change; RELEASE SAVEPOINT audit_change')

    // 7. Serialized IMEI device cannot be sold twice
    const phoneId = await asUser(APEX_OWNER, async () => {
      const r = await db.query<{ id: string }>(
        `SELECT (public.create_product($1,'Pixel Phone','PXL-1','','Google','','128GB','', 'piece','',true,18,true,false,50000,40000)).id AS id`,
        [APEX_ORG],
      )
      return r.rows[0].id
    })
    await asUser(APEX_OWNER, () =>
      postStockReceipt(client, APEX_OWNER, {
        organizationId: APEX_ORG,
        storeId: APEX_STORE_DT,
        supplierName: 'OEM Dist',
        invoiceNumber: 'OEM-1',
        invoiceDate: '2026-12-01',
        intakeMethod: 'manual',
        idempotencyKey: '50000000-0000-0000-0000-000000000010',
        requestHash: 'oem-1',
        lines: [{ productId: phoneId, quantity: 1, unitCost: 40000 }],
      }),
    )
    const unitId = await db.query<{ id: string }>(
      `INSERT INTO public.inventory_units (organization_id, store_id, product_id, imei, status) VALUES ($1,$2,$3,'123456789012345','in_stock') RETURNING id`,
      [APEX_ORG, APEX_STORE_DT, phoneId],
    ).then((r) => r.rows[0].id)

    await asUser(APEX_OWNER, () =>
      postSale(client, APEX_OWNER, {
        organizationId: APEX_ORG,
        storeId: APEX_STORE_DT,
        idempotencyKey: '50000000-0000-0000-0000-000000000011',
        requestHash: 'imei-sale-1',
        lines: [{ productId: phoneId, quantity: 1, inventoryUnitId: unitId }],
        tenders: [{ method: 'card', amount: 50000 }],
      }),
    )
    // Selling same IMEI unit again is rejected!
    await expect(
      asUser(APEX_OWNER, () =>
        postSale(client, APEX_OWNER, {
          organizationId: APEX_ORG,
          storeId: APEX_STORE_DT,
          idempotencyKey: '50000000-0000-0000-0000-000000000012',
          requestHash: 'imei-sale-2',
          lines: [{ productId: phoneId, quantity: 1, inventoryUnitId: unitId }],
          tenders: [{ method: 'card', amount: 50000 }],
        }),
      ),
    ).rejects.toThrow()
  })
})
