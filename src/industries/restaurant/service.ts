// P09 R01 — Restaurant service over E04/E05.
//
// Menu catalogue read over the shared catalogue (E04), and stock receipt via
// the trusted post_stock_receipt RPC (E05A). All writes delegate to trusted
// RPCs; RLS enforces tenant/branch authorization. Never trust client claims.
import type { DbClient } from '../../modules/catalogue/types'
import type {
  MenuItem,
  MenuItemRow,
  ModifierGroup,
  MenuCategory,
  RecipeUnit,
  ReceiveRestaurantStockRequest,
} from './types'
import { stockError, StockErrorCode } from '../../modules/stock/errors'
import { stableRequestHash } from '../../shared/hash'

function requireActor(actorId: string | null | undefined): string {
  if (!actorId) throw new Error('Not authenticated')
  return actorId
}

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

/**
 * Resolve the receipt supplier name (the RPC requires p_supplier_name).
 * Priority: explicit supplierName, then supplierId — a UUID reference is
 * looked up in the organization's suppliers, any other value is treated as
 * a free-text supplier reference — and finally the walk-in fallback.
 */
async function resolveSupplierName(
  db: DbClient,
  organizationId: string,
  request: Pick<ReceiveRestaurantStockRequest, 'supplierName' | 'supplierId'>,
): Promise<string> {
  const explicit = request.supplierName?.trim()
  if (explicit) return explicit
  const reference = request.supplierId?.trim()
  if (!reference) return WALK_IN_SUPPLIER_NAME
  if (UUID_PATTERN.test(reference)) {
    const { rows } = await db.query<{ name: string }>(
      `SELECT name FROM public.suppliers
       WHERE organization_id = $1::uuid AND id = $2::uuid`,
      [organizationId, reference],
    )
    const name = rows[0]?.name?.trim()
    if (name) return name
  }
  return reference
}

/** List available menu items for a store, optionally filtered by category. */
export async function getMenuItems(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  storeId: string,
  categoryId?: string | null,
) {
  requireActor(actorId)

  let sql = `
    SELECT p.id, p.organization_id AS "organizationId", p.sku, p.barcode, p.name,
           p.brand, p.model, p.variant, p.description, p.unit, p.hsn,
           p.is_taxable AS "isTaxable", p.gst_rate AS "gstRate",
           p.tracks_imei AS "tracksImei", p.tracks_serial AS "tracksSerial",
           p.default_selling_price AS "defaultSellingPrice",
           p.default_purchase_price AS "defaultPurchasePrice",
           p.is_active AS "isActive", p.created_by AS "createdBy",
           p.created_at AS "createdAt", p.updated_at AS "updatedAt",
           mc.id AS "categoryId", mc.name AS "categoryName",
           coalesce(jsonb_agg(DISTINCT jsonb_build_object(
             'id', mod.id, 'name', mod.name, 'required', mod.required,
             'minSelection', mod.min_selection, 'maxSelection', mod.max_selection,
             'options', mod.options
           )) FILTER (WHERE mod.id IS NOT NULL), '[]') AS "modifiers",
           coalesce(jsonb_agg(DISTINCT jsonb_build_object(
             'productId', ru.product_id, 'quantity', ru.quantity,
             'unit', ru.unit, 'wastagePercent', ru.wastage_percent
           )) FILTER (WHERE ru.product_id IS NOT NULL), '[]') AS "recipeUnits",
           p.available, p.prep_time_minutes AS "prepTimeMinutes"
    FROM public.products p
    LEFT JOIN public.menu_categories mc ON mc.id = p.menu_category_id AND mc.organization_id = $1::uuid
    LEFT JOIN public.modifier_groups mod ON mod.menu_item_id = p.id AND mod.organization_id = $1::uuid
    LEFT JOIN public.recipe_units ru ON ru.menu_item_id = p.id AND ru.organization_id = $1::uuid
    WHERE p.organization_id = $1::uuid
      AND p.store_id = $2::uuid
      AND p.is_active = true
      AND p.available = true
  `

  const params: any[] = [organizationId, storeId]

  if (categoryId) {
    sql += ` AND p.menu_category_id = $3::uuid`
    params.push(categoryId)
  }

  sql += `
    GROUP BY p.id, mc.id, mc.name
    ORDER BY mc.sort_order NULLS LAST, p.name ASC
  `

  const { rows } = await db.query<MenuItemRow[]>(sql, params)
  return rows.map(mapMenuItemRow)
}

