/** E10 Supplier & purchasing service. */
export interface DbClient {
  query<T = any>(sql: string, params?: any[]): Promise<{ rows: T[] }>
}

export async function createPurchaseOrder(
  db: DbClient,
  actorId: string | null | undefined,
  input: {
    organizationId: string
    storeId: string
    supplierId: string
    idempotencyKey: string
    lines: Array<{ productId: string; quantity: number; unitCost: number }>
    notes?: string
  },
) {
  if (!actorId) throw new Error('Not authenticated')
  const { rows } = await db.query<{ result: any }>(
    `SELECT public.create_purchase_order($1::uuid,$2::uuid,$3::uuid,$4::uuid,$5::jsonb,$6::text) AS result`,
    [
      input.organizationId,
      input.storeId,
      input.supplierId,
      input.idempotencyKey,
      JSON.stringify(
        input.lines.map((l) => ({
          product_id: l.productId,
          quantity: l.quantity,
          unit_cost: l.unitCost,
        })),
      ),
      input.notes ?? '',
    ],
  )
  return rows[0].result
}

export async function receivePurchaseOrder(
  db: DbClient,
  actorId: string | null | undefined,
  input: {
    organizationId: string
    storeId: string
    purchaseOrderId: string
    invoiceNumber: string
    invoiceDate: string
    idempotencyKey: string
    requestHash: string
  },
) {
  if (!actorId) throw new Error('Not authenticated')
  const { rows } = await db.query<{ result: any }>(
    `SELECT public.receive_purchase_order($1::uuid,$2::uuid,$3::uuid,$4::text,$5::date,$6::uuid,$7::text) AS result`,
    [
      input.organizationId,
      input.storeId,
      input.purchaseOrderId,
      input.invoiceNumber,
      input.invoiceDate,
      input.idempotencyKey,
      input.requestHash,
    ],
  )
  return rows[0].result
}

export async function postPurchaseReturn(
  db: DbClient,
  actorId: string | null | undefined,
  input: {
    organizationId: string
    storeId: string
    supplierId: string
    reason: string
    idempotencyKey: string
    requestHash: string
    lines: Array<{ productId: string; quantity: number; unitCost: number }>
  },
) {
  if (!actorId) throw new Error('Not authenticated')
  const { rows } = await db.query<{ result: any }>(
    `SELECT public.post_purchase_return($1::uuid,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::text,$7::jsonb) AS result`,
    [
      input.organizationId,
      input.storeId,
      input.supplierId,
      input.reason,
      input.idempotencyKey,
      input.requestHash,
      JSON.stringify(
        input.lines.map((l) => ({
          product_id: l.productId,
          quantity: l.quantity,
          unit_cost: l.unitCost,
        })),
      ),
    ],
  )
  return rows[0].result
}

export async function recordSupplierPayment(
  db: DbClient,
  actorId: string | null | undefined,
  input: {
    organizationId: string
    storeId: string
    supplierId: string
    amount: number
    notes?: string
    idempotencyKey: string
  },
) {
  if (!actorId) throw new Error('Not authenticated')
  const { rows } = await db.query<{ result: any }>(
    `SELECT public.record_supplier_payment($1::uuid,$2::uuid,$3::uuid,$4::numeric,$5::text,$6::uuid) AS result`,
    [
      input.organizationId,
      input.storeId,
      input.supplierId,
      input.amount,
      input.notes ?? 'Supplier payment',
      input.idempotencyKey,
    ],
  )
  return rows[0].result
}
