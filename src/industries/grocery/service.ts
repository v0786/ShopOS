// P07 G01 — Grocery service over E04/E05.
//
// Extends the shared catalogue (E04) and stock ledger (E05) with grocery
// domain logic: batch/expiry receipts via the trusted post_stock_receipt
// RPC (batch lines are recorded in the shared inventory_batches FEFO
// ledger), fractional quantities, and wholesale/retail pricing.
// All writes delegate to trusted RPCs; RLS enforces tenant/branch
// authorization. No grocery-specific stock engine — the shared E05
// contract is the sole source of truth for inventory.
import type { DbClient } from '../../modules/catalogue/types'
import type { GroceryBatch, ReceiveGroceryStockRequest } from './types'
import { stockError, StockErrorCode } from '../../modules/stock/errors'
import { stableRequestHash } from '../../shared/hash'

function requireActor(actorId: string | null | undefined): string {
  if (!actorId) throw new Error('Not authenticated')
  return actorId
}

/**
 * Normalize a database date value to a plain YYYY-MM-DD string. PGlite
 * returns date columns as Date objects built at LOCAL midnight, so ISO
 * conversion would shift the calendar day in non-UTC timezones; format the
 * local parts instead. PostgREST returns ISO strings.
 */
export function toDateString(value: unknown): string | null {
  if (value == null) return null
  if (value instanceof Date) {
    const year = value.getFullYear()
    const month = String(value.getMonth() + 1).padStart(2, '0')
    const day = String(value.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  }
  return String(value).slice(0, 10)
}

/** Fallback supplier label when the caller supplies no supplier at all. */
export const WALK_IN_SUPPLIER_NAME = 'Walk-in Supplier'

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Deterministic hash of the effective receipt payload (after service-side
 * defaults are applied). Sent as the RPC's p_request_hash so replays with
 * the same idempotency key and payload dedupe, while a reused key with a
 * different payload is rejected server-side (the RPC also binds the
 * server-observed payload into the stored hash).
 */
export function groceryRequestHash(
  receipt: Omit<ResolvedGroceryReceipt, 'idempotencyKey'>,
): string {
  return stableRequestHash(receipt)
}

/** Receipt header + lines after service-side defaults are applied. */
export interface ResolvedGroceryReceipt {
  organizationId: string
  storeId: string
  supplierName: string
  invoiceNumber: string
  invoiceDate: string
  intakeMethod: 'manual' | 'tally' | 'scan'
  idempotencyKey: string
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
export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10)
}

/**
 * Invoice reference derived from the idempotency key so that a retry with
 * the same key produces the same payload (deterministic replay dedupe).
 */
export function receiptInvoiceNumber(idempotencyKey: string): string {
  return `GRN-${idempotencyKey}`
}

export function isUuidReference(value: string): boolean {
  return UUID_PATTERN.test(value)
}

/**
 * Resolve the receipt supplier name (the RPC requires p_supplier_name).
 * Priority: explicit supplierName, then supplierId — a UUID reference is
 * looked up in the organization's suppliers, any other value is treated as
 * a free-text supplier reference (the receipt form accepts a typed name) —
 * and finally the walk-in fallback when nothing is supplied.
 */
export async function resolveGrocerySupplierName(
  db: DbClient,
  organizationId: string,
  request: Pick<ReceiveGroceryStockRequest, 'supplierName' | 'supplierId'>,
): Promise<string> {
  const explicit = request.supplierName?.trim()
  if (explicit) return explicit
  const reference = request.supplierId?.trim()
  if (!reference) return WALK_IN_SUPPLIER_NAME
  if (isUuidReference(reference)) {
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

/** Normalize request lines to the E05A jsonb format (batch/expiry optional). */
export function normalizeReceiptLines(
  request: ReceiveGroceryStockRequest,
): ResolvedGroceryReceipt['lines'] {
  return request.lines.map((l) => ({
    product_id: l.productId,
    quantity: l.quantity,
    unit_cost: l.unitCost,
    ...(l.batchNumber?.trim() ? { batch_number: l.batchNumber.trim() } : {}),
    ...(l.expiryDate ? { expiry_date: l.expiryDate } : {}),
    product_name_snapshot: l.productNameSnapshot ?? '',
    variant_snapshot: l.variantSnapshot ?? '',
  }))
}

/**
 * Receive stock with optional batch/expiry tracking via the trusted E05A
 * post_stock_receipt RPC. The RPC atomically posts the receipt, updates
 * branch aggregate inventory with weighted-average costing, writes stock
 * movements and audit events, enforces (organization, store,
 * idempotency_key) replay safety, and records one inventory_batches row
 * per line carrying a batch_number. Loose lines (no batch) update aggregate
 * stock only.
 */
export async function receiveGroceryStock(
  db: DbClient,
  actorId: string | null | undefined,
  request: ReceiveGroceryStockRequest,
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
  // documented defaults fill the rest (see ReceiveGroceryStockRequest).
  const idempotencyKey = request.idempotencyKey ?? newIdempotencyKey()
  const supplierName = await resolveGrocerySupplierName(db, request.organizationId, request)
  const receipt: Omit<ResolvedGroceryReceipt, 'idempotencyKey'> = {
    organizationId: request.organizationId,
    storeId: request.storeId,
    supplierName,
    invoiceNumber: request.invoiceNumber?.trim() || receiptInvoiceNumber(idempotencyKey),
    invoiceDate: request.invoiceDate?.trim() || todayIsoDate(),
    intakeMethod: request.intakeMethod ?? 'manual',
    lines: normalizeReceiptLines(request),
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
      groceryRequestHash(receipt),
      JSON.stringify(receipt.lines),
    ],
  )

  if (!rows.length) {
    throw stockError('Stock receipt returned no result', 500, StockErrorCode.DATABASE)
  }

  return rows[0].result
}

/**
 * Get expiring batches for a store via the shared get_expiring_batches RPC
 * (FEFO awareness). Reads the inventory_batches ledger maintained by E05A;
 * only active branch members with quantity remaining are returned.
 */
export async function getGroceryExpiringBatches(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  storeId: string,
  withinDays = 30,
): Promise<GroceryBatch[]> {
  requireActor(actorId)

  const { rows } = await db.query<{
    batch_id: string
    product_id: string
    product_name: string
    batch_number: string
    expiry_date: string | null
    quantity_remaining: number | string
  }>(
    `SELECT * FROM public.get_expiring_batches($1::uuid, $2::uuid, $3::integer)`,
    [organizationId, storeId, withinDays],
  )

  return rows.map((row) => ({
    batchId: row.batch_id,
    productId: row.product_id,
    productName: row.product_name,
    batchNumber: row.batch_number,
    expiryDate: toDateString(row.expiry_date),
    quantityRemaining: Number(row.quantity_remaining),
  }))
}

/** Validate grocery unit is supported. */
export function validateGroceryUnit(unit: string): { ok: boolean; unit?: string; error?: string } {
  const validUnits = ['kg', 'g', 'litre', 'ml', 'piece']
  if (!validUnits.includes(unit)) {
    return { ok: false, error: `Unsupported unit: ${unit}. Use ${validUnits.join(', ')}.` }
  }
  return { ok: true, unit }
}
