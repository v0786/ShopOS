// P08 M01 — Mobile & Electronics service over E04/E05.
//
// Extends the shared catalogue (E04) and stock ledger (E05) with mobile/electronics
// domain logic: IMEI/serial serial-stock queries and unit validation. All writes
// delegate to trusted RPCs (post_stock_receipt / create_inventory_unit); RLS
// enforces tenant/branch authorization.
import type { DbClient } from '../../modules/catalogue/types'
import type { MobileBatch, MobileStockReceiptLine } from './types'
import { stockError, StockErrorCode } from '../../modules/stock/errors'

function requireActor(actorId: string | null | undefined): string {
  if (!actorId) throw new Error('Not authenticated')
  return actorId
}

/** Receive mobile stock with per-unit IMEI/serial tracking via post_stock_receipt RPC. */
export async function receiveMobileStock(
  db: DbClient,
  actorId: string | null | undefined,
  request: {
    organizationId: string
    storeId: string
    supplierId: string | null
    supplierName: string
    invoiceNumber: string
    invoiceDate: string
    idempotencyKey: string
    requestHash: string
    lines: MobileStockReceiptLine[]
  },
) {
  requireActor(actorId)

  if (request.lines.length === 0) {
    throw stockError('At least one receipt line is required', 400, StockErrorCode.INVALID_INPUT)
  }

  // Delegate to the trusted post_stock_receipt RPC (E05A) which performs
  // atomic receipt → inventory → movements → audit with idempotency.
  const { rows } = await db.query<{ result: any }>(
    `SELECT public.post_stock_receipt(
      $1::uuid, $2::uuid, $3::uuid, $4::text, $5::text, $6::text,
      $7::text, $8::text, $9::text, $10::jsonb
    ) AS result`,
    [
      request.organizationId,
      request.storeId,
      request.supplierId ?? null,
      request.supplierName,
      request.invoiceNumber,
      request.invoiceDate,
      'manual',
      request.idempotencyKey,
      request.requestHash,
      JSON.stringify({
        lines: request.lines.map((l) => ({
          product_id: l.productId,
          batch_number: l.imei ?? l.serialNumber ?? null,
          expiry_date: null,
          quantity: 1,
          unit_cost: l.costBasis,
        })),
      }),
    ],
  )

  if (!rows.length) {
    throw stockError('Stock receipt returned no result', 500, StockErrorCode.DATABASE)
  }

  return rows[0].result
}

/** Get tracked mobile serial/IMEI stock for a store (serialized devices only). */
export async function getMobileSerialStock(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  storeId: string,
  productId?: string | null,
): Promise<MobileBatch[]> {
  requireActor(actorId)

  const { rows } = await db.query<MobileBatch[]>(
    `SELECT iu.id, iu.product_id AS "productId", iu.imei, iu.serial_number AS "serialNumber",
            iu.status, iu.cost_basis AS "costBasis"
     FROM public.inventory_units iu
     WHERE iu.organization_id = $1::uuid
       AND iu.store_id = $2::uuid
       AND (iu.imei IS NOT NULL OR iu.serial_number IS NOT NULL)
       ${productId ? 'AND iu.product_id = $3::uuid' : ''}
     ORDER BY iu.created_at DESC`,
    productId ? [organizationId, storeId, productId] : [organizationId, storeId],
  )

  return rows
}

/** Validate mobile unit identifiers against tracking flags and E05B constraints. */
export function validateMobileUnit(
  unit: {
    imeiRequired: boolean
    serialRequired: boolean
    imei: string | null
    serialNumber: string | null
  },
): { ok: boolean; error?: string } {
  const needsTracking = unit.imeiRequired || unit.serialRequired

  if (needsTracking && !unit.imei && !unit.serialNumber) {
    return {
      ok: false,
      error: 'IMEI or serial number is required for this device',
    }
  }

  if (unit.imei && !/^[0-9]{15}$/.test(unit.imei)) {
    return { ok: false, error: 'IMEI must be exactly 15 digits' }
  }

  if (needsTracking && unit.imei && unit.serialNumber) {
    return {
      ok: false,
      error: 'Provide either IMEI or serial number, not both',
    }
  }

  return { ok: true }
}