/**
 * Receive ingredient stock via the trusted E05A post_stock_receipt RPC.
 * Atomic receipt → aggregate inventory (WAC) → movements → audit with
 * (organization, store, idempotency_key) replay safety; lines carrying a
 * batch_number are recorded in the shared inventory_batches FEFO ledger.
 */
export async function receiveRestaurantStock(
  db: DbClient,
  actorId: string | null | undefined,
  request: ReceiveRestaurantStockRequest,
) {
  requireActor(actorId)

  if (request.lines.length === 0) {
    throw stockError('At least one receipt line is required', 400, StockErrorCode.INVALID_INPUT)
  }
  for (const line of request.lines) {
    if (!(line.quantity > 0)) {
      throw stockError('Receipt line quantity must be positive', 400, StockErrorCode.INVALID_INPUT)
    }
    if (!(line.unitCost > 0)) {
      throw stockError('Receipt line unit cost must be positive', 400, StockErrorCode.INVALID_INPUT)
    }
    if (line.expiryDate && !line.batchNumber?.trim()) {
      throw stockError('An expiry date requires a batch number', 400, StockErrorCode.INVALID_INPUT)
    }
  }

  // The RPC's mandatory header fields come from the caller when supplied;
  // documented defaults fill the rest (see ReceiveRestaurantStockRequest).
  const idempotencyKey = request.idempotencyKey ?? newIdempotencyKey()
  const receipt: Omit<ResolvedRestaurantReceipt, 'idempotencyKey'> = {
    organizationId: request.organizationId,
    storeId: request.storeId,
    supplierName: await resolveSupplierName(db, request.organizationId, request),
    invoiceNumber: request.invoiceNumber?.trim() || receiptInvoiceNumber(idempotencyKey),
    invoiceDate: request.invoiceDate?.trim() || todayIsoDate(),
    intakeMethod: request.intakeMethod ?? 'manual',
    lines: request.lines.map((l) => ({
      product_id: l.productId,
      quantity: l.quantity,
      unit_cost: l.unitCost,
      ...(l.batchNumber?.trim() ? { batch_number: l.batchNumber.trim() } : {}),
      ...(l.expiryDate ? { expiry_date: l.expiryDate } : {}),
      product_name_snapshot: l.productNameSnapshot ?? '',
      variant_snapshot: l.variantSnapshot ?? '',
    })),
  }

  const { rows } = await db.query<{ result: any }>(
    `SELECT public.post_stock_receipt(
      $1::uuid, $2::uuid, $3::text, $4::text, $5::date, $6::text,
      $7::uuid, $8::text, $9::jsonb
    ) AS result`,
    [
      receipt.organizationId,
      receipt.storeId,
      receipt.supplierName,
      receipt.invoiceNumber,
      receipt.invoiceDate,
      receipt.intakeMethod,
      idempotencyKey,
      // Deterministic hash of the effective payload: replays with the same
      // idempotency key dedupe; a reused key with a different payload is
      // rejected server-side (23505).
      stableRequestHash(receipt),
      JSON.stringify(receipt.lines),
    ],
  )

  if (!rows.length) {
    throw stockError('Stock receipt returned no result', 500, StockErrorCode.DATABASE)
  }

  return rows[0].result
}

/** Map a joined DB row to a MenuItem (shaped for the UI layer). */
function mapMenuItemRow(row: any): MenuItemRow {
  const modifiers = Array.isArray(row.modifiers) ? row.modifiers : []
  const recipeUnits = Array.isArray(row.recipeUnits) ? row.recipeUnits : []
  return {
    id: row.id,
    name: row.name,
    category: row.categoryName ?? null,
    price: Number(row.defaultSellingPrice ?? 0),
    prepTimeMinutes: Number(row.prepTimeMinutes ?? 0),
    available: Boolean(row.available),
    modifierCount: modifiers.length,
    modifiers,
    recipeUnits: recipeUnits.map((ru: any) => ({
      productId: String(ru.productId),
      quantity: Number(ru.quantity),
      unit: String(ru.unit ?? 'piece'),
      wastagePercent: Number(ru.wastagePercent ?? 0),
    })),
  }
}

// Re-exported types for consumers
export type { MenuItem, MenuItemRow, ModifierGroup, MenuCategory, RecipeUnit }
