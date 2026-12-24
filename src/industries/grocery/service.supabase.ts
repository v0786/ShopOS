/**
 * P07 G01 — Grocery service over E04/E05 (Supabase production implementation).
 *
 * Uses Supabase RPCs directly for production. Test implementations use PGlite
 * via the shared DbClient interface in service.ts. Both paths delegate to the
 * same trusted E05A contracts; grocery adds no duplicate stock engine.
 */
import { supabase } from '../../lib/supabase'
import type { GroceryBatch, ReceiveGroceryStockRequest } from './types'
import {
  WALK_IN_SUPPLIER_NAME,
  groceryRequestHash,
  isUuidReference,
  normalizeReceiptLines,
  receiptInvoiceNumber,
  toDateString,
  todayIsoDate,
  type ResolvedGroceryReceipt,
} from './service'
import { stockError, StockErrorCode } from '../../modules/stock/errors'

async function requireAuth(): Promise<string> {
  const { data } = await supabase.auth.getUser()
  if (!data?.user) throw new Error('Not authenticated')
  return data.user.id
}

function newIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

/**
 * Resolve the receipt supplier name (the RPC requires p_supplier_name).
 * Same priority chain as the DbClient variant: explicit name, supplier
 * record lookup for UUID references, free-text reference as typed, then the
 * walk-in fallback.
 */
async function resolveSupplierName(
  organizationId: string,
  request: Pick<ReceiveGroceryStockRequest, 'supplierName' | 'supplierId'>,
): Promise<string> {
  const explicit = request.supplierName?.trim()
  if (explicit) return explicit
  const reference = request.supplierId?.trim()
  if (!reference) return WALK_IN_SUPPLIER_NAME
  if (isUuidReference(reference)) {
    const { data } = await supabase
      .from('suppliers')
      .select('name')
      .eq('organization_id', organizationId)
      .eq('id', reference)
      .maybeSingle()
    const name = data?.name?.trim()
    if (name) return name
  }
  return reference
}

/** Apply caller values or documented defaults to the mandatory RPC header. */
async function resolveReceipt(
  request: ReceiveGroceryStockRequest,
  idempotencyKey: string,
): Promise<Omit<ResolvedGroceryReceipt, 'idempotencyKey'>> {
  return {
    organizationId: request.organizationId,
    storeId: request.storeId,
    supplierName: await resolveSupplierName(request.organizationId, request),
    invoiceNumber: request.invoiceNumber?.trim() || receiptInvoiceNumber(idempotencyKey),
    invoiceDate: request.invoiceDate?.trim() || todayIsoDate(),
    intakeMethod: request.intakeMethod ?? 'manual',
    lines: normalizeReceiptLines(request),
  }
}

/**
 * Receive stock with optional batch/expiry tracking via the trusted E05A
 * post_stock_receipt RPC (9-argument published signature; the SQL wrapper
 * resolves unambiguously for PostgREST). Batch lines are recorded in the
 * shared inventory_batches FEFO ledger by the RPC itself.
 */
export async function receiveGroceryStock(request: ReceiveGroceryStockRequest) {
  await requireAuth()

  if (request.lines.length === 0) {
    throw stockError('At least one receipt line is required', 400, StockErrorCode.INVALID_INPUT)
  }
  for (const line of request.lines) {
    if (!(line.quantity > 0)) {
      throw stockError('Receipt line quantity must be positive', 400, StockErrorCode.INVALID_INPUT)
    }
    if (!(line.unitCost > 0)) {
      throw stockError('Receipt line unit cost must be positive', 400, StockErrorCode.INVALID_INPUT)
    }
    if (line.expiryDate && !line.batchNumber?.trim()) {
      throw stockError('An expiry date requires a batch number', 400, StockErrorCode.INVALID_INPUT)
    }
  }

  // The RPC's mandatory header fields come from the caller when supplied;
  // documented defaults fill the rest (see ReceiveGroceryStockRequest).
  const idempotencyKey = request.idempotencyKey ?? newIdempotencyKey()
  const receipt = await resolveReceipt(request, idempotencyKey)

  const { data, error } = await supabase.rpc('post_stock_receipt', {
    p_organization_id: receipt.organizationId,
    p_store_id: receipt.storeId,
    p_supplier_name: receipt.supplierName,
    p_invoice_number: receipt.invoiceNumber,
    p_invoice_date: receipt.invoiceDate,
    p_intake_method: receipt.intakeMethod,
    p_idempotency_key: idempotencyKey,
    p_request_hash: groceryRequestHash(receipt),
    p_lines: receipt.lines,
  })

  if (error) {
    throw stockError(`Stock receipt failed: ${error.message}`, 500, StockErrorCode.DATABASE)
  }

  return data
}

