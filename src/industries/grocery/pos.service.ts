/**
 * P07 G02 — Grocery POS (billing & counter UX) service.
 *
 * Fast barcode/weight cart, mixed/partial payment, receipt, atomic stock and tax.
 * Uses E06/E07/E08 engines via Supabase RPCs.
 */
import { supabase } from '../../lib/supabase'
import type { TenderAllocation } from '../../modules/sale/calculation'
export type TenderMethod = 'cash' | 'upi' | 'card' | 'bank_transfer' | 'finance' | 'credit' | 'other'

async function requireAuth(): Promise<string> {
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error || !user) throw new Error('Not authenticated')
  return user.id
}

/** Look up product by barcode or SKU. */
export async function lookupProductByBarcode(
  organizationId: string,
  barcode: string,
) {
  await requireAuth()

  const { data, error } = await supabase
    .from('products')
    .select('*')
    .eq('organization_id', organizationId)
    .eq('barcode', barcode)
    .eq('is_active', true)
    .single()

  if (error && error.code !== 'PGRST116') { // PGRST116 = no rows returned
    throw new Error(`Product lookup failed: ${error.message}`)
  }

  return data
}

/** Look up product by SKU. */
export async function lookupProductBySku(
  organizationId: string,
  sku: string,
) {
  await requireAuth()

  const { data, error } = await supabase
    .from('products')
    .select('*')
    .eq('organization_id', organizationId)
    .eq('sku', sku)
    .eq('is_active', true)
    .single()

  if (error && error.code !== 'PGRST116') {
    throw new Error(`Product lookup failed: ${error.message}`)
  }

  return data
}

/** Search products by name (for loose items without barcode). */
export async function searchProducts(
  organizationId: string,
  query: string,
  limit = 10,
) {
  await requireAuth()

  const { data, error } = await supabase
    .from('products')
    .select('*')
    .eq('organization_id', organizationId)
    .eq('is_active', true)
    .ilike('name', `%${query}%`)
    .limit(limit)

  if (error) {
    throw new Error(`Product search failed: ${error.message}`)
  }

  return data || []
}

/** Get stock availability for a product in a store. */
export async function getProductStock(
  organizationId: string,
  storeId: string,
  productId: string,
) {
  await requireAuth()

  const { data, error } = await supabase
    .from('store_inventory')
    .select('quantity_on_hand')
    .eq('organization_id', organizationId)
    .eq('store_id', storeId)
    .eq('product_id', productId)
    .single()

  if (error && error.code !== 'PGRST116') {
    throw new Error(`Stock lookup failed: ${error.message}`)
  }

  const onHand = data?.quantity_on_hand ? Number(data.quantity_on_hand) : 0

  // Reservations live on inventory_units (status/reserved), not store_inventory.
  // available = onHand quantity minus any units reserved for a pending sale.
  const { data: units } = await supabase
    .from('inventory_units')
    .select('reserved')
    .eq('organization_id', organizationId)
    .eq('store_id', storeId)
    .eq('product_id', productId)
    .eq('status', 'in_stock')

  const reserved = units?.filter((u: any) => u.reserved).length ?? 0

  return {
    onHand,
    reserved,
    available: Math.max(0, onHand - reserved),
  }
}

/** Post a sale via the post_sale RPC. */
export async function postGrocerySale(
  request: {
    organizationId: string
    storeId: string
    customerId?: string | null
    lines: Array<{
      productId: string
      quantity: number
      unitPrice: number
      discountAmount?: number
      taxRate: number
      isTaxable: boolean
      inventoryUnitId?: string | null
    }>
    tenders: TenderAllocation[]
    interState?: boolean
  },
) {
  await requireAuth()

  // Generate idempotency key and request hash
  const idempotencyKey = crypto.randomUUID()
  const requestHash = await generateRequestHash(request, idempotencyKey)

  const lines = request.lines.map((l) => ({
    product_id: l.productId,
    quantity: l.quantity,
    discount_amount: l.discountAmount ?? 0,
    inventory_unit_id: l.inventoryUnitId ?? null,
  }))

  const tenders = request.tenders.map((t) => ({
    method: t.method,
    amount: t.amount,
    external_reference: t.externalReference ?? null,
  }))

  const { data, error } = await supabase.rpc('post_sale', {
    p_organization_id: request.organizationId,
    p_store_id: request.storeId,
    p_customer_id: request.customerId ?? null,
    p_idempotency_key: idempotencyKey,
    p_request_hash: requestHash,
    p_lines: lines,
    p_tenders: tenders,
    p_inter_state: request.interState ?? false,
    p_draft_id: null,
  })

  if (error) {
    throw new Error(`Sale posting failed: ${error.message}`)
  }

  return data
}

/** Get invoice snapshot for receipt printing. */
export async function getGroceryInvoiceSnapshot(
  organizationId: string,
  storeId: string,
  saleId: string,
) {
  await requireAuth()

  const { data, error } = await supabase.rpc('get_invoice_snapshot', {
    p_organization_id: organizationId,
    p_store_id: storeId,
    p_sale_id: saleId,
  })

  if (error) {
    throw new Error(`Invoice snapshot failed: ${error.message}`)
  }

  return data
}

/** Generate request hash for idempotency. */
async function generateRequestHash(
  request: {
    organizationId: string
    storeId: string
    customerId?: string | null
    lines: Array<{
      productId: string
      quantity: number
      unitPrice: number
      discountAmount?: number
      taxRate: number
      isTaxable: boolean
      inventoryUnitId?: string | null
    }>
    tenders: TenderAllocation[]
    interState?: boolean
  },
  idempotencyKey: string,
): Promise<string> {
  const encoder = new TextEncoder()
  const payload = JSON.stringify({
    ...request,
    idempotencyKey,
  })
  const hashBuffer = await crypto.subtle.digest('SHA-256', encoder.encode(payload))
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** Calculate line totals for display (client-side preview). */
export function calculateLineTotals(
  lines: Array<{
    quantity: number
    unitPrice: number
    discountAmount?: number
    taxRate: number
    isTaxable: boolean
  }>,
) {
  let subtotal = 0
  let totalTax = 0
  let totalDiscount = 0

  for (const line of lines) {
    const lineSubtotal = line.quantity * line.unitPrice
    const discount = line.discountAmount ?? 0
    const taxableAmount = lineSubtotal - discount
    const tax = line.isTaxable ? Math.round(taxableAmount * line.taxRate / 100) : 0

    subtotal += lineSubtotal
    totalDiscount += discount
    totalTax += tax
  }

  return {
    subtotal,
    totalDiscount,
    totalTax,
    grandTotal: subtotal - totalDiscount + totalTax,
  }
}

/** Quick tender amounts for POS shortcuts. */
export const QUICK_TENDER_AMOUNTS = [10, 20, 50, 100, 200, 500, 1000, 2000]

/** Tender method labels for display. */
export const TENDER_METHOD_LABELS: Record<TenderMethod, string> = {
  cash: 'Cash',
  upi: 'UPI',
  card: 'Card',
  bank_transfer: 'Bank Transfer',
  finance: 'Finance',
  credit: 'Credit',
  other: 'Other',
}