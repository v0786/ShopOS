import { afterAll, aroundEach, beforeAll, describe, expect, it } from 'vitest'
import type { PGlite, Transaction } from '@electric-sql/pglite'
import { createTestDb, queryAsUser } from './testDb'

const admin = '00000000-0000-0000-0000-000000000009'
const owner = '00000000-0000-0000-0000-000000000001'
const tenantAdmin = '00000000-0000-0000-0000-000000000002'
const apex = '10000000-0000-0000-0000-000000000001'
const star = '20000000-0000-0000-0000-000000000001'

describe('SA04 platform authority, diagnostics and lifecycle', () => {
  let cluster: PGlite
  let tx: Transaction
  beforeAll(async () => { cluster = await createTestDb() }, 60_000)
  afterAll(async () => { await cluster?.close() })
  aroundEach(async run => {
    await cluster.transaction(async db => {
      tx = db
      try { await run() } finally { await db.rollback() }
    })
  })

  const overview = async (search = '', offset = 0) => {
    const [row] = await queryAsUser<{ report: { workspaces: Record<string, unknown>[] } }>(
      tx, admin, 'select public.platform_overview($1, $2) as report', [search, offset],
    )
    return row.report
  }
  const action = async (name: string, feature: string | null = null, reason = 'Support ticket 42') => {
    const [row] = await queryAsUser(tx, admin, 'select public.platform_action($1,$2,$3,$4) as result',
      [apex, name, reason, feature])
    return row.result
  }
  const entitled = async (key: string) => {
    const [row] = await queryAsUser(tx, owner, 'select public.has_workspace_entitlement($1,$2) as allowed', [apex, key])
    return row.allowed
  }

  it.each([null, owner, tenantAdmin])('rejects platform reads and actions for %s', async user => {
    await expect(queryAsUser(tx, user, "select public.platform_overview('',0)"))
      .rejects.toMatchObject({ code: '42501' })
    await expect(queryAsUser(tx, user, "select public.platform_action($1,'disable','Support ticket 42')", [apex]))
      .rejects.toMatchObject({ code: '42501' })
    expect((await tx.query('select * from public.platform_action_audit')).rows).toEqual([])
  })

  it('restricts support to minimized workspace summaries, never tenant membership', async () => {
    const report = await overview('aPeX')
    expect(report).toMatchObject({ total: 2, matched: 1, pending: 0, disabled: 0 })
    expect(report.workspaces).toEqual([{
      id: apex, name: 'Apex Mobiles', slug: 'apex-mobiles', disabled: false, disabled_features: [],
      plan_id: 'startup', plan_version: 1, status: 'trialing', features: ['integrations', 'inventory', 'reports', 'sales'],
      paid_through: null, trial_ends_at: expect.any(String),
    }])
    expect((await overview('', 1)).workspaces).toHaveLength(1)
    expect((await overview('Not a tenant')).workspaces).toEqual([])
    expect(await queryAsUser(tx, admin, 'select public.is_active_member($1) as member', [apex]))
      .toEqual([{ member: false }])
    expect(await queryAsUser(tx, admin, 'select id from public.profiles where id <> $1', [admin])).toEqual([])
    expect(await queryAsUser(tx, admin, 'select id from public.organization_memberships')).toEqual([])
    expect(await queryAsUser(tx, admin, 'select organization_id from public.organization_subscriptions')).toEqual([])
  })

  it('records scoped diagnostics with immutable actor and reason', async () => {
    expect(await action('diagnose')).toEqual({ members: 4, stores: 2, status: 'trialing' })
    expect((await tx.query('select actor_id, organization_id, action, reason, feature from public.platform_action_audit')).rows)
      .toEqual([{ actor_id: admin, organization_id: apex, action: 'diagnose', reason: 'Support ticket 42', feature: null }])
    for (const role of [admin, owner]) {
      await expect(queryAsUser(tx, role, 'delete from public.platform_action_audit')).rejects.toMatchObject({ code: '42501' })
      await expect(queryAsUser(tx, role, 'delete from public.platform_workspace_controls')).rejects.toMatchObject({ code: '42501' })
    }
  })

  it('rejects missing rationale, unknown modules and attempts to approve payments', async () => {
    for (const invalid of [
      () => action('disable', null, '    '),
      () => action('diagnose', null, 'x'.repeat(301)),
      () => action('disable_feature', 'invented'),
      () => action('disable_feature', 'automation'),
      () => action('activate'),
    ]) await expect(invalid()).rejects.toMatchObject({ code: '22023' })
    expect((await tx.query('select * from public.platform_action_audit')).rows).toEqual([])
    expect(await entitled('sales')).toBe(true)
  })

  it('enforces feature overrides server-side, independently of workspace suspension', async () => {
    await action('disable_feature', 'sales')
    expect(await entitled('sales')).toBe(false)
    expect(await entitled(' sales ')).toBe(false)
    expect(await entitled('inventory')).toBe(true)
    await action('disable')
    expect(await overview()).toMatchObject({ disabled: 1 })
    expect(await entitled('inventory')).toBe(false)
    expect(await queryAsUser(tx, owner, 'select id from public.stores')).toEqual([])
    expect(await queryAsUser(tx, admin, 'select id from public.stores')).toEqual([])
    expect((await overview('star')).workspaces).toMatchObject([{ id: star, disabled: false }])
    await action('enable')
    expect(await entitled('inventory')).toBe(true)
    expect(await entitled('sales')).toBe(false)
    expect(await queryAsUser(tx, owner, 'select id from public.stores')).toHaveLength(2)
    await action('enable_feature', 'sales')
    expect(await entitled('sales')).toBe(true)
    expect((await tx.query<{ action: string }>('select action from public.platform_action_audit')).rows.map(row => row.action).sort())
      .toEqual(['disable', 'disable_feature', 'enable', 'enable_feature'])
  })

  it('blocks catalogue writes when inventory is disabled and preserves existing data', async () => {
    const add = () => queryAsUser(tx, owner, `
      insert into public.products (organization_id, name, is_taxable, default_selling_price)
      values ($1, 'Fixture product', false, 100) returning id
    `, [apex])
    const [existing] = await add()
    const addUnit = () => queryAsUser(tx, owner, `
      select public.create_inventory_unit($1,$2,$3,NULL,NULL,'P12-serial',NULL,NULL,10)
    `, [apex, '12000000-0000-0000-0000-000000000001', existing.id])
    await action('disable_feature', 'inventory')
    await expect(addUnit()).rejects.toMatchObject({ code: '42501' })
    await expect(add()).rejects.toMatchObject({ code: '42501' })
    await expect(queryAsUser(tx, owner, 'delete from public.products where id=$1', [existing.id]))
      .rejects.toMatchObject({ code: '42501' })
    await action('enable_feature', 'inventory')
    expect(await addUnit()).toHaveLength(1)
    expect(await queryAsUser(tx, owner, 'select id from public.products where id=$1', [existing.id])).toEqual([existing])
  })

  it('rolls back workspace controls if the audit event cannot be written', async () => {
    await tx.exec("alter table public.platform_action_audit add constraint simulated_failure check (false)")
    await expect(action('disable')).rejects.toMatchObject({ code: '23514' })
    expect(await entitled('sales')).toBe(true)
    expect(await overview()).toMatchObject({ disabled: 0 })
  })

  it('reports pending review and paid expiry without granting access by enabling the workspace', async () => {
    await tx.query("update public.organization_subscriptions set status='pending_review' where organization_id=$1", [apex])
    await action('disable')
    await action('enable')
    expect(await overview('apex')).toMatchObject({ pending: 1, workspaces: [{ status: 'pending_review' }] })
    expect(await entitled('sales')).toBe(false)
    await tx.query("update public.organization_subscriptions set status='active', paid_through=now()+interval '1 day' where organization_id=$1", [apex])
    expect(await overview('apex')).toMatchObject({ pending: 0, workspaces: [{ status: 'active' }] })
    expect(await entitled('sales')).toBe(true)
    await tx.query("update public.organization_subscriptions set paid_through=now()-interval '1 day' where organization_id=$1", [apex])
    expect(await overview('apex')).toMatchObject({ workspaces: [{ status: 'expired' }] })
    expect(await entitled('sales')).toBe(false)
  })
})
