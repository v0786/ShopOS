import { supabase } from '../../lib/supabase'
import type { InventoryUnitRecord, StockMovementRecord } from '../../types/database'

export type StoreStockBalance = {
  organization_id: string
  store_id: string
  product_id: string
  quantity_on_hand: number
  average_cost: number
  average_cost_source: 'legacy_purchase_price' | 'receipt_weighted_average' | 'manual_estimate'
  inventory_value: number
  reorder_level: number
  selling_price: number
  is_available: boolean
  updated_at: string
  product: {
    name: string
    brand: string
    model: string
    variant: string
    sku: string | null
    unit: string
    hsn?: string
    is_taxable?: boolean
    gst_rate?: number | null
    tracks_imei?: boolean
    tracks_serial?: boolean
  }
}

export type StoreMovementWithProduct = StockMovementRecord & {
  product_name: string
  product_variant: string
}

export type AdjustStoreInventoryInput = {
  organizationId: string
  storeId: string
  productId: string
  quantityDelta: number
  reason: string
  reorderLevel?: number | null
  sellingPrice?: number | null
  isAvailable?: boolean | null
}

export const inventoryService = {
  async listForStore(organizationId: string, storeId: string): Promise<StoreStockBalance[]> {
    let { data: balances, error: balanceError } = await supabase
      .from('store_inventory')
      .select('organization_id, store_id, product_id, quantity_on_hand, average_cost, average_cost_source, reorder_level, selling_price, is_available, updated_at')
      .eq('organization_id', organizationId)
      .eq('store_id', storeId)
      .order('updated_at', { ascending: false })

    if (balanceError && (
      balanceError.code === '42703' ||
      balanceError.code === 'PGRST204' ||
      /average_cost|schema cache/i.test(balanceError.message)
    )) {
      const legacy = await supabase
        .from('store_inventory')
        .select('organization_id, store_id, product_id, quantity_on_hand, reorder_level, selling_price, is_available, updated_at')
        .eq('organization_id', organizationId)
        .eq('store_id', storeId)
        .order('updated_at', { ascending: false })
      balances = (legacy.data || []).map(row => ({
        ...row,
        average_cost: 0,
        average_cost_source: 'legacy_purchase_price',
      }))
      balanceError = legacy.error
    }
    if (balanceError) throw balanceError

    const rows = (balances || []).map(row => ({
      ...row,
      inventory_value: Number(row.quantity_on_hand) * Number(row.average_cost || 0),
    }))
    if (!rows.length) return []

    const productIds = [...new Set(rows.map(row => row.product_id))]
    const { data: products, error: productError } = await supabase
      .from('products')
      .select('id, name, brand, model, variant, sku, unit, hsn, is_taxable, gst_rate, tracks_imei, tracks_serial')
      .eq('organization_id', organizationId)
      .in('id', productIds)
    if (productError) throw productError

    const productById = new Map((products || []).map(product => [product.id, product]))
    return rows.flatMap(row => {
      const product = productById.get(row.product_id)
      if (!product) return []
      return [{ ...row, product }] as StoreStockBalance[]
    })
  },

  async adjustStock(input: AdjustStoreInventoryInput): Promise<void> {
    const { error } = await supabase.rpc('adjust_store_inventory', {
      p_organization_id: input.organizationId,
      p_store_id: input.storeId,
      p_product_id: input.productId,
      p_quantity_delta: input.quantityDelta,
      p_reason: input.reason.trim(),
      p_reorder_level: input.reorderLevel ?? null,
      p_selling_price: input.sellingPrice ?? null,
      p_is_available: input.isAvailable ?? null,
    })
    if (error) throw error
  },

  async listInStockUnits(organizationId: string, storeId: string, productId?: string): Promise<InventoryUnitRecord[]> {
    let query = supabase
      .from('inventory_units')
      .select('id, organization_id, store_id, product_id, receipt_line_id, imei, serial_number, status, created_at')
      .eq('organization_id', organizationId)
      .eq('store_id', storeId)
      .eq('status', 'in_stock')
      .order('created_at', { ascending: true })
    if (productId) query = query.eq('product_id', productId)
    const { data, error } = await query
    if (error) throw error
    return (data || []) as unknown as InventoryUnitRecord[]
  },

  async listMovements(organizationId: string, storeId: string, limit = 100): Promise<StoreMovementWithProduct[]> {
    const { data, error } = await supabase
      .from('stock_movements')
      .select('id, organization_id, store_id, product_id, quantity_delta, movement_type, source_type, source_id, reason, actor_id, created_at')
      .eq('organization_id', organizationId)
      .eq('store_id', storeId)
      .order('created_at', { ascending: false })
      .limit(limit)
    if (error) throw error

    const rows = (data || []) as unknown as StockMovementRecord[]
    if (!rows.length) return []

    const productIds = [...new Set(rows.map(row => row.product_id))]
    const { data: products, error: productError } = await supabase
      .from('products')
      .select('id, name, variant')
      .eq('organization_id', organizationId)
      .in('id', productIds)
    if (productError) throw productError

    const productById = new Map((products || []).map(product => [product.id, product]))
    return rows.map(row => ({
      ...row,
      product_name: productById.get(row.product_id)?.name ?? 'Product',
      product_variant: productById.get(row.product_id)?.variant ?? '',
    }))
  },
}
