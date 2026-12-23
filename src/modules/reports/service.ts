/** E14 Reporting & analytics service (reconciles directly to source rows). */
export interface DbClient {
  query<T = any>(sql: string, params?: any[]): Promise<{ rows: T[] }>
}

export async function getFinanceReconciliation(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  storeId?: string | null,
) {
  if (!actorId) throw new Error('Not authenticated')
  const { rows } = await db.query<{ result: any }>(
    `SELECT public.get_finance_reconciliation($1::uuid, $2::uuid) AS result`,
    [organizationId, storeId ?? null],
  )
  return rows[0].result
}

export async function getCollectionsReport(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  storeId?: string | null,
) {
  if (!actorId) throw new Error('Not authenticated')
  const { rows } = await db.query(
    `SELECT * FROM public.get_collections_report($1::uuid, $2::uuid)`,
    [organizationId, storeId ?? null],
  )
  return rows
}
