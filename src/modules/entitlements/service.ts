/** E15 / S03 Server entitlement & trial access service. */
export interface DbClient {
  query<T = any>(sql: string, params?: any[]): Promise<{ rows: T[] }>
}

export async function getOrganizationAccessState(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
) {
  if (!actorId) throw new Error('Not authenticated')
  const { rows } = await db.query<{ result: any }>(
    `SELECT public.get_organization_access_state($1::uuid) AS result`,
    [organizationId],
  )
  return rows[0].result
}

export async function hasWorkspaceEntitlement(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  featureKey: string,
): Promise<boolean> {
  if (!actorId) return false
  const { rows } = await db.query<{ allowed: boolean }>(
    `SELECT public.has_workspace_entitlement($1::uuid, $2::text) AS allowed`,
    [organizationId, featureKey],
  )
  return Boolean(rows[0]?.allowed)
}
