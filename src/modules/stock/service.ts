/**
 * E05A / E05B Stock ledger — backend service layer.
 *
 * All mutations run through trusted SECURITY DEFINER RPCs that derive the actor
 * from auth.uid(), serialize concurrent writes via advisory locks, enforce
 * negative-stock prevention, and emit immutable stock_movements + audit_events.
 */

import type {
  AdjustStockRequest,
  DbClient,
  PostStockReceiptRequest,
  PostStockReceiptResponse,
  StockTransferRequest,
} from './types'
import { stockError, StockErrorCode } from './errors'

function requireActor(actorId: string | null | undefined): string {
  if (!actorId) {
    throw stockError('Not authenticated', 401, StockErrorCode.NOT_AUTHENTICATED)
  }
  return actorId
}

export async function postStockReceipt(
  db: DbClient,
  actorId: string | null | undefined,
  request: PostStockReceiptRequest,
): Promise<PostStockReceiptResponse> {
  requireActor(actorId)

  if (!request.lines || request.lines.length === 0) {
    throw stockError('At least one receipt line is required', 400, StockErrorCode.INVALID_INPUT)
  }
  for (const line of request.lines) {
    if (!line.productId) {
      throw stockError('productId is required on every receipt line', 400, StockErrorCode.INVALID_INPUT)
    }
    if (!line.quantity || line.quantity <= 0) {
      throw stockError('quantity must be positive', 400, StockErrorCode.INVALID_INPUT)
    }
    if (!line.unitCost || line.unitCost <= 0) {
      throw stockError('unitCost must be positive', 400, StockErrorCode.INVALID_INPUT)
    }
  }

  const linesJson = request.lines.map((line) => ({
    product_id: line.productId,
    variant_snapshot: line.variantSnapshot ?? '',
    quantity: line.quantity,
    unit_cost: line.unitCost,
    batch_number: line.batchNumber ?? null,
    expiry_date: line.expiryDate ?? null,
  }))

  const { rows } = await db.query<{ result: any }>(
    `SELECT public.post_stock_receipt(
      $1::uuid, $2::uuid, $3::text, $4::text, $5::date, $6::text,
      $7::uuid, $8::text, $9::jsonb, $10::uuid, $11::jsonb
    ) AS result`,
    [
      request.organizationId,
      request.storeId,
      request.supplierName,
      request.invoiceNumber,
      request.invoiceDate,
      request.intakeMethod,
      request.idempotencyKey,
      request.requestHash,
      JSON.stringify(linesJson),
      request.supplierId ?? null,
      JSON.stringify(request.originalSourceRows ?? []),
    ],
  )

  if (!rows.length) {
    throw stockError('Stock receipt posting returned no row', 500, StockErrorCode.DATABASE)
  }
  const result = rows[0].result
  return {
    receiptId: result.receipt_id,
    idempotencyKey: result.idempotency_key,
    totalCost: result.total_cost !== undefined ? Number(result.total_cost) : undefined,
    duplicate: Boolean(result.duplicate),
    status: result.status,
  }
}

export async function adjustStockQuantity(
  db: DbClient,
  actorId: string | null | undefined,
  request: AdjustStockRequest,
): Promise<{ adjustmentId: string; quantityOnHand?: number; duplicate: boolean }> {
  requireActor(actorId)
  if (request.quantityDelta === 0) {
    throw stockError('quantityDelta must be non-zero', 400, StockErrorCode.INVALID_INPUT)
  }
  if (!request.reason || request.reason.trim().length < 3) {
    throw stockError('Reason (at least 3 chars) is required', 400, StockErrorCode.INVALID_INPUT)
  }

  const { rows } = await db.query<{ result: any }>(
    `SELECT public.adjust_stock_quantity(
      $1::uuid, $2::uuid, $3::uuid, $4::numeric, $5::text, $6::text, $7::uuid, $8::text
    ) AS result`,
    [
      request.organizationId,
      request.storeId,
      request.productId,
      request.quantityDelta,
      request.adjustmentType,
      request.reason,
      request.idempotencyKey,
      request.requestHash,
    ],
  )
  const r = rows[0].result
  return {
    adjustmentId: r.adjustment_id,
    quantityOnHand: r.quantity_on_hand !== undefined ? Number(r.quantity_on_hand) : undefined,
    duplicate: Boolean(r.duplicate),
  }
}

export async function postStockTransfer(
  db: DbClient,
  actorId: string | null | undefined,
  request: StockTransferRequest,
): Promise<{ transferId: string; duplicate: boolean }> {
  requireActor(actorId)
  if (request.fromStoreId === request.toStoreId) {
    throw stockError('Source and destination stores must differ', 400, StockErrorCode.INVALID_INPUT)
  }
  const { rows } = await db.query<{ result: any }>(
    `SELECT public.post_stock_transfer(
      $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::text, $6::jsonb, $7::text
    ) AS result`,
    [
      request.organizationId,
      request.fromStoreId,
      request.toStoreId,
      request.idempotencyKey,
      request.requestHash,
      JSON.stringify(request.lines.map((l) => ({ product_id: l.productId, quantity: l.quantity }))),
      request.notes ?? '',
    ],
  )
  const r = rows[0].result
  return { transferId: r.transfer_id, duplicate: Boolean(r.duplicate) }
}

export async function getLowStockAlerts(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  storeId: string,
) {
  requireActor(actorId)
  const { rows } = await db.query(
    `SELECT * FROM public.get_low_stock_alerts($1::uuid, $2::uuid)`,
    [organizationId, storeId],
  )
  return rows
}

export async function getExpiringBatches(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  storeId: string,
  withinDays = 30,
) {
  requireActor(actorId)
  const { rows } = await db.query(
    `SELECT * FROM public.get_expiring_batches($1::uuid, $2::uuid, $3::integer)`,
    [organizationId, storeId, withinDays],
  )
  return rows
}
