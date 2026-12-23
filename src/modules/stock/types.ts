/**
 * E05A / E05B Stock ledger — typed request/response contracts.
 *
 * Actor identity is ALWAYS derived server-side from auth.uid(); no client
 * postedBy parameter is accepted.
 */

export type StockReceiptId = string
export type ProductId = string
export type OrganizationId = string
export type StoreId = string

export interface StockReceiptLineInput {
  productId: ProductId
  variantSnapshot?: string
  quantity: number // supports fractional numeric(14,4)
  unitCost: number // supports numeric(14,4)
  batchNumber?: string
  expiryDate?: string // ISO date YYYY-MM-DD
}

export interface PostStockReceiptRequest {
  organizationId: OrganizationId
  storeId: StoreId
  supplierId?: string | null
  supplierName: string
  invoiceNumber: string
  invoiceDate: string // ISO date
  intakeMethod: 'manual' | 'tally' | 'scan'
  idempotencyKey: string
  requestHash: string
  lines: StockReceiptLineInput[]
  originalSourceRows?: unknown[]
}

export interface PostStockReceiptResponse {
  receiptId: StockReceiptId
  idempotencyKey: string
  totalCost?: number
  duplicate: boolean
  status: 'posted' | 'duplicate'
}

export interface AdjustStockRequest {
  organizationId: OrganizationId
  storeId: StoreId
  productId: ProductId
  quantityDelta: number
  adjustmentType: 'adjustment' | 'write_off'
  reason: string
  idempotencyKey: string
  requestHash: string
}

export interface StockTransferRequest {
  organizationId: OrganizationId
  fromStoreId: StoreId
  toStoreId: StoreId
  idempotencyKey: string
  requestHash: string
  lines: Array<{ productId: ProductId; quantity: number }>
  notes?: string
}

export interface DbClient {
  query<T = any>(sql: string, params?: any[]): Promise<{ rows: T[] }>
}
