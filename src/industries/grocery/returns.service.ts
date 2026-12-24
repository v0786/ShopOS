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
  await requireAuth()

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
  await requireAuth()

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
  await requireAuth()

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
  await requireAuth()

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

/**
 * Purchase return request. Two accepted shapes:
 *
 * - Direct form: maps 1:1 to the published post_purchase_return RPC
 *   (migration 20261227000004_inventory_stock_and_purchasing.sql:654):
 *   post_purchase_return(p_organization_id, p_store_id, p_supplier_id,
 *   p_reason, p_idempotency_key, p_request_hash, p_lines) where p_lines is
 *   a JSON array of {product_id, quantity, unit_cost}.
 *
 * - Purchase-order form (used by the returns UI): the service resolves
 *   supplier_id and per-line product_id/unit_cost from the purchase order
 *   before calling the RPC.
 *
 * KNOWN GAP (for the orchestrator): the RPC always books a supplier return
 * (stock out + negative supplier-ledger entry). The legacy 'disposition'
 * field (restock / damaged / return_to_supplier) has no counterpart in the
 * published RPC and is ignored.
 */
export type GroceryPurchaseReturnRequest =
  | {
      organizationId: string
      storeId: string
      reason: string
      /** Supplier record credited by the return. */
      supplierId: string
      lines: Array<{ productId: string; quantity: number; unitCost: number }>
      idempotencyKey?: string
      requestHash?: string
    }
  | {
      organizationId: string
      storeId: string
      reason: string
      purchaseOrderId: string
      lines: Array<{
        purchaseOrderLineId: string
        quantity: number
        disposition?: 'restock' | 'damaged' | 'return_to_supplier'
      }>
      idempotencyKey?: string
      requestHash?: string
    }

/** Post a purchase return via post_purchase_return RPC. */
export async function postGroceryPurchaseReturn(
  request: GroceryPurchaseReturnRequest,
) {
  await requireAuth()

  const idempotencyKey = request.idempotencyKey ?? crypto.randomUUID()

  let supplierId: string
  let rpcLines: Array<{ product_id: string; quantity: number; unit_cost: number }>

  if ('supplierId' in request) {
    if (request.lines.length === 0) {
      throw new Error('At least one return line is required')
    }
    for (const line of request.lines) {
      if (!(line.quantity > 0)) {
        throw new Error('Return line quantity must be positive')
      }
    }
    supplierId = request.supplierId
    rpcLines = request.lines.map((l) => ({
      product_id: l.productId,
      quantity: l.quantity,
      unit_cost: l.unitCost,
    }))
  } else {
    // Purchase-order form: resolve supplier + product lines from the PO.
    const { data: po, error: poError } = await supabase
      .from('purchase_orders')
      .select('supplier_id')
      .eq('organization_id', request.organizationId)
      .eq('store_id', request.storeId)
      .eq('id', request.purchaseOrderId)
      .maybeSingle()
    if (poError) {
      throw new Error(`Purchase order lookup failed: ${poError.message}`)
    }
    if (!po?.supplier_id) {
      throw new Error('Purchase order not found')
    }
    supplierId = po.supplier_id

    if (request.lines.length === 0) {
      throw new Error('At least one return line is required')
    }
    const quantities = new Map(
      request.lines.map((l) => [l.purchaseOrderLineId, l.quantity]),
    )
    const { data: poLines, error: linesError } = await supabase
      .from('purchase_order_lines')
      .select('id, product_id, unit_cost')
      .eq('organization_id', request.organizationId)
      .eq('purchase_order_id', request.purchaseOrderId)
      .in('id', [...quantities.keys()])
    if (linesError) {
      throw new Error(`Purchase order lines lookup failed: ${linesError.message}`)
    }
    if (!poLines || poLines.length !== quantities.size) {
      throw new Error('One or more purchase order lines were not found')
    }
    rpcLines = poLines.map((pl) => ({
      product_id: pl.product_id,
      quantity: quantities.get(pl.id) as number,
      unit_cost: Number(pl.unit_cost),
    }))
  }

  const requestHash =
    request.requestHash ?? (await generateRequestHash(request, idempotencyKey))

  const { data, error } = await supabase.rpc('post_purchase_return', {
    p_organization_id: request.organizationId,
    p_store_id: request.storeId,
    p_supplier_id: supplierId,
    p_reason: request.reason,
    p_idempotency_key: idempotencyKey,
    p_request_hash: requestHash,
    p_lines: rpcLines,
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
  await requireAuth()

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
  await requireAuth()

  const { data, error } = await supabase.rpc('get_low_stock_alerts', {
    p_organization_id: organizationId,
    p_store_id: storeId,
  })

  if (error) {
    throw new Error(`Low stock report failed: ${error.message}`)
  }

  return data || []
}

/**
 * Get sales report for a store (reconciled).
 *
 * get_finance_reconciliation (migration
 * 20261227000006_finance_scheduling_outbox_files_integrations_reports.sql:619)
 * accepts only (p_organization_id, p_store_id DEFAULT NULL) — there is no
 * date-range parameter. fromDate/toDate are kept in the signature for UI
 * compatibility but are intentionally NOT forwarded; server-side date
 * filtering is out of scope for this service fix and would require a future
 * reporting RPC change.
 */
export async function getSalesReport(
  organizationId: string,
  storeId: string,
  /** Accepted for UI compatibility; not forwarded to the RPC (see note). */
  _fromDate?: string,
  /** Accepted for UI compatibility; not forwarded to the RPC (see note). */
  _toDate?: string,
) {
  await requireAuth()

  const { data, error } = await supabase.rpc('get_finance_reconciliation', {
    p_organization_id: organizationId,
    p_store_id: storeId,
  })

  if (error) {
    throw new Error(`Sales report failed: ${error.message}`)
  }

  return data
}

/**
 * Get collections report for a store.
 *
 * get_collections_report (migration
 * 20261227000006_finance_scheduling_outbox_files_integrations_reports.sql:715)
 * accepts only (p_organization_id, p_store_id DEFAULT NULL) — there is no
 * date-range parameter. fromDate/toDate are kept in the signature for UI
 * compatibility but are intentionally NOT forwarded; server-side date
 * filtering is out of scope for this service fix.
 */
export async function getCollectionsReport(
  organizationId: string,
  storeId: string,
  /** Accepted for UI compatibility; not forwarded to the RPC (see note). */
  _fromDate?: string,
  /** Accepted for UI compatibility; not forwarded to the RPC (see note). */
  _toDate?: string,
) {
  await requireAuth()

  const { data, error } = await supabase.rpc('get_collections_report', {
    p_organization_id: organizationId,
    p_store_id: storeId,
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
  await requireAuth()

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