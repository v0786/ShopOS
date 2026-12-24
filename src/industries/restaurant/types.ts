// P09 R01 — Restaurant & Cafe menus, modifiers and recipes adapter over E04/E05.
//
// Restaurant-specific domain concepts layered on the shared catalogue (E04) and
// stock ledger (E05): menu categories, variants/modifiers, approved
// recipe/unit consumption, availability, and the inventory receipt contract.
// All writes delegate to trusted RPCs; RLS enforces tenant/branch authorization.
import type { ProductResponse } from '../../modules/catalogue/types'

export type MenuUnit = 'g' | 'kg' | 'ml' | 'litre' | 'piece'

export const MENU_UNITS: { id: MenuUnit; label: string; fractional: boolean }[] = [
  { id: 'g', label: 'Gram', fractional: true },
  { id: 'kg', label: 'Kilogram', fractional: true },
  { id: 'ml', label: 'Millilitre', fractional: true },
  { id: 'litre', label: 'Litre', fractional: true },
  { id: 'piece', label: 'Piece', fractional: false },
]

export interface ModifierOption {
  id: string
  name: string
  priceDelta: number // paise, integer — no float for money
  isDefault: boolean
  available: boolean
}

export interface ModifierGroup {
  id: string
  name: string
  required: boolean
  minSelection: number
  maxSelection: number
  options: ModifierOption[]
}

export interface MenuCategory {
  id: string
  name: string
  sortOrder: number
}

export interface RecipeUnit {
  productId: string
  quantity: number
  unit: MenuUnit
  wastagePercent: number
}

export interface MenuItem extends ProductResponse {
  categoryId: string | null
  categoryName: string | null
  modifiers: ModifierGroup[]
  recipeUnits: RecipeUnit[]
  available: boolean
  prepTimeMinutes: number
}

export interface MenuItemRow {
  id: string
  name: string
  category: string | null
  price: number
  prepTimeMinutes: number
  available: boolean
  modifierCount: number
  /** Modifier groups attached to the item (raw group rows incl. options jsonb). */
  modifiers?: Array<{
    id?: string
    name?: string
    required?: boolean
    minSelection?: number
    maxSelection?: number
    options?: unknown
  }>
  /** Recipe ingredient consumption rows for the item. */
  recipeUnits?: Array<{
    productId: string
    quantity: number
    unit: string
    wastagePercent: number
  }>
}

/**
 * Request for receiveRestaurantStock. Maps to the trusted E05A
 * post_stock_receipt RPC (supplier name + invoice identity + optional
 * per-line batch/expiry tracked in the shared inventory_batches ledger).
 *
 * The RPC requires supplier_name, invoice_number, invoice_date and
 * intake_method; when the caller omits them the service derives documented
 * defaults (supplier resolved from supplierId, GRN-<key> invoice reference,
 * today's date, manual intake) so callers keep working without inventing
 * schema. Mirrors ReceiveGroceryStockRequest.
 */
export interface ReceiveRestaurantStockRequest {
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

export function formatMenuQty(quantity: number, unit: MenuUnit): string {
  const decimals = unit === 'piece' ? 0 : 3
  const formatted = quantity.toFixed(decimals).replace(/\.?0+$/, '')
  const unitLabel = MENU_UNITS.find((u) => u.id === unit)?.label || unit
  return `${formatted} ${unitLabel}`
}

export function isMenuUnit(unit: string): unit is MenuUnit {
  return MENU_UNITS.some((u) => u.id === unit)
}

export function defaultMenuItemOverrides(_base: ProductResponse): Partial<MenuItem> {
  return {
    categoryId: null,
    categoryName: null,
    modifiers: [],
    recipeUnits: [],
    available: true,
    prepTimeMinutes: 15,
  }
}

/** Validate a modifier group structure. Returns { ok } or { ok: false, error }. */
export function validateModifierGroup(
  group: ModifierGroup,
): { ok: true } | { ok: false; error: string } {
  if (!group.id || !group.id.trim()) {
    return { ok: false, error: 'Modifier group id is required' }
  }
  if (!group.name || !group.name.trim()) {
    return { ok: false, error: 'Modifier group name is required' }
  }
  if (group.minSelection < 0) {
    return { ok: false, error: 'minSelection must be >= 0' }
  }
  if (group.maxSelection < group.minSelection) {
    return { ok: false, error: 'maxSelection must be >= minSelection' }
  }
  if (group.required && group.minSelection === 0) {
    return { ok: false, error: 'Required modifier group must have minSelection >= 1' }
  }
  if (group.options.length === 0) {
    return { ok: false, error: 'Modifier group must have at least one option' }
  }
  for (const opt of group.options) {
    if (!opt.id || !opt.id.trim()) {
      return { ok: false, error: 'Modifier option id is required' }
    }
    if (!opt.name || !opt.name.trim()) {
      return { ok: false, error: 'Modifier option name is required' }
    }
    if (!Number.isFinite(opt.priceDelta) || opt.priceDelta < 0) {
      return { ok: false, error: `Option "${opt.name}" has an invalid price delta` }
    }
  }
  return { ok: true }
}
