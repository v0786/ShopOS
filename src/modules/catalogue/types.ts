/**
 * E04 Catalogue — typed request/response contracts.
 *
 * All product rows are tenant-scoped to `organization_id`. Writes (create/update)
 * are owner/admin only; reads are permitted for any active organization member.
 * Monetary values use numeric (no float). GST rate is required for taxable
 * products and must be within 0–100.
 */

export type ProductId = string
export type OrganizationId = string
export type UserId = string

export interface CreateProductRequest {
  organizationId: OrganizationId
  name: string
  sku?: string | null
  barcode?: string | null
  brand?: string | null
  model?: string | null
  variant?: string | null
  description?: string | null
  unit?: string | null
  hsn?: string | null
  isTaxable: boolean
  gstRate?: number | null
  tracksImei?: boolean
  tracksSerial?: boolean
  sellingPrice: number
  purchasePrice?: number | null
}

export interface UpdateProductRequest {
  productId: ProductId
  organizationId: OrganizationId
  name?: string | null
  sku?: string | null
  barcode?: string | null
  brand?: string | null
  model?: string | null
  variant?: string | null
  description?: string | null
  unit?: string | null
  hsn?: string | null
  isTaxable?: boolean | null
  gstRate?: number | null
  tracksImei?: boolean | null
  tracksSerial?: boolean | null
  sellingPrice?: number | null
  purchasePrice?: number | null
  isActive?: boolean | null
}

export interface ProductResponse {
  id: ProductId
  organizationId: OrganizationId
  sku: string | null
  barcode: string | null
  name: string
  brand: string
  model: string
  variant: string
  description: string
  unit: string
  hsn: string
  isTaxable: boolean
  gstRate: number | null
  tracksImei: boolean
  tracksSerial: boolean
  defaultSellingPrice: number
  defaultPurchasePrice: number
  isActive: boolean
  createdBy: UserId | null
  createdAt: string
  updatedAt: string
}

export interface ProductListResponse {
  products: ProductResponse[]
  count: number
}

export interface StockLedgerSummary {
  productId: ProductId
  name: string
  sku: string | null
  quantityOnHand: number
  reservedQuantity: number
  availableQuantity: number
  lastMovementAt: string | null
}

/**
 * Minimal database client used by catalogue services. Satisfied by PGlite in
 * tests and by a thin Supabase adapter in production.
 */
export interface DbClient {
  query<T = any>(sql: string, params?: any[]): Promise<{ rows: T[] }>
  exec(sql: string, params?: any[]): Promise<void>
}

export function mapProductRow(row: any): ProductResponse {
  return {
    id: row.id,
    organizationId: row.organization_id,
    sku: row.sku ?? null,
    barcode: row.barcode ?? null,
    name: row.name,
    brand: row.brand ?? '',
    model: row.model ?? '',
    variant: row.variant ?? '',
    description: row.description ?? '',
    unit: row.unit ?? 'piece',
    hsn: row.hsn ?? '',
    isTaxable: Boolean(row.is_taxable),
    gstRate: row.gst_rate === null || row.gst_rate === undefined ? null : Number(row.gst_rate),
    tracksImei: Boolean(row.tracks_imei),
    tracksSerial: Boolean(row.tracks_serial),
    defaultSellingPrice: Number(row.default_selling_price),
    defaultPurchasePrice: Number(row.default_purchase_price ?? 0),
    isActive: Boolean(row.is_active),
    createdBy: row.created_by ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}
