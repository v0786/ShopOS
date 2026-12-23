/**
 * E04 Catalogue — input validation.
 *
 * Pure, deterministic validation used by catalogue services before any database
 * call. GST rules: taxable products require an explicit GST rate in [0, 100];
 * non-taxable products must not carry a GST rate.
 */

import { catalogueError, CatalogueErrorCode } from './errors'
import type { CreateProductRequest, UpdateProductRequest } from './types'

/** Sanitize and validate a product name. */
export function validateName(value: unknown): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw catalogueError('Product name is required', 400, CatalogueErrorCode.INVALID_NAME)
  }
  return value.trim()
}

/** Validate GST rate: must be null or within [0, 100]. */
export function validateGstRate(value: unknown): number | null {
  if (value === null || value === undefined || value === '') {
    return null
  }
  const rate = Number(value)
  if (!Number.isFinite(rate) || rate < 0 || rate > 100) {
    throw catalogueError('GST rate must be between 0 and 100', 400, CatalogueErrorCode.INVALID_GST_RATE)
  }
  return rate
}

/** Validate a non-negative monetary price. */
export function validatePrice(value: unknown, field: string): number | null {
  if (value === null || value === undefined || value === '') {
    return null
  }
  const price = Number(value)
  if (!Number.isFinite(price) || price < 0) {
    throw catalogueError(`${field} must be a non-negative number`, 400, CatalogueErrorCode.INVALID_PRICE)
  }
  return price
}

/** Validate a SKU string (may be null). Returns null when empty. */
export function validateSku(value: unknown): string | null {
  if (value === null || value === undefined || value === '') {
    return null
  }
  const sku = String(value).trim()
  if (sku.length === 0) {
    return null
  }
  return sku
}

/** Validate a barcode string (may be null). Returns null when empty. */
export function validateBarcode(value: unknown): string | null {
  if (value === null || value === undefined || value === '') {
    return null
  }
  const barcode = String(value).trim()
  if (barcode.length === 0) {
    return null
  }
  return barcode
}

/** Cross-field GST validation. */
export function validateGstConsistency(
  isTaxable: boolean,
  gstRate: number | null,
): void {
  if (isTaxable && gstRate === null) {
    throw catalogueError(
      'Taxable products require an explicitly configured GST rate',
      400,
      CatalogueErrorCode.GST_RATE_REQUIRED,
    )
  }
  if (!isTaxable && gstRate !== null) {
    throw catalogueError(
      'Non-taxable products must not carry a GST rate',
      400,
      CatalogueErrorCode.INVALID_GST_RATE,
    )
  }
}

/** Normalize and fully validate a create-product request. */
export function validateCreateProduct(request: CreateProductRequest): CreateProductRequest {
  const name = validateName(request.name)
  const sku = validateSku(request.sku)
  const barcode = validateBarcode(request.barcode)
  const gstRate = validateGstRate(request.gstRate)
  const sellingPrice = validatePrice(request.sellingPrice, 'sellingPrice')
  const purchasePrice = validatePrice(request.purchasePrice, 'purchasePrice')

  if (sellingPrice === null) {
    throw catalogueError('Selling price is required', 400, CatalogueErrorCode.INVALID_PRICE)
  }

  validateGstConsistency(request.isTaxable, gstRate)

  return {
    organizationId: request.organizationId,
    name,
    sku,
    barcode,
    brand: typeof request.brand === 'string' ? request.brand.trim() : '',
    model: typeof request.model === 'string' ? request.model.trim() : '',
    variant: typeof request.variant === 'string' ? request.variant.trim() : '',
    description: typeof request.description === 'string' ? request.description.trim() : '',
    unit: typeof request.unit === 'string' && request.unit.trim().length > 0 ? request.unit.trim() : 'piece',
    hsn: typeof request.hsn === 'string' ? request.hsn.trim() : '',
    isTaxable: Boolean(request.isTaxable),
    gstRate,
    tracksImei: Boolean(request.tracksImei),
    tracksSerial: Boolean(request.tracksSerial),
    sellingPrice,
    purchasePrice: purchasePrice ?? 0,
  }
}

/** Normalize and fully validate an update-product request. */
export function validateUpdateProduct(request: UpdateProductRequest): UpdateProductRequest {
  const out: UpdateProductRequest = {
    productId: request.productId,
    organizationId: request.organizationId,
  }

  if (request.name !== undefined) out.name = validateName(request.name)
  if (request.sku !== undefined) out.sku = validateSku(request.sku)
  if (request.barcode !== undefined) out.barcode = validateBarcode(request.barcode)
  if (request.brand !== undefined) out.brand = typeof request.brand === 'string' ? request.brand.trim() : ''
  if (request.model !== undefined) out.model = typeof request.model === 'string' ? request.model.trim() : ''
  if (request.variant !== undefined) out.variant = typeof request.variant === 'string' ? request.variant.trim() : ''
  if (request.description !== undefined)
    out.description = typeof request.description === 'string' ? request.description.trim() : ''
  if (request.unit !== undefined)
    out.unit =
      typeof request.unit === 'string' && request.unit.trim().length > 0 ? request.unit.trim() : 'piece'
  if (request.hsn !== undefined) out.hsn = typeof request.hsn === 'string' ? request.hsn.trim() : ''
  if (request.isTaxable !== undefined) out.isTaxable = Boolean(request.isTaxable)
  if (request.gstRate !== undefined) out.gstRate = validateGstRate(request.gstRate)
  if (request.tracksImei !== undefined) out.tracksImei = Boolean(request.tracksImei)
  if (request.tracksSerial !== undefined) out.tracksSerial = Boolean(request.tracksSerial)
  if (request.sellingPrice !== undefined)
    out.sellingPrice = validatePrice(request.sellingPrice, 'sellingPrice') ?? null
  if (request.purchasePrice !== undefined)
    out.purchasePrice = validatePrice(request.purchasePrice, 'purchasePrice') ?? null
  if (request.isActive !== undefined) out.isActive = Boolean(request.isActive)

  // Cross-field GST consistency when either field is being changed.
  const isTaxable = Boolean(out.isTaxable ?? request.isTaxable ?? false)
  const gstRate = out.gstRate ?? (request.gstRate ?? null)
  if (out.isTaxable !== undefined || out.gstRate !== undefined) {
    validateGstConsistency(isTaxable, gstRate)
  }

  return out
}
