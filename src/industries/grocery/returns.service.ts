/**
 * P07 G03 — Grocery returns & refunds service.
 *
 * Partial weight refund, supplier receipts, expiry alerts and branch reports.
 * Uses E08/E10/E14 engines via Supabase RPCs.
 */
import { supabase } from '../../lib/supabase'
import type { TenderMethod } from '../../modules/sale/calculation'

async function requireAuth(): Promise<string> {
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error || !user) throw new Error('Not authenticated')
  return user.id
}

/** Post a sale return via post_sale_return RPC. */
export async function postGrocerySaleReturn(
  request: {
    organizationId: string
    storeId: string
    saleId: string
    reason: string
    lines: Array<{
      saleLineId: string
      quantity: number
      disposition: 'restock' | 'damaged' | 'write_off'
    }>
  },
) {
  requireAuth()

  const idempotencyKey = crypto.randomUUID()
  const requestHash = await generateRequestHash(request, idempotencyKey)

  const { data, error } = await supabase.rpc('post_sale_return', {
    p_organization_id: request.organizationId,
    p_store_id: request.storeId,
    p_sale_id: request.saleId,
    p_reason: request.reason,
    p_idempotency_key: idempotencyKey,
    p_request_hash: requestHash,
    p_lines: request.lines.map((l) => ({
      sale_line_id: l.saleLineId,
      quantity: l.quantity,
      disposition: l.disposition,
    })),
  })

  if (error) {
    throw new Error(`Sale return failed: ${error.message}`)
  }

  return data
}

/** Record a sale refund via record_sale_refund RPC. */
export async function recordGrocerySaleRefund(
  request: {
    organizationId: string
    storeId: string
    saleId: string
    paymentId: string
    amount: number
    refundMethod: TenderMethod
    externalReference?: string
    reason: string
    saleReturnId?: string | null
  },
) {
  requireAuth()

  const idempotencyKey = crypto.randomUUID()
  const requestHash = await generateRequestHash(request, idempotencyKey)

  const { data, error } = await supabase.rpc('record_sale_refund', {
    p_organization_id: request.organizationId,
    p_store_id: request.storeId,
    p_sale_id: request.saleId,
    p_payment_id: request.paymentId,
    p_amount: request.amount,
    p_refund_method: request.refundMethod,
    p_external_reference: request.externalReference ?? '',
    p_reason: request.reason,
    p_idempotency_key: idempotencyKey,
    p_request_hash: requestHash,
    p_sale_return_id: request.saleReturnId ?? null,
  })

  if (error) {
    throw new Error(`Sale refund failed: ${error.message}`)
  }

  return data
}

/** Get sale details for return processing. */
export async function getSaleForReturn(
  organizationId: string,
  storeId: string,
  saleId: string,
) {
  requireAuth()

  const { data: sale, error: saleError } = await supabase
    .from('sales')
    .select('*, sale_lines(*), sale_payments(*)')
    .eq('organization_id', organizationId)
    .eq('store_id', storeId)
    .eq('id', saleId)
    .single()

  if (saleError) {
    throw new Error(`Failed to fetch sale: ${saleError.message}`)
  }

  return sale
}

/** Get purchase order for supplier return. */
export async function getPurchaseOrderForReturn(
  organizationId: string,
  storeId: string,
  purchaseOrderId: string,
) {
  requireAuth()

  const { data, error } = await supabase
    .from('purchase_orders')
    .select('*, purchase_order_lines(*)')
    .eq('organization_id', organizationId)
    .eq('store_id', storeId)
    .eq('id', purchaseOrderId)
    .single()

  if (error) {
    throw new Error(`Failed to fetch purchase order: ${error.message}`)
  }

  return data
}

/** Post a purchase return via post_purchase_return RPC. */
export async function postGroceryPurchaseReturn(
  request: {
    organizationId: string
    storeId: string
    purchaseOrderId: string
    reason: string
    lines: Array<{
      purchaseOrderLineId: string
      quantity: number
      disposition: 'restock' | 'damaged' | 'return_to_supplier'
    }>
  },
) {
  requireAuth()

  const idempotencyKey = crypto.randomUUID()
  const requestHash = await generateRequestHash(request, idempotencyKey)

  const { data, error } = await supabase.rpc('post_purchase_return', {
    p_organization_id: request.organizationId,
    p_store_id: request.storeId,
    p_purchase_order_id: request.purchaseOrderId,
    p_reason: request.reason,
    p_idempotency_key: idempotencyKey,
    p_request_hash: requestHash,
    p_lines: request.lines.map((l) => ({
      purchase_order_line_id: l.purchaseOrderLineId,
      quantity: l.quantity,
      disposition: l.disposition,
    })),
  })

  if (error) {
    throw new Error(`Purchase return failed: ${error.message}`)
  }

  return data
}

/** Get expiring batches report for a store. */
export async function getExpiringBatchesReport(
  organizationId: string,
  storeId: string,
  withinDays = 30,
) {
  requireAuth()

  const { data, error } = await supabase.rpc('get_expiring_batches', {
    p_organization_id: organizationId,
    p_store_id: storeId,
    p_within_days: withinDays,
  })

  if (error) {
    throw new Error(`Expiring batches report failed: ${error.message}`)
  }

  return data || []
}

/** Get low stock alerts report for a store. */
export async function getLowStockReport(
  organizationId: string,
  storeId: string,
) {
  requireAuth()

  const { data, error } = await supabase.rpc('get_low_stock_alerts', {
    p_organization_id: organizationId,
    p_store_id: storeId,
  })

  if (error) {
    throw new Error(`Low stock report failed: ${error.message}`)
  }

  return data || []
}

/** Get sales report for a store (reconciled). */
export async function getSalesReport(
  organizationId: string,
  storeId: string,
  fromDate: string,
  toDate: string,
) {
  requireAuth()

  const { data, error } = await supabase.rpc('get_finance_reconciliation', {
    p_organization_id: organizationId,
    p_store_id: storeId,
    p_from_date: fromDate,
    p_to_date: toDate,
  })

  if (error) {
    throw new Error(`Sales report failed: ${error.message}`)
  }

  return data
}

/** Get collections report for a store. */
export async function getCollectionsReport(
  organizationId: string,
  storeId: string,
  fromDate: string,
  toDate: string,
) {
  requireAuth()

  const { data, error } = await supabase.rpc('get_collections_report', {
    p_organization_id: organizationId,
    p_store_id: storeId,
    p_from_date: fromDate,
    p_to_date: toDate,
  })

  if (error) {
    throw new Error(`Collections report failed: ${error.message}`)
  }

  return data
}

/** Get supplier ledger for a store. */
export async function getSupplierLedger(
  organizationId: string,
  storeId: string,
  supplierId?: string,
) {
  requireAuth()

  let query = supabase
    .from('supplier_ledger_entries')
    .select('*, suppliers(name)')
    .eq('organization_id', organizationId)
    .eq('store_id', storeId)
    .order('created_at', { ascending: false })

  if (supplierId) {
    query = query.eq('supplier_id', supplierId)
  }

  const { data, error } = await query.limit(100)

  if (error) {
    throw new Error(`Supplier ledger failed: ${error.message}`)
  }

  return data || []
}

/** Generate request hash for idempotency. */
async function generateRequestHash(request: any, idempotencyKey: string): Promise<string> {
  const encoder = new TextEncoder()
  const payload = JSON.stringify({ ...request, idempotencyKey })
  const hashBuffer = await crypto.subtle.digest('SHA-256', encoder.encode(payload))
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('')
}