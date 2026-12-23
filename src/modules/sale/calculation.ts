/**
 * E06A Cart / sale contract — exact server-authoritative computation.
 *
 * Uses E07A integer-paise tax engine (no floating-point drift).
 */

import {
  computeTaxInvoice,
  type TaxInvoiceOptions,
  type TaxInvoiceResult,
  type TaxCategory,
} from '../tax/calculation'

export type SaleId = string
export type OrganizationId = string
export type StoreId = string
export type UserId = string
export type CustomerId = string | null
export type TenderMethod = 'cash' | 'upi' | 'card' | 'bank_transfer' | 'finance' | 'credit' | 'other'

export interface SaleLineInput {
  productId: string
  productNameSnapshot?: string
  variantSnapshot?: string
  hsnSnapshot?: string
  quantity: number
  unitPrice: number
  discountAmount?: number
  taxCategory?: TaxCategory
  isTaxable?: boolean
  taxRate: number
  inventoryUnitId?: string | null
}

export interface TenderAllocation {
  method: TenderMethod
  amount: number
  externalReference?: string
}

export interface StockAvailabilityCheck {
  productId: string
  quantityOnHand: number
  requestedQuantity: number
  available: boolean
}

export function validateSaleLines(
  lines: SaleLineInput[],
  options: TaxInvoiceOptions = { taxEnabled: true, interState: false, priceTaxMode: 'exclusive' },
): TaxInvoiceResult {
  if (!lines || lines.length === 0) {
    const e = new Error('At least one sale line is required')
    ;(e as any).status = 400
    ;(e as any).code = 'SALE_EMPTY_LINES'
    throw e
  }

  for (const line of lines) {
    if (!line.productId) {
      const e = new Error('productId is required on every sale line')
      ;(e as any).status = 400
      ;(e as any).code = 'SALE_INVALID_LINE'
      throw e
    }
    if (!Number.isFinite(line.quantity) || line.quantity <= 0) {
      const e = new Error('quantity must be positive')
      ;(e as any).status = 400
      ;(e as any).code = 'SALE_INVALID_LINE'
      throw e
    }
    if (!Number.isFinite(line.unitPrice) || line.unitPrice < 0) {
      const e = new Error('unitPrice must be non-negative')
      ;(e as any).status = 400
      ;(e as any).code = 'SALE_INVALID_LINE'
      throw e
    }
  }

  return computeTaxInvoice(lines, options)
}

export async function checkStockAvailability(
  db: { query<T = any>(sql: string, params?: any[]): Promise<{ rows: T[] }> },
  organizationId: OrganizationId,
  storeId: StoreId,
  lines: Array<{ productId: string; quantity: number }>,
): Promise<StockAvailabilityCheck[]> {
  const checks: StockAvailabilityCheck[] = []
  for (const line of lines) {
    const { rows } = await db.query<{ product_id: string; quantity_on_hand: number }>(
      `SELECT product_id, quantity_on_hand
       FROM public.store_inventory
       WHERE organization_id = $1::uuid AND store_id = $2::uuid AND product_id = $3::uuid`,
      [organizationId, storeId, line.productId],
    )
    const onHand = rows[0] ? Number(rows[0].quantity_on_hand) : 0
    checks.push({
      productId: line.productId,
      quantityOnHand: onHand,
      requestedQuantity: line.quantity,
      available: onHand >= line.quantity,
    })
  }
  return checks
}
