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

function requireActor(actorId: string | null | undefined): string {
  if (!actorId) throw new Error('Not authenticated')
  return actorId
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

/** Receive ingredient stock via post_stock_receipt RPC (E05A). */
export async function receiveRestaurantStock(
  db: DbClient,
  actorId: string | null | undefined,
  request: ReceiveRestaurantStockRequest,
) {
  requireActor(actorId)

  if (request.lines.length === 0) {
    throw stockError('At least one receipt line is required', 400, StockErrorCode.INVALID_INPUT)
  }

  // Delegate to the trusted post_stock_receipt RPC (E05A) which performs
  // atomic receipt → inventory → movements → audit with idempotency.
  const { rows } = await db.query<{ result: any }>(
    `SELECT public.post_stock_receipt(
      $1::uuid, $2::uuid, $3::uuid, $4::jsonb
    ) AS result`,
    [
      request.organizationId,
      request.storeId,
      request.supplierId ?? null,
      JSON.stringify({
        lines: request.lines.map((l) => ({
          product_id: l.productId,
          quantity: l.quantity,
          unit_cost: l.unitCost,
          batch_number: l.batchNumber ?? null,
          expiry_date: l.expiryDate ?? null,
        })),
      }),
    ],
  )

  if (!rows.length) {
    throw stockError('Stock receipt returned no result', 500, StockErrorCode.DATABASE)
  }

  return rows[0].result
}

/** Map a joined DB row to a MenuItem (shaped for the UI layer). */
function mapMenuItemRow(row: any): MenuItemRow {
  return {
    id: row.id,
    name: row.name,
    category: row.categoryName ?? null,
    price: Number(row.defaultSellingPrice ?? 0),
    prepTimeMinutes: Number(row.prepTimeMinutes ?? 0),
    available: Boolean(row.available),
    modifierCount: Array.isArray(row.modifiers) ? row.modifiers.length : 0,
  }
}

// Re-exported types for consumers
export type { MenuItem, MenuItemRow, ModifierGroup, MenuCategory, RecipeUnit }
