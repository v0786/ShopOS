/**
 * E06B / E07B / E08A / E08B Sales, Invoices, Tenders, Returns & Refunds service.
 */

import type { TenderAllocation } from './calculation'

export interface DbClient {
  query<T = any>(sql: string, params?: any[]): Promise<{ rows: T[] }>
}

export interface PostSaleRequest {
  organizationId: string
  storeId: string
  customerId?: string | null
  idempotencyKey: string
  requestHash: string
  interState?: boolean
  draftId?: string | null
  lines: Array<{
    productId: string
    quantity: number
    discountAmount?: number
    inventoryUnitId?: string | null
  }>
  tenders: TenderAllocation[]
}

export interface PostSaleReturnRequest {
  organizationId: string
  storeId: string
  saleId: string
  reason: string
  idempotencyKey: string
  requestHash: string
  lines: Array<{
    saleLineId: string
    quantity: number
    disposition: 'restock' | 'damaged' | 'write_off'
  }>
}

export interface RecordSaleRefundRequest {
  organizationId: string
  storeId: string
  saleId: string
  paymentId: string
  amount: number
  refundMethod: 'cash' | 'upi' | 'card' | 'bank_transfer' | 'other'
  externalReference?: string
  reason: string
  idempotencyKey: string
  requestHash: string
  saleReturnId?: string | null
}

function requireActor(actorId: string | null | undefined) {
  if (!actorId) throw new Error('Not authenticated')
}

export async function postSale(
  db: DbClient,
  actorId: string | null | undefined,
  req: PostSaleRequest,
) {
  requireActor(actorId)
  const lines = req.lines.map((l) => ({
    product_id: l.productId,
    quantity: l.quantity,
    discount_amount: l.discountAmount ?? 0,
    inventory_unit_id: l.inventoryUnitId ?? null,
  }))
  const tenders = req.tenders.map((t) => ({
    method: t.method,
    amount: t.amount,
    external_reference: t.externalReference ?? null,
  }))
  const { rows } = await db.query<{ result: any }>(
    `SELECT public.post_sale(
      $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::text,
      $6::jsonb, $7::jsonb, $8::boolean, $9::uuid
    ) AS result`,
    [
      req.organizationId,
      req.storeId,
      req.customerId ?? null,
      req.idempotencyKey,
      req.requestHash,
      JSON.stringify(lines),
      JSON.stringify(tenders),
      req.interState ?? false,
      req.draftId ?? null,
    ],
  )
  return rows[0].result
}

export async function reconcileSalePayment(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  storeId: string,
  paymentId: string,
  externalReference: string,
) {
  requireActor(actorId)
  const { rows } = await db.query<{ result: any }>(
    `SELECT public.reconcile_sale_payment($1::uuid, $2::uuid, $3::uuid, $4::text) AS result`,
    [organizationId, storeId, paymentId, externalReference],
  )
  return rows[0].result
}

export async function postSaleReturn(
  db: DbClient,
  actorId: string | null | undefined,
  req: PostSaleReturnRequest,
) {
  requireActor(actorId)
  const lines = req.lines.map((l) => ({
    sale_line_id: l.saleLineId,
    quantity: l.quantity,
    disposition: l.disposition,
  }))
  const { rows } = await db.query<{ result: any }>(
    `SELECT public.post_sale_return(
      $1::uuid, $2::uuid, $3::uuid, $4::text, $5::uuid, $6::text, $7::jsonb
    ) AS result`,
    [
      req.organizationId,
      req.storeId,
      req.saleId,
      req.reason,
      req.idempotencyKey,
      req.requestHash,
      JSON.stringify(lines),
    ],
  )
  return rows[0].result
}

export async function recordSaleRefund(
  db: DbClient,
  actorId: string | null | undefined,
  req: RecordSaleRefundRequest,
) {
  requireActor(actorId)
  const { rows } = await db.query<{ result: any }>(
    `SELECT public.record_sale_refund(
      $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::numeric,
      $6::text, $7::text, $8::text, $9::uuid, $10::text, $11::uuid
    ) AS result`,
    [
      req.organizationId,
      req.storeId,
      req.saleId,
      req.paymentId,
      req.amount,
      req.refundMethod,
      req.externalReference ?? '',
      req.reason,
      req.idempotencyKey,
      req.requestHash,
      req.saleReturnId ?? null,
    ],
  )
  return rows[0].result
}

export async function getInvoiceSnapshot(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  storeId: string,
  saleId: string,
) {
  requireActor(actorId)
  const { rows } = await db.query<{ result: any }>(
    `SELECT public.get_invoice_snapshot($1::uuid, $2::uuid, $3::uuid) AS result`,
    [organizationId, storeId, saleId],
  )
  return rows[0].result
}

/** E07B: Format immutable invoice snapshot into 58mm (32-col) or 80mm (48-col) thermal receipt text. */
export function formatThermalReceipt(
  snapshot: { sale: any; lines: any[]; payments: any[] },
  shopName: string,
  width: '58mm' | '80mm' = '80mm',
): string {
  const cols = width === '58mm' ? 32 : 48
  const sep = '-'.repeat(cols)
  const padLine = (left: string, right: string) => {
    const gap = Math.max(1, cols - left.length - right.length)
    return `${left}${' '.repeat(gap)}${right}`.slice(0, cols)
  }

  const out: string[] = [
    shopName.slice(0, cols),
    snapshot.sale.tax_enabled_snapshot ? 'TAX INVOICE' : 'BILL OF SUPPLY',
    sep,
    `Inv: ${snapshot.sale.invoice_number}`,
    `Cust: ${snapshot.sale.customer_name_snapshot}`,
    sep,
  ]

  for (const l of snapshot.lines) {
    out.push(String(l.product_name_snapshot).slice(0, cols))
    out.push(padLine(`${Number(l.quantity)} x ${Number(l.unit_price).toFixed(2)}`, Number(l.total_amount).toFixed(2)))
  }

  out.push(sep)
  out.push(padLine('Taxable', Number(snapshot.sale.taxable_subtotal).toFixed(2)))
  if (Number(snapshot.sale.discount_total) > 0) {
    out.push(padLine('Discount', `-${Number(snapshot.sale.discount_total).toFixed(2)}`))
  }
  if (Number(snapshot.sale.tax_total) > 0) {
    out.push(padLine('GST', Number(snapshot.sale.tax_total).toFixed(2)))
  }
  out.push(padLine('TOTAL', `INR ${Number(snapshot.sale.total).toFixed(2)}`))
  out.push(sep)
  for (const p of snapshot.payments) {
    out.push(padLine(String(p.payment_method).toUpperCase(), Number(p.amount).toFixed(2)))
  }
  if (Number(snapshot.sale.balance_due) > 0) {
    out.push(padLine('BALANCE DUE', Number(snapshot.sale.balance_due).toFixed(2)))
  }
  out.push(sep)
  out.push('Thank you!')
  return out.join('\n')
}
