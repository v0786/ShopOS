/**
 * P07 G01 — Grocery service over E04/E05 (Supabase production implementation).
 *
 * Uses Supabase RPCs directly for production. Test implementations use PGlite
 * via the shared DbClient interface in service.ts.
 */
import { supabase } from '../../lib/supabase'
import type { GroceryBatch } from './types'
import { stockError, StockErrorCode } from '../../modules/stock/errors'

async function requireAuth(): Promise<string> {
  const { data } = await supabase.auth.getUser()
  if (!data?.user) throw new Error('Not authenticated')
  return data.user.id
}

/** Receive stock with batch/expiry tracking via post_stock_receipt RPC. */
export async function receiveGroceryStock(
  request: {
    organizationId: string
    storeId: string
    supplierId: string | null
    lines: {
      productId: string
      batchNumber: string
      expiryDate: string | null
      quantity: number
      unitCost: number
    }[]
  },
) {
  await requireAuth()

  if (request.lines.length === 0) {
    throw stockError('At least one receipt line is required', 400, StockErrorCode.INVALID_INPUT)
  }

  const { data, error } = await supabase.rpc('post_stock_receipt', {
    p_organization_id: request.organizationId,
    p_store_id: request.storeId,
    p_supplier_id: request.supplierId,
    p_lines: request.lines.map((l) => ({
      product_id: l.productId,
      batch_number: l.batchNumber,
      expiry_date: l.expiryDate,
      quantity: l.quantity,
      unit_cost: l.unitCost,
    })),
  })

  if (error) {
    throw stockError(`Stock receipt failed: ${error.message}`, 500, StockErrorCode.DATABASE)
  }

  return data
}

/** Get expiring batches for a store (FEFO awareness). */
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

  return (data as GroceryBatch[]) || []
}

/** Create a grocery product via catalogue create_product RPC. */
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

/** Get stock on hand for products in a store. */
export async function getGroceryStock(
  organizationId: string,
  storeId: string,
) {
  await requireAuth()

  const { data, error } = await supabase
    .from('store_inventory')
    .select('product_id, quantity_on_hand, reserved_quantity')
    .eq('organization_id', organizationId)
    .eq('store_id', storeId)

  if (error) {
    throw new Error(`Failed to get stock: ${error.message}`)
  }

  return data || []
}