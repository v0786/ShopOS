/** E09 / E09B CRM & customer ledger service. */
export interface DbClient {
  query<T = any>(sql: string, params?: any[]): Promise<{ rows: T[] }>
}

export async function recordCustomerPayment(
  db: DbClient,
  actorId: string | null | undefined,
  input: {
    organizationId: string
    storeId: string
    customerId: string
    amount: number
    notes?: string
    idempotencyKey: string
  },
) {
  if (!actorId) throw new Error('Not authenticated')
  const { rows } = await db.query<{ result: any }>(
    `SELECT public.record_customer_payment($1::uuid,$2::uuid,$3::uuid,$4::numeric,$5::text,$6::uuid) AS result`,
    [
      input.organizationId,
      input.storeId,
      input.customerId,
      input.amount,
      input.notes ?? 'Customer payment',
      input.idempotencyKey,
    ],
  )
  return rows[0].result
}

export async function getCustomerStatement(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  customerId: string,
) {
  if (!actorId) throw new Error('Not authenticated')
  const { rows } = await db.query<{ result: any }>(
    `SELECT public.get_customer_statement($1::uuid,$2::uuid) AS result`,
    [organizationId, customerId],
  )
  return rows[0].result
}
