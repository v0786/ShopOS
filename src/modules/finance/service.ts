/** E11 Finance, expenses (auditable voids) & cash sessions service. */
export interface DbClient {
  query<T = any>(sql: string, params?: any[]): Promise<{ rows: T[] }>
}

export async function recordExpense(
  db: DbClient,
  actorId: string | null | undefined,
  input: {
    organizationId: string
    storeId: string
    category: string
    amount: number
    paymentMethod: 'cash' | 'upi' | 'card' | 'bank_transfer' | 'other'
    expenseDate: string
    description?: string
    idempotencyKey: string
  },
) {
  if (!actorId) throw new Error('Not authenticated')
  const { rows } = await db.query<{ result: any }>(
    `SELECT public.record_expense($1::uuid,$2::uuid,$3::text,$4::numeric,$5::text,$6::date,$7::text,$8::uuid) AS result`,
    [
      input.organizationId,
      input.storeId,
      input.category,
      input.amount,
      input.paymentMethod,
      input.expenseDate,
      input.description ?? '',
      input.idempotencyKey,
    ],
  )
  return rows[0].result
}

export async function voidExpense(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  storeId: string,
  expenseId: string,
  reason: string,
) {
  if (!actorId) throw new Error('Not authenticated')
  const { rows } = await db.query<{ result: any }>(
    `SELECT public.void_expense($1::uuid,$2::uuid,$3::uuid,$4::text) AS result`,
    [organizationId, storeId, expenseId, reason],
  )
  return rows[0].result
}

export async function openCashSession(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  storeId: string,
  openingCash: number,
  notes = '',
) {
  if (!actorId) throw new Error('Not authenticated')
  const { rows } = await db.query<{ result: any }>(
    `SELECT public.open_cash_session($1::uuid,$2::uuid,$3::numeric,$4::text) AS result`,
    [organizationId, storeId, openingCash, notes],
  )
  return rows[0].result
}

export async function closeCashSession(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  storeId: string,
  sessionId: string,
  actualClosingCash: number,
  notes = '',
) {
  if (!actorId) throw new Error('Not authenticated')
  const { rows } = await db.query<{ result: any }>(
    `SELECT public.close_cash_session($1::uuid,$2::uuid,$3::uuid,$4::numeric,$5::text) AS result`,
    [organizationId, storeId, sessionId, actualClosingCash, notes],
  )
  return rows[0].result
}
