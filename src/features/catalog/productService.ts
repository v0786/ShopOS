import { supabase } from '../../lib/supabase'

export type ProductRecord = {
  id: string
  organization_id: string
  sku: string | null
  barcode: string | null
  name: string
  brand: string
  model: string
  variant: string
  unit: string
  unit_code?: string
  quantity_decimal_places?: number
  hsn: string
  is_taxable: boolean
  gst_rate: number | null
  tracks_imei: boolean
  tracks_serial: boolean
  default_selling_price: number
  is_active: boolean
  created_at: string
  updated_at: string
}

export type CreateProductInput = {
  organizationId: string
  name: string
  sku: string
  barcode: string
  brand: string
  model: string
  variant: string
  unit: string
  hsn: string
  isTaxable: boolean
  gstRate: number | null
  tracksImei: boolean
  tracksSerial: boolean
  sellingPrice: number
}

const productColumns = 'id, organization_id, sku, barcode, name, brand, model, variant, unit, unit_code, quantity_decimal_places, hsn, gst_rate, tracks_imei, tracks_serial, default_selling_price, is_active, created_at, updated_at'

export const productService = {
  async listForOrganization(organizationId: string): Promise<ProductRecord[]> {
    const { data, error } = await supabase
      .from('products')
      .select(productColumns)
      .eq('organization_id', organizationId)
      .eq('is_active', true)
      .order('name')
    if (error) throw error
    return (data || []) as unknown as ProductRecord[]
  },

  async create(input: CreateProductInput): Promise<ProductRecord> {
    const { data, error } = await supabase.rpc('create_product', {
      p_organization_id: input.organizationId,
      p_name: input.name.trim(),
      p_sku: input.sku.trim() || null,
      p_barcode: input.barcode.trim() || null,
      p_brand: input.brand.trim(),
      p_model: input.model.trim(),
      p_variant: input.variant.trim(),
      p_description: '',
      p_unit: input.unit.trim() || 'piece',
      p_hsn: input.hsn.trim(),
      p_is_taxable: input.isTaxable,
      p_gst_rate: input.gstRate,
      p_tracks_imei: input.tracksImei,
      p_tracks_serial: input.tracksSerial,
      p_selling_price: input.sellingPrice,
      p_purchase_price: 0,
    })
    if (error) throw error
    return data as unknown as ProductRecord
  },

  async update(productId: string, input: CreateProductInput): Promise<ProductRecord> {
    const { data, error } = await supabase
      .from('products')
      .update({
        name: input.name.trim(),
        sku: input.sku.trim() || null,
        barcode: input.barcode.trim() || null,
        brand: input.brand.trim(),
        model: input.model.trim(),
        variant: input.variant.trim(),
        unit: input.unit.trim() || 'piece',
        hsn: input.hsn.trim(),
        is_taxable: input.isTaxable,
        gst_rate: input.gstRate,
        tracks_imei: input.tracksImei,
        tracks_serial: input.tracksSerial,
        default_selling_price: input.sellingPrice,
      })
      .eq('organization_id', input.organizationId)
      .eq('id', productId)
      .select(productColumns)
      .single()
    if (error) throw error
    return data as unknown as ProductRecord
  },

  async archive(organizationId: string, productId: string): Promise<void> {
    const { data, error } = await supabase
      .from('products')
      .update({ is_active: false })
      .eq('organization_id', organizationId)
      .eq('id', productId)
      .select('id')
      .single()
    if (error) throw error
    if (!data) throw new Error('The product could not be found in this workspace.')
  },
}