/** Get expiring batches for a store via the shared get_expiring_batches RPC (FEFO). */
export async function getGroceryExpiringBatches(
  organizationId: string,
  storeId: string,
  withinDays = 30,
): Promise<GroceryBatch[]> {
  await requireAuth()

  const { data, error } = await supabase.rpc('get_expiring_batches', {
    p_organization_id: organizationId,
    p_store_id: storeId,
    p_within_days: withinDays,
  })

  if (error) {
    throw stockError(`Failed to fetch expiring batches: ${error.message}`, 500, StockErrorCode.DATABASE)
  }

  const rows = (data as Array<{
    batch_id: string
    product_id: string
    product_name: string
    batch_number: string
    expiry_date: string | null
    quantity_remaining: number | string
  }>) || []

  return rows.map((row) => ({
    batchId: row.batch_id,
    productId: row.product_id,
    productName: row.product_name,
    batchNumber: row.batch_number,
    expiryDate: toDateString(row.expiry_date),
    quantityRemaining: Number(row.quantity_remaining),
  }))
}

/**
 * Create a grocery product via catalogue create_product RPC.
 *
 * KNOWN GAP (for the orchestrator): the published create_product RPC and the
 * products table have no columns for isLooseItem, tracksBatch, tracksExpiry
 * or a true wholesale price tier, so those form fields cannot be persisted
 * and are NOT forwarded here — only supported RPC parameters are passed.
 * wholesalePrice is approximated via p_purchase_price (default purchase
 * price). Do not invent schema in this service; extending the catalogue is
 * a separate, schema-owned change.
 */
export async function createGroceryProduct(
  request: {
    organizationId: string
    name: string
    sku?: string | null
    barcode?: string | null
    unit: 'kg' | 'g' | 'litre' | 'ml' | 'piece'
    hsn: string
    retailPrice: number
    wholesalePrice?: number | null
    isLooseItem: boolean
    tracksBatch: boolean
    tracksExpiry: boolean
    isTaxable: boolean
    gstRate?: number | null
  },
) {
  await requireAuth()

  const { data, error } = await supabase.rpc('create_product', {
    p_organization_id: request.organizationId,
    p_name: request.name,
    p_sku: request.sku ?? null,
    p_barcode: request.barcode ?? null,
    p_brand: '',
    p_model: '',
    p_variant: '',
    p_description: '',
    p_unit: request.unit,
    p_hsn: request.hsn,
    p_is_taxable: request.isTaxable,
    p_gst_rate: request.gstRate ?? null,
    p_tracks_imei: false,
    p_tracks_serial: false,
    p_selling_price: request.retailPrice,
    p_purchase_price: request.wholesalePrice ?? null,
  })

  if (error) {
    throw new Error(`Product creation failed: ${error.message}`)
  }

  return data
}

/** List grocery products for an organization. */
export async function listGroceryProducts(
  organizationId: string,
  isActive = true,
) {
  await requireAuth()

  const { data, error } = await supabase
    .from('products')
    .select('*')
    .eq('organization_id', organizationId)
    .eq('is_active', isActive)
    .order('name', { ascending: true })

  if (error) {
    throw new Error(`Failed to list products: ${error.message}`)
  }

  return data || []
}

/**
 * Get aggregate stock on hand for products in a store. Reads the shared E05
 * store_inventory ledger (quantity, WAC cost basis, availability); reserved
 * quantities are tracked per serialized unit in inventory_units (E05B).
 */
export async function getGroceryStock(
  organizationId: string,
  storeId: string,
) {
  await requireAuth()

  const { data, error } = await supabase
    .from('store_inventory')
    .select('product_id, quantity_on_hand, reorder_level, cost_basis, selling_price, is_available')
    .eq('organization_id', organizationId)
    .eq('store_id', storeId)

  if (error) {
    throw new Error(`Failed to get stock: ${error.message}`)
  }

  return data || []
}
