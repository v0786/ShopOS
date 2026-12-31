import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { createTestDb, queryAsUser } from './testDb'

// Synthetic test user fixtures (seed.sql)
const APEX_OWNER = '00000000-0000-0000-0000-000000000001'
const STAR_OWNER = '00000000-0000-0000-0000-000000000006'
const PLATFORM_ADMIN = '00000000-0000-0000-0000-000000000009'

const APEX_ORG = '10000000-0000-0000-0000-000000000001'
const STAR_ORG = '20000000-0000-0000-0000-000000000001'
const APEX_STORE_DT = '12000000-0000-0000-0000-000000000001'
const STAR_STORE_CTR = '22000000-0000-0000-0000-000000000001'

describe('DB05 — Platform CRM/commission additive schema and RLS isolation', () => {
  let cluster: PGlite
  let apexLeadId: string
  let starLeadId: string

  beforeAll(async () => {
    cluster = await createTestDb()

    // Seed one lead per tenant via the trusted RPC so RLS isolation can be checked.
    const apex = await queryAsUser<{ id: string }>(cluster, APEX_OWNER, `
      SELECT public.create_platform_sales_lead(
        $1, $2, 'Apex Lead', '+919999999999', 'apex@example.com', 'grocery', 'walkin', 'notes'
      ) AS id
    `, [APEX_ORG, APEX_STORE_DT])
    apexLeadId = apex[0].id

    const star = await queryAsUser<{ id: string }>(cluster, STAR_OWNER, `
      SELECT public.create_platform_sales_lead(
        $1, $2, 'Star Lead', '+918888888888', 'star@example.com', 'salon', 'walkin', 'notes'
      ) AS id
    `, [STAR_ORG, STAR_STORE_CTR])
    starLeadId = star[0].id
  })

  afterAll(async () => { await cluster?.close() })

  describe('migration applies cleanly (no duplicates, no destructive changes)', () => {
    it('creates the platform CRM/commission tables', async () => {
      const tables = await cluster.query(`
        SELECT
          to_regclass('public.platform_sales_leads') IS NOT NULL AS platform_sales_leads,
          to_regclass('public.platform_upgrade_requests') IS NOT NULL AS platform_upgrade_requests,
          to_regclass('public.platform_visits') IS NOT NULL AS platform_visits,
          to_regclass('public.platform_proposals') IS NOT NULL AS platform_proposals,
          to_regclass('public.platform_commission_ledger') IS NOT NULL AS platform_commission_ledger
      `)
      expect(tables.rows[0]).toEqual({
        platform_sales_leads: true,
        platform_upgrade_requests: true,
        platform_visits: true,
        platform_proposals: true,
        platform_commission_ledger: true,
      })
    })

    it('does not duplicate E13/E15/E17 tables already owned by other engines', async () => {
      const tables = await cluster.query<{
        file_objects: boolean
        notification_consents: boolean
        notification_outbox: boolean
        organization_subscriptions: boolean
      }>(`
        SELECT
          to_regclass('public.file_objects') IS NOT NULL AS file_objects,
          to_regclass('public.notification_consents') IS NOT NULL AS notification_consents,
          to_regclass('public.notification_outbox') IS NOT NULL AS notification_outbox,
          to_regclass('public.organization_subscriptions') IS NOT NULL AS organization_subscriptions
      `)
      const t = tables.rows[0]
      expect(t.file_objects).toBe(true)
      expect(t.notification_consents).toBe(true)
      expect(t.notification_outbox).toBe(true)
      expect(t.organization_subscriptions).toBe(true)
    })

    it('uses numeric monetary types, never float/real', async () => {
      const cols = await cluster.query<{ column_name: string; data_type: string }>(`
        SELECT column_name, data_type
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'platform_commission_ledger'
          AND column_name IN ('commission_amount', 'commission_rate')
        ORDER BY column_name
      `)
      const types = Object.fromEntries(cols.rows.map((r) => [r.column_name, r.data_type]))
      expect(types.commission_amount).toBe('numeric')
      expect(types.commission_rate).toBe('numeric')
    })

    it('uses timestamptz timestamps', async () => {
      const cols = await cluster.query<{ column_name: string; data_type: string }>(`
        SELECT column_name, data_type
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'platform_sales_leads'
          AND column_name IN ('created_at', 'updated_at')
        ORDER BY column_name
      `)
      const types = Object.fromEntries(cols.rows.map((r) => [r.column_name, r.data_type]))
      // `timestamptz` is reported by information_schema as 'timestamp with time zone'.
      expect(types.created_at).toBe('timestamp with time zone')
      expect(types.updated_at).toBe('timestamp with time zone')
    })

    it('enables RLS default-deny on every new tenant-owned table', async () => {
      const rls = await cluster.query<{ tablename: string; rowsecurity: boolean }>(`
        SELECT tablename, rowsecurity
        FROM pg_tables
        WHERE schemaname = 'public'
          AND tablename IN (
            'platform_sales_leads',
            'platform_upgrade_requests',
            'platform_visits',
            'platform_proposals',
            'platform_commission_ledger'
          )
      `)
      const names = rls.rows.map((r) => r.tablename).sort()
      expect(names).toEqual([
        'platform_commission_ledger',
        'platform_proposals',
        'platform_sales_leads',
        'platform_upgrade_requests',
        'platform_visits',
      ])
      expect(rls.rows.length).toBe(5)
      expect(rls.rows.every((r) => r.rowsecurity === true)).toBe(true)
    })
  })

  describe('composite FK containment', () => {
    it('prevents cross-organization store reference on a sales lead', async () => {
      // Apex org referencing a Star store must violate the composite FK.
      // `created_by` is supplied so the NOT NULL check does not mask the FK.
      await expect(cluster.query(`
        INSERT INTO public.platform_sales_leads (organization_id, store_id, contact_name, created_by)
        VALUES ($1, $2, 'Cross-tenant lead', $3)
      `, [APEX_ORG, STAR_STORE_CTR, APEX_OWNER])).rejects.toMatchObject({ code: '23503' })
    })
  })

  describe('two-tenant RLS isolation', () => {
    it('denies tenant A reading tenant B sales leads', async () => {
      const rows = await queryAsUser(cluster, APEX_OWNER, `
        SELECT id FROM public.platform_sales_leads WHERE organization_id = $1
      `, [STAR_ORG])
      expect(rows.length).toBe(0)
    })

    it('denies tenant B reading tenant A sales leads', async () => {
      const rows = await queryAsUser(cluster, STAR_OWNER, `
        SELECT id FROM public.platform_sales_leads WHERE organization_id = $1
      `, [APEX_ORG])
      expect(rows.length).toBe(0)
    })

    it('allows tenant A reading its own sales lead', async () => {
      const rows = await queryAsUser(cluster, APEX_OWNER, `
        SELECT id FROM public.platform_sales_leads WHERE id = $1
      `, [apexLeadId])
      expect(rows.length).toBe(1)
      expect(rows[0].id).toBe(apexLeadId)
    })

    it('allows tenant B reading its own sales lead', async () => {
      const rows = await queryAsUser(cluster, STAR_OWNER, `
        SELECT id FROM public.platform_sales_leads WHERE id = $1
      `, [starLeadId])
      expect(rows.length).toBe(1)
      expect(rows[0].id).toBe(starLeadId)
    })

    it('allows platform admin to read both tenants sales leads', async () => {
      const rows = await queryAsUser(cluster, PLATFORM_ADMIN, `
        SELECT id FROM public.platform_sales_leads ORDER BY id
      `)
      expect(rows.length).toBe(2)
      const ids = rows.map((r) => r.id).sort()
      expect(ids).toEqual([apexLeadId, starLeadId].sort())
    })

    it('denies cross-organization visit insert at SQL level (composite store FK)', async () => {
      // Apex org inserting a visit at a Star store must violate the composite FK.
      await expect(cluster.query(`
        INSERT INTO public.platform_visits (organization_id, store_id, visited_by, purpose)
        VALUES ($1, $2, $3, 'Cross-tenant visit')
      `, [APEX_ORG, STAR_STORE_CTR, APEX_OWNER])).rejects.toMatchObject({ code: '23503' })
    })
  })

  describe('least-privilege grants (trusted RPCs only)', () => {
    it('revokes direct DML from authenticated on sensitive tables', async () => {
      await expect(queryAsUser(cluster, APEX_OWNER, `
        INSERT INTO public.platform_sales_leads (organization_id, contact_name)
        VALUES ($1, 'direct insert attempt')
      `, [APEX_ORG])).rejects.toMatchObject({ code: '42501' })

      await expect(queryAsUser(cluster, APEX_OWNER, `
        UPDATE public.platform_sales_leads SET contact_name = 'tampered'
        WHERE id = $1
      `, [apexLeadId])).rejects.toMatchObject({ code: '42501' })

      await expect(queryAsUser(cluster, APEX_OWNER, `
        DELETE FROM public.platform_sales_leads WHERE id = $1
      `, [apexLeadId])).rejects.toMatchObject({ code: '42501' })
    })

    it('allows write through the trusted RPC and persists the row', async () => {
      const before = await queryAsUser(cluster, APEX_OWNER, `
        SELECT count(*) AS n FROM public.platform_sales_leads WHERE organization_id = $1
      `, [APEX_ORG])
      const beforeCount = Number(before[0].n)

      await queryAsUser(cluster, APEX_OWNER, `
        SELECT public.create_platform_sales_lead(
          $1, $2, 'RPC Lead', '+917777777777', 'rpc@example.com', 'grocery', 'walkin', 'rpc notes'
        )
      `, [APEX_ORG, APEX_STORE_DT])

      const after = await queryAsUser(cluster, APEX_OWNER, `
        SELECT count(*) AS n FROM public.platform_sales_leads WHERE organization_id = $1
      `, [APEX_ORG])
      expect(Number(after[0].n)).toBe(beforeCount + 1)
    })
  })
})
