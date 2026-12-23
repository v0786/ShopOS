/**
 * E04 Catalogue — backend service layer.
 *
 * Typed service functions for product/service catalogue operations. All writes
 * are owner/admin only; reads are permitted for any active organization member.
 * Tenant/branch authorization is enforced by the database (RLS + helper
 * functions); this layer never trusts client-supplied organization IDs.
 *
 * The DbClient abstraction is satisfied by PGlite in tests and by a thin
 * Supabase RPC adapter in production.
 */

import {
  catalogueError,
  CatalogueErrorCode,
} from './errors'
import {
  type CreateProductRequest,
  type DbClient,
  type ProductListResponse,
  type ProductResponse,
  type UpdateProductRequest,
  mapProductRow,
} from './types'
import {
  validateCreateProduct,
  validateUpdateProduct,
} from './validation'

/** Require an authenticated actor. */
function requireActor(actorId: string | null | undefined): string {
  if (!actorId) {
    throw catalogueError('Not authenticated', 401, CatalogueErrorCode.NOT_AUTHENTICATED)
  }
  return actorId
}

/** Create a product via the trusted create_product RPC. */
export async function createProduct(
  db: DbClient,
  actorId: string | null | undefined,
  request: CreateProductRequest,
): Promise<ProductResponse> {
  requireActor(actorId)
  const validated = validateCreateProduct(request)

  // The trusted RPC enforces owner/admin authorization, GST rules, and
  // SKU/barcode uniqueness at the database level.
  const { rows } = await db.query<ProductResponse>(
    `SELECT public.create_product(
      $1::uuid, $2::text, $3::text, $4::text, $5::text, $6::text, $7::text,
      $8::text, $9::text, $10::text, $11::boolean, $12::numeric, $13::boolean,
      $14::boolean, $15::numeric, $16::numeric
    ) AS product`,
    [
      validated.organizationId,
      validated.name,
      validated.sku ?? null,
      validated.barcode ?? null,
      validated.brand,
      validated.model,
      validated.variant,
      validated.description,
      validated.unit,
      validated.hsn,
      validated.isTaxable,
      validated.gstRate ?? null,
      validated.tracksImei,
      validated.tracksSerial,
      validated.sellingPrice,
      validated.purchasePrice,
    ],
  )

  if (!rows.length) {
    throw catalogueError('Product creation returned no row', 500, CatalogueErrorCode.DATABASE)
  }

  return mapProductRow((rows[0] as any).product)
}

/** Read a single product by id, scoped to the caller's organization. */
export async function getProduct(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  productId: string,
): Promise<ProductResponse> {
  requireActor(actorId)

  const { rows } = await db.query<ProductResponse>(
    `SELECT id, organization_id, sku, barcode, name, brand, model, variant,
            description, unit, hsn, is_taxable, gst_rate, tracks_imei,
            tracks_serial, default_selling_price, default_purchase_price,
            is_active, created_by, created_at, updated_at
     FROM public.products
     WHERE id = $1::uuid AND organization_id = $2::uuid`,
    [productId, organizationId],
  )

  if (!rows.length) {
    throw catalogueError('Product not found or not accessible', 404, CatalogueErrorCode.PRODUCT_NOT_ACCESSIBLE)
  }

  return mapProductRow(rows[0])
}

/** List products for an organization, with optional active-only filter. */
export async function listProducts(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  { isActive }: { isActive?: boolean } = {},
): Promise<ProductListResponse> {
  requireActor(actorId)

  let sql = `SELECT id, organization_id, sku, barcode, name, brand, model, variant,
                    description, unit, hsn, is_taxable, gst_rate, tracks_imei,
                    tracks_serial, default_selling_price, default_purchase_price,
                    is_active, created_by, created_at, updated_at
             FROM public.products
             WHERE organization_id = $1::uuid`
  const params: any[] = [organizationId]

  if (isActive !== undefined) {
    sql += ` AND is_active = $${params.length + 1}::boolean`
    params.push(isActive)
  }

  sql += ` ORDER BY name ASC`

  const { rows } = await db.query<ProductResponse>(sql, params)
  return {
    products: rows.map(mapProductRow),
    count: rows.length,
  }
}

/** Update a product. Owner/admin only; enforced by RLS on the products table. */
export async function updateProduct(
  db: DbClient,
  actorId: string | null | undefined,
  request: UpdateProductRequest,
): Promise<ProductResponse> {
  requireActor(actorId)
  const validated = validateUpdateProduct(request)

  // Build the dynamic UPDATE from validated fields.
  const sets: string[] = []
  const params: any[] = [request.productId, request.organizationId]
  let paramIndex = 2

  const fieldMap: Record<string, string> = {
    name: 'name',
    sku: 'sku',
    barcode: 'barcode',
    brand: 'brand',
    model: 'model',
    variant: 'variant',
    description: 'description',
    unit: 'unit',
    hsn: 'hsn',
    is_taxable: 'is_taxable',
    gst_rate: 'gst_rate',
    tracks_imei: 'tracks_imei',
    tracks_serial: 'tracks_serial',
    default_selling_price: 'default_selling_price',
    default_purchase_price: 'default_purchase_price',
    is_active: 'is_active',
  }

  for (const [key, dbCol] of Object.entries(fieldMap)) {
    if (
      key in validated &&
      validated[key as keyof UpdateProductRequest] !== undefined
    ) {
      sets.push(`${dbCol} = $${paramIndex + 1}`)
      params.push(validated[key as keyof UpdateProductRequest])
      paramIndex++
    }
  }

  if (sets.length === 0) {
    // Nothing to change; return the existing product.
    return getProduct(db, actorId, request.organizationId, request.productId)
  }

  sets.push(`updated_at = now()`)
  const sql = `UPDATE public.products
               SET ${sets.join(', ')}
               WHERE id = $1::uuid AND organization_id = $2::uuid
               RETURNING id, organization_id, sku, barcode, name, brand, model,
                        variant, description, unit, hsn, is_taxable, gst_rate,
                        tracks_imei, tracks_serial, default_selling_price,
                        default_purchase_price, is_active, created_by,
                        created_at, updated_at`

  const { rows } = await db.query<ProductResponse>(sql, params)
  if (!rows.length) {
    throw catalogueError('Product not found or not accessible', 404, CatalogueErrorCode.PRODUCT_NOT_ACCESSIBLE)
  }

  return mapProductRow(rows[0])
}

/** Deactivate (soft-delete) a product. Owner only. */
export async function deactivateProduct(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  productId: string,
): Promise<ProductResponse> {
  requireActor(actorId)

  const { rows } = await db.query<ProductResponse>(
    `UPDATE public.products
     SET is_active = false, updated_at = now()
     WHERE id = $1::uuid AND organization_id = $2::uuid
     RETURNING id, organization_id, sku, barcode, name, brand, model, variant,
              description, unit, hsn, is_taxable, gst_rate, tracks_imei,
              tracks_serial, default_selling_price, default_purchase_price,
              is_active, created_by, created_at, updated_at`,
    [productId, organizationId],
  )

  if (!rows.length) {
    throw catalogueError('Product not found or not accessible', 404, CatalogueErrorCode.PRODUCT_NOT_ACCESSIBLE)
  }

  return mapProductRow(rows[0])
}
