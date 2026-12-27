/**
 * P09 R01 — Restaurant service over E04/E05 (Supabase production adapter).
 *
 * Uses Supabase query-builder reads for the menu catalogue (RLS-protected
 * products/menu_categories/modifier_groups/recipe_units) and the trusted
 * E05A post_stock_receipt RPC for ingredient receipts. No raw SQL, no
 * execute_sql, and no duplicate stock engine — the shared E05 contract is
 * the sole source of truth for inventory.
 */
import { supabase } from '../../lib/supabase'
import type { MenuItemRow, ReceiveRestaurantStockRequest } from './types'
import { stockError, StockErrorCode } from '../../modules/stock/errors'
import { stableRequestHash } from '../../shared/hash'

/** Fallback supplier label when the caller supplies no supplier at all. */
const WALK_IN_SUPPLIER_NAME = 'Walk-in Supplier'

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Receipt header + lines after service-side defaults are applied. */
interface ResolvedRestaurantReceipt {
  organizationId: string
  storeId: string
  supplierName: string
  invoiceNumber: string
  invoiceDate: string
  intakeMethod: 'manual' | 'tally' | 'scan'
  lines: Array<{
    product_id: string
    quantity: number
    unit_cost: number
    batch_number?: string
    expiry_date?: string
    product_name_snapshot: string
    variant_snapshot: string
  }>
}

function requireActor(actorId: string | null | undefined): string {
  if (typeof actorId !== 'string' || !actorId.trim()) {
    throw new Error('Not authenticated')
  }
  return actorId.trim()
}

function requireUuid(value: string | null | undefined, label: string): string {
  if (typeof value !== 'string' || !UUID_PATTERN.test(value.trim())) {
    throw new Error(`${label} is required`)
  }
  return value.trim()
}

function optionalCategoryId(categoryId: string | null | undefined): string | null {
  if (categoryId == null || categoryId === '') return null
  if (typeof categoryId !== 'string' || !UUID_PATTERN.test(categoryId.trim())) {
    throw new Error('categoryId is invalid')
  }
  return categoryId.trim()
}

function newIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  // Fallback for environments without crypto.randomUUID (non-secure contexts).
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

/** Today's date (UTC) as YYYY-MM-DD; used when the caller omits invoice_date. */
function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10)
}

/**
 * Invoice reference derived from the idempotency key so that a retry with
 * the same key produces the same payload (deterministic replay dedupe).
 */
function receiptInvoiceNumber(idempotencyKey: string): string {
  return `GRN-${idempotencyKey}`
}

function isUuidReference(value: string): boolean {
  return UUID_PATTERN.test(value)
}

async function requireAuthenticatedActor(expectedActorId: string | null | undefined): Promise<string> {
  const actorId = requireActor(expectedActorId)
  const { data, error } = await supabase.auth.getUser()
  if (error) {
    throw new Error(`Unable to verify authenticated actor: ${error.message}`)
  }
  const sessionUserId = data?.user?.id
  if (!sessionUserId) {
    throw new Error('Not authenticated')
  }
  if (sessionUserId !== actorId) {
    throw new Error('Authenticated actor does not match request actor')
  }
  return actorId
}

interface ProductRow {
  id: string
  name: string
  default_selling_price: number | string | null
  prep_time_minutes: number | string | null
  available: boolean | null
  menu_category_id: string | null
}

interface MenuCategoryRow {
  id: string
  name: string
  sort_order: number | string | null
}

interface ModifierGroupRow {
  id: string
  menu_item_id: string
  name: string
  required: boolean
  min_selection: number
  max_selection: number
  options: unknown
}

interface RecipeUnitRow {
  menu_item_id: string
  product_id: string
  quantity: number | string
  unit: string
  wastage_percent: number | string | null
}

function normalizeModifierOptions(options: unknown): unknown {
  return Array.isArray(options) ? options : []
}

function mapMenuItemRow(
  row: ProductRow,
  category: MenuCategoryRow | null,
  modifiers: ModifierGroupRow[],
  recipeUnits: RecipeUnitRow[],
): MenuItemRow {
  return {
    id: row.id,
    name: row.name,
    category: category?.name ?? null,
    price: Number(row.default_selling_price ?? 0),
    prepTimeMinutes: Number(row.prep_time_minutes ?? 0),
    available: Boolean(row.available),
    modifierCount: modifiers.length,
    modifiers: modifiers.map((mod) => ({
      id: mod.id,
      name: mod.name,
      required: Boolean(mod.required),
      minSelection: Number(mod.min_selection ?? 0),
      maxSelection: Number(mod.max_selection ?? 0),
      options: normalizeModifierOptions(mod.options),
    })),
    recipeUnits: recipeUnits.map((ru) => ({
      productId: String(ru.product_id),
      quantity: Number(ru.quantity),
      unit: String(ru.unit ?? 'piece'),
      wastagePercent: Number(ru.wastage_percent ?? 0),
    })),
  }
}

