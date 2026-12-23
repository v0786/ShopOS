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

export interface GroceryBatch {
  id: string
  productId: string
  batchNumber: string
  expiryDate: string | null
  quantity: number
  costBasis: number
  sellingPrice: number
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
