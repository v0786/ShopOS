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
}

export interface ReceiveRestaurantStockRequest {
  organizationId: string
  storeId: string
  supplierId: string | null
  lines: {
    productId: string
    quantity: number
    unitCost: number
    batchNumber?: string | null
    expiryDate?: string | null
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