async function resolveSupplierName(
  organizationId: string,
  request: Pick<ReceiveRestaurantStockRequest, 'supplierName' | 'supplierId'>,
): Promise<string> {
  const explicit = request.supplierName?.trim()
  if (explicit) return explicit
  const reference = request.supplierId?.trim()
  if (!reference) return WALK_IN_SUPPLIER_NAME
  if (isUuidReference(reference)) {
    const { data, error } = await supabase
      .from('suppliers')
      .select('name')
      .eq('organization_id', organizationId)
      .eq('id', reference)
      .maybeSingle()
    if (error) {
      throw stockError(`Failed to resolve supplier: ${error.message}`, 500, StockErrorCode.DATABASE)
    }
    const name = data?.name?.trim()
    if (name) return name
  }
  return reference
}

/** List available menu items for a store, optionally filtered by category. */
export async function getMenuItemsSupabase(
  actorId: string | null | undefined,
  organizationId: string,
  storeId: string,
  categoryId?: string | null,
): Promise<MenuItemRow[]> {
  // Verify the authenticated session actor matches the caller before reading;
  // RLS remains the server-side source of truth for tenant/branch authorization.
  await requireAuthenticatedActor(actorId)
  const orgId = requireUuid(organizationId, 'organizationId')
  const branchId = requireUuid(storeId, 'storeId')
  const scopedCategoryId = optionalCategoryId(categoryId)

  // RLS enforces tenant/branch access; we also scope explicitly so a compromised
  // client cannot request another org/store's rows.
  let productQuery = supabase
    .from('products')
    .select('id, name, default_selling_price, prep_time_minutes, available, menu_category_id')
    .eq('organization_id', orgId)
    .eq('store_id', branchId)
    .eq('is_active', true)
    .eq('available', true)
    .order('name', { ascending: true })

  if (scopedCategoryId) {
    productQuery = productQuery.eq('menu_category_id', scopedCategoryId)
  }

  const { data: productData, error: productError } = await productQuery
  if (productError) {
    throw new Error(`Failed to load menu: ${productError.message}`)
  }

  const products = (productData ?? []) as ProductRow[]
  if (products.length === 0) return []

  const productIds = products.map((p) => p.id)
  const categoryIds = Array.from(
    new Set(products.map((p) => p.menu_category_id).filter((id): id is string => typeof id === 'string' && id.length > 0)),
  )

  const [categoriesResult, modifiersResult, recipeUnitsResult] = await Promise.all([
    categoryIds.length > 0
      ? supabase
          .from('menu_categories')
          .select('id, name, sort_order')
          .eq('organization_id', orgId)
          .eq('store_id', branchId)
          .in('id', categoryIds)
      : Promise.resolve({ data: [] as MenuCategoryRow[], error: null }),
    supabase
      .from('modifier_groups')
      .select('id, menu_item_id, name, required, min_selection, max_selection, options')
      .eq('organization_id', orgId)
      .in('menu_item_id', productIds),
    supabase
      .from('recipe_units')
      .select('menu_item_id, product_id, quantity, unit, wastage_percent')
      .eq('organization_id', orgId)
      .in('menu_item_id', productIds),
  ])

  if (categoriesResult.error) {
    throw new Error(`Failed to load menu categories: ${categoriesResult.error.message}`)
  }
  if (modifiersResult.error) {
    throw new Error(`Failed to load menu modifiers: ${modifiersResult.error.message}`)
  }
  if (recipeUnitsResult.error) {
    throw new Error(`Failed to load recipe units: ${recipeUnitsResult.error.message}`)
  }

  const categories = new Map(((categoriesResult.data ?? []) as MenuCategoryRow[]).map((c) => [c.id, c]))
  const modifiersByItem = new Map<string, ModifierGroupRow[]>()
  for (const mod of (modifiersResult.data ?? []) as ModifierGroupRow[]) {
    const list = modifiersByItem.get(mod.menu_item_id) ?? []
    list.push(mod)
    modifiersByItem.set(mod.menu_item_id, list)
  }
  const recipeUnitsByItem = new Map<string, RecipeUnitRow[]>()
  for (const ru of (recipeUnitsResult.data ?? []) as RecipeUnitRow[]) {
    const list = recipeUnitsByItem.get(ru.menu_item_id) ?? []
    list.push(ru)
    recipeUnitsByItem.set(ru.menu_item_id, list)
  }

  const mapped = products.map((row) =>
    mapMenuItemRow(
      row,
      row.menu_category_id ? (categories.get(row.menu_category_id) ?? null) : null,
      modifiersByItem.get(row.id) ?? [],
      recipeUnitsByItem.get(row.id) ?? [],
    ),
  )

  // Preserve service.ts semantics: category sort order (nulls last), then name.
  return mapped.sort((a, b) => {
    const aCat = a.category ? categories.get(products.find((p) => p.id === a.id)?.menu_category_id ?? '') : null
    const bCat = b.category ? categories.get(products.find((p) => p.id === b.id)?.menu_category_id ?? '') : null
    const aSort = aCat?.sort_order == null ? Number.POSITIVE_INFINITY : Number(aCat.sort_order)
    const bSort = bCat?.sort_order == null ? Number.POSITIVE_INFINITY : Number(bCat.sort_order)
    if (aSort !== bSort) return aSort - bSort
    return a.name.localeCompare(b.name)
  })

}

