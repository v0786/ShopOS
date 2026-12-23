// P07 G01 — Grocery service over E04/E05.
//
// Extends the shared catalogue (E04) and stock ledger (E05) with grocery
// domain logic: batch/expiry receipts, fractional quantities, and
// wholesale/retail pricing. All writes delegate to trusted RPCs; RLS enforces
// tenant/branch authorization.
import type { DbClient } from '../../modules/catalogue/types'
import type { GroceryBatch } from './types'
import { stockError, StockErrorCode } from '../../modules/stock/errors'

function requireActor(actorId: string | null | undefined): string {
  if (!actorId) throw new Error('Not authenticated')
  return actorId
}

/** Receive stock with batch/expiry tracking via post_stock_receipt RPC. */
export async function receiveGroceryStock(
  db: DbClient,
  actorId: string | null | undefined,
  request: {
    organizationId: string
    storeId: string
    supplierId: string | null
    lines: {
      productId: string
      batchNumber: string
      expiryDate: string | null
      quantity: number
      unitCost: number
    }[]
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
      $1::uuid, $2::uuid, $3::uuid, $4::jsonb
    ) AS result`,
    [
      request.organizationId,
      request.storeId,
      request.supplierId ?? null,
      JSON.stringify({
        lines: request.lines.map((l) => ({
          product_id: l.productId,
          batch_number: l.batchNumber,
          expiry_date: l.expiryDate,
          quantity: l.quantity,
          unit_cost: l.unitCost,
        })),
      }),
    ],
  )

  if (!rows.length) {
    throw stockError('Stock receipt returned no result', 500, StockErrorCode.DATABASE)
  }

  return rows[0].result
}

/** Get expiring batches for a store (FEFO awareness). */
export async function getGroceryExpiringBatches(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  storeId: string,
  withinDays = 30,
) {
  requireActor(actorId)

  const { rows } = await db.query<GroceryBatch[]>(
    `SELECT iu.id, iu.product_id AS "productId", iu.batch_number AS "batchNumber",
            iu.expiry_date AS "expiryDate", iu.quantity, iu.cost_basis AS "costBasis",
            iu.selling_price AS "sellingPrice"
     FROM public.inventory_units iu
     WHERE iu.organization_id = $1::uuid
       AND iu.store_id = $2::uuid
       AND iu.expiry_date IS NOT NULL
       AND iu.expiry_date <= now() + ($3::integer || ' days')::interval
       AND iu.quantity > 0
     ORDER BY iu.expiry_date ASC`,
    [organizationId, storeId, withinDays],
  )

  return rows
}

/** Validate grocery unit is supported. */
export function validateGroceryUnit(unit: string): { ok: boolean; unit?: string; error?: string } {
  const validUnits = ['kg', 'g', 'litre', 'ml', 'piece']
  if (!validUnits.includes(unit)) {
    return { ok: false, error: `Unsupported unit: ${unit}. Use ${validUnits.join(', ')}.` }
  }
  return { ok: true, unit }
}
