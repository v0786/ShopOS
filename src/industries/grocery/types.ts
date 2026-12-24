// P07 G01 — Grocery & Kirana catalogue adapter over E04/E05.
//
// Grocery-specific domain concepts layered on the shared catalogue and stock
// engines: fractional units (kg/g/litre/piece), batch/expiry tracking, loose
// items, and wholesale/retail pricing tiers.
import type { ProductResponse } from '../../modules/catalogue/types'

export type GroceryUnit = 'kg' | 'g' | 'litre' | 'ml' | 'piece'

export const GROCERY_UNITS: { id: GroceryUnit; label: string; fractional: boolean }[] = [
  { id: 'kg', label: 'Kilogram', fractional: true },
  { id: 'g', label: 'Gram', fractional: true },
  { id: 'litre', label: 'Litre', fractional: true },
  { id: 'ml', label: 'Millilitre', fractional: true },
  { id: 'piece', label: 'Piece', fractional: false },
]

export interface GroceryProduct extends ProductResponse {
  unit: GroceryUnit
  hsn: string
  wholesalePrice?: number
  retailPrice: number
  tracksBatch: boolean
  tracksExpiry: boolean
  isLooseItem: boolean
}

/** Expiring batch row as returned by the shared get_expiring_batches RPC. */
export interface GroceryBatch {
  batchId: string
  productId: string
  productName: string
  batchNumber: string
  expiryDate: string | null
  quantityRemaining: number
}

/**
 * Request for receiveGroceryStock. Maps to the trusted E05A
 * post_stock_receipt RPC (supplier name + invoice identity + optional
 * per-line batch/expiry tracked in inventory_batches).
 *
 * The RPC requires supplier_name, invoice_number, invoice_date and
 * intake_method; when the caller omits them the service derives
 * documented defaults (supplier resolved from supplierId, GRN-<key>
 * invoice reference, today's date, manual intake) so legacy callers keep
 * working without inventing schema.
 */
export interface ReceiveGroceryStockRequest {
  organizationId: string
  storeId: string
  /**
   * Supplier display name stored on the receipt (p_supplier_name). When
   * omitted the service resolves it from `supplierId`: a UUID is looked up
   * in the organization's suppliers, any other value is used as a free-text
   * supplier reference, and nothing supplied falls back to the walk-in label.
   */
  supplierName?: string | null
  /** Optional supplier record id, or free-text supplier reference. */
  supplierId?: string | null
  /** Invoice reference (p_invoice_number); GRN-<idempotency key> when omitted. */
  invoiceNumber?: string | null
  /** Invoice date YYYY-MM-DD (p_invoice_date); today (UTC) when omitted. */
  invoiceDate?: string | null
  /** Intake channel (p_intake_method); 'manual' when omitted. */
  intakeMethod?: 'manual' | 'tally' | 'scan'
  /** Stable per-submission key for safe retries; generated when omitted. */
  idempotencyKey?: string
  lines: {
    productId: string
    quantity: number
    unitCost: number
    batchNumber?: string | null
    expiryDate?: string | null
    productNameSnapshot?: string
    variantSnapshot?: string
  }[]
}

export interface GroceryStockReceipt {
  id: string
  supplierId: string | null
  receivedAt: string
  totalAmount: number
  status: 'received' | 'partial' | 'returned'
  lines: GroceryStockReceiptLine[]
}

export interface GroceryStockReceiptLine {
  id: string
  productId: string
  batchNumber: string
  expiryDate: string | null
  quantity: number
  unitCost: number
}

export function formatGroceryQty(quantity: number, unit: GroceryUnit): string {
  const decimals = unit === 'piece' ? 0 : 3
  const formatted = quantity.toFixed(decimals).replace(/\.?0+$/, '')
  const unitLabel = GROCERY_UNITS.find((u) => u.id === unit)?.label || unit
  return `${formatted} ${unitLabel}`
}

export function isGroceryUnit(unit: string): unit is GroceryUnit {
  return GROCERY_UNITS.some((u) => u.id === unit)
}

export function defaultGroceryProductOverrides(
  base: ProductResponse,
): Partial<GroceryProduct> {
  return {
    unit: base.unit as GroceryUnit,
    hsn: base.hsn,
    retailPrice: base.defaultSellingPrice,
    wholesalePrice: base.defaultPurchasePrice,
    tracksBatch: false,
    tracksExpiry: false,
    isLooseItem: false,
  }
}