/**
 * Receive ingredient stock via the trusted E05A post_stock_receipt RPC.
 * Atomic receipt → aggregate inventory (WAC) → movements → audit with
 * (organization, store, idempotency_key) replay safety; lines carrying a
 * batch_number are recorded in the shared inventory_batches FEFO ledger.
 */
export async function receiveRestaurantStockSupabase(
  actorId: string | null | undefined,
  request: ReceiveRestaurantStockRequest,
) {
  await requireAuthenticatedActor(actorId)
  const organizationId = requireUuid(request.organizationId, 'organizationId')
  const storeId = requireUuid(request.storeId, 'storeId')

  if (!Array.isArray(request.lines) || request.lines.length === 0) {
    throw stockError('At least one receipt line is required', 400, StockErrorCode.INVALID_INPUT)
  }
  for (const line of request.lines) {
    if (!(Number(line.quantity) > 0)) {
      throw stockError('Receipt line quantity must be positive', 400, StockErrorCode.INVALID_INPUT)
    }
    if (!(Number(line.unitCost) > 0)) {
      throw stockError('Receipt line unit cost must be positive', 400, StockErrorCode.INVALID_INPUT)
    }
    if (line.expiryDate && !line.batchNumber?.trim()) {
      throw stockError('An expiry date requires a batch number', 400, StockErrorCode.INVALID_INPUT)
    }
    requireUuid(line.productId, 'productId')
  }

  const idempotencyKey = request.idempotencyKey ?? newIdempotencyKey()
  const receipt: ResolvedRestaurantReceipt = {
    organizationId,
    storeId,
    supplierName: await resolveSupplierName(organizationId, request),
    invoiceNumber: request.invoiceNumber?.trim() || receiptInvoiceNumber(idempotencyKey),
    invoiceDate: request.invoiceDate?.trim() || todayIsoDate(),
    intakeMethod: request.intakeMethod ?? 'manual',
    lines: request.lines.map((l) => ({
      product_id: requireUuid(l.productId, 'productId'),
      quantity: Number(l.quantity),
      unit_cost: Number(l.unitCost),
      ...(l.batchNumber?.trim() ? { batch_number: l.batchNumber.trim() } : {}),
      ...(l.expiryDate ? { expiry_date: l.expiryDate } : {}),
      product_name_snapshot: l.productNameSnapshot ?? '',
      variant_snapshot: l.variantSnapshot ?? '',
    })),
  }

  const { data, error } = await supabase.rpc('post_stock_receipt', {
    p_organization_id: receipt.organizationId,
    p_store_id: receipt.storeId,
    p_supplier_name: receipt.supplierName,
    p_invoice_number: receipt.invoiceNumber,
    p_invoice_date: receipt.invoiceDate,
    p_intake_method: receipt.intakeMethod,
    p_idempotency_key: idempotencyKey,
    // Deterministic hash of the effective payload: replays with the same
    // idempotency key dedupe; a reused key with a different payload is
    // rejected server-side (23505).
    p_request_hash: stableRequestHash({
      organizationId: receipt.organizationId,
      storeId: receipt.storeId,
      supplierName: receipt.supplierName,
      invoiceNumber: receipt.invoiceNumber,
      invoiceDate: receipt.invoiceDate,
      intakeMethod: receipt.intakeMethod,
      lines: receipt.lines,
    }),
    p_lines: receipt.lines,
  })

  if (error) {
    throw stockError(`Stock receipt failed: ${error.message}`, 500, StockErrorCode.DATABASE)
  }

  return data
}
