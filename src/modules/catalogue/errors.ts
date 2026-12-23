/**
 * E04 Catalogue — typed errors.
 *
 * Errors carry an HTTP-friendly status code and a stable error code so callers
 * (and the UI layer) can surface precise, localised messages without parsing
 * database error text.
 */

export class CatalogueError extends Error {
  readonly status: number
  readonly code: string

  constructor(message: string, status: number, code: string) {
    super(message)
    this.name = 'CatalogueError'
    this.status = status
    this.code = code
  }
}

export function catalogueError(message: string, status: number, code: string): CatalogueError {
  return new CatalogueError(message, status, code)
}

export const CatalogueErrorCode = {
  NOT_AUTHENTICATED: 'CATALOGUE_NOT_AUTHENTICATED',
  NOT_AUTHORIZED: 'CATALOGUE_NOT_AUTHORIZED',
  NOT_ACTIVE_MEMBER: 'CATALOGUE_NOT_ACTIVE_MEMBER',
  PRODUCT_NOT_FOUND: 'CATALOGUE_PRODUCT_NOT_FOUND',
  PRODUCT_NOT_ACCESSIBLE: 'CATALOGUE_PRODUCT_NOT_ACCESSIBLE',
  DUPLICATE_SKU: 'CATALOGUE_DUPLICATE_SKU',
  DUPLICATE_BARCODE: 'CATALOGUE_DUPLICATE_BARCODE',
  INVALID_NAME: 'CATALOGUE_INVALID_NAME',
  GST_RATE_REQUIRED: 'CATALOGUE_GST_RATE_REQUIRED',
  INVALID_GST_RATE: 'CATALOGUE_INVALID_GST_RATE',
  INVALID_PRICE: 'CATALOGUE_INVALID_PRICE',
  VALIDATION: 'CATALOGUE_VALIDATION_ERROR',
  DATABASE: 'CATALOGUE_DATABASE_ERROR',
} as const

export type CatalogueErrorCode = (typeof CatalogueErrorCode)[keyof typeof CatalogueErrorCode]
