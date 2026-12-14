import { supabase } from '../../lib/supabase'

export type StoreStockBalance = {
  organization_id: string
  store_id: string
  product_id: string
  quantity_on_hand: number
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
  }
}

export const inventoryService = {
  async listForStore(organizationId: string, storeId: string): Promise<StoreStockBalance[]> {
    const { data: balances, error: balanceError } = await supabase
      .from('store_inventory')
      .select('organization_id, store_id, product_id, quantity_on_hand, reorder_level, selling_price, is_available, updated_at')
      .eq('organization_id', organizationId)
      .eq('store_id', storeId)
      .order('updated_at', { ascending: false })
    if (balanceError) throw balanceError

    const rows = balances || []
    if (!rows.length) return []

    const productIds = [...new Set(rows.map(row => row.product_id))]
    const { data: products, error: productError } = await supabase
      .from('products')
      .select('id, name, brand, model, variant, sku, unit')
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
}
