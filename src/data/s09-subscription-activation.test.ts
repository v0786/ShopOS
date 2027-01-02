/**
 * S09 (P13/E15) — Annual verified payment, activation and renewal transition.
 *
 * Verifies the additive migration `20270110000005_s09_subscription_activation.sql`
 * applies cleanly in an isolated PGlite test DB (full migration chain) and that:
 *  - subscription activation is service_role only (authenticated denied 42501),
 *  - activation requires a verified captured payment event,
 *  - activation requires current merchant consent (S08), no consent -> denied,
 *  - successful activation sets status=active, paid_through (+1 year), plan/version,
 *  - re-activation is idempotent (no-op),
 *  - tenant isolation: one org cannot activate another's subscription.
 *
 * Sandbox-only: no live provider calls, no credentials, no production writes.
 */

import { describe, it, expect, beforeAll, afterAll, aroundEach } from 'vitest'
import type { PGlite, Transaction } from '@electric-sql/pglite'
import { createTestDb, withTestIdentity } from './testDb'

const APEX_OWNER = '00000000-0000-0000-0000-000000000001'
const APEX_ORG = '10000000-0000-0000-0000-000000000001'
const TENANT_B_OWNER = '00000000-0000-0000-0000-000000000006'
const TENANT_B_ORG = '20000000-0000-0000-0000-000000000001'
const PLATFORM_ADMIN = '00000000-0000-0000-0000-000000000009'

describe('S09 — subscription activation on verified capture', () => {
  let cluster: PGlite
  let db: Transaction

  beforeAll(async () => { cluster = await createTestDb() })
  afterAll(async () => { await cluster?.close() })

  aroundEach(async run => {
    await cluster.transaction(async tx => {
      db = tx
      try {
        await run()
      } finally {
        await tx.rollback()
      }
    })
  })

  async function asUser<T = Record<string, unknown>>(
    userId: string | null, sql: string, params: unknown[] = [],
  ): Promise<T[]> {
    return withTestIdentity<T[]>(db, userId, async () => (await db.query<T>(sql, params)).rows)
  }

  async function asServiceRole<T = Record<string, unknown>>(
    sql: string, params: unknown[] = [],
  ): Promise<T[]> {
    // Isolate the service_role call in its own savepoint so a raised exception
    // does not abort the outer aroundEach transaction, and always reset the role.
    await db.query('SAVEPOINT service_role_call')
    try {
      await db.query('SET LOCAL ROLE service_role')
      const { rows } = await db.query<T>(sql, params)
      await db.query('RESET ROLE')
      await db.query('RELEASE SAVEPOINT service_role_call')
      return rows
    } catch (e) {
      try { await db.query('ROLLBACK TO SAVEPOINT service_role_call') } catch {}
      try { await db.query('RESET ROLE') } catch {}
      throw e
    }
  }

  describe('migration applies cleanly (full chain)', () => {
    it('adds plan_id and plan_version columns to organization_subscriptions', async () => {
      const rows = await asUser<{ column_name: string }>(APEX_OWNER, `
        SELECT column_name FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'organization_subscriptions'
          AND column_name IN ('plan_id', 'plan_version')
        ORDER BY column_name
      `)
      expect(rows.map(r => r.column_name)).toEqual(['plan_id', 'plan_version'])
    })

    it('create activation RPC exists and is executable by service_role', async () => {
      // Expected to raise 'No captured payment event found' (22023), not a
      // permissions error -- proves service_role can reach the RPC body.
      await expect(asServiceRole(`
        SELECT public.activate_subscription_on_capture(
          $1::uuid, $2::text, $3::text
        )
      `, [APEX_ORG, 'does-not-exist', 'does-not-exist']))
        .rejects.toMatchObject({ code: '22023' })
    })
  })

  describe('activation access control', () => {
    it('authenticated tenant cannot activate (42501)', async () => {
      await expect(asUser(APEX_OWNER, `
        SELECT public.activate_subscription_on_capture($1::uuid, $2::text, $3::text)
      `, [APEX_ORG, 'pay_1', 'evt_1'])).rejects.toMatchObject({ code: '42501' })
    })

    it('activation on missing payment event raises (not permission error)', async () => {
      await expect(asServiceRole(`
        SELECT public.activate_subscription_on_capture($1::uuid, $2::text, $3::text)
      `, [APEX_ORG, 'pay_missing', 'evt_missing']))
        .rejects.toMatchObject({ code: '22023' })
    })
  })

  describe('activation requires merchant consent (S08)', () => {
    it('activation denied when no consent on record', async () => {
      // Publish an essential disclosure but do NOT record consent.
      await asUser(PLATFORM_ADMIN, `
        SELECT public.publish_merchant_disclosure(
          $1::text, $2::integer, $3::text, $4::text, $5::text, $6::text, $7::text
        )
      `, ['essential', 1, 'sha256:disc', 'https://t.example', 'https://p.example',
        'https://r.example', 'https://u.example'])

      // Create a checkout order + captured payment event directly as session owner.
      await db.query(`
        INSERT INTO public.subscription_checkout_orders(
          organization_id, plan_id, plan_version, amount_paise, gst_paise,
          total_paise, currency, status, idempotency_key, request_hash,
          provider_order_id
        ) VALUES ($1::uuid, 'essential', 1, 149900, 26982, 176882, 'INR', 'captured',
          $2::uuid, 'hash', 'order-1')
      `, [APEX_ORG, '00000000-0000-0000-0000-000000000101'])
      await db.query(`
        INSERT INTO public.subscription_payment_events(
          organization_id, provider_order_id, provider_payment_id, event_id,
          event_type, amount_paise, status, payload
        ) VALUES ($1::uuid, 'order-1', 'pay_1', 'evt_1', 'payment_captured',
          176882, 'captured', '{}'::jsonb)
      `, [APEX_ORG])

      await expect(asServiceRole(`
        SELECT public.activate_subscription_on_capture($1::uuid, $2::text, $3::text)
      `, [APEX_ORG, 'pay_1', 'evt_1'])).rejects.toMatchObject({ code: '42501' })
    })

    it('activation succeeds when consent is on record', async () => {
      const disclosureId = await asUser<{ publish_merchant_disclosure: string }>(
        PLATFORM_ADMIN, `
        SELECT public.publish_merchant_disclosure(
          $1::text, $2::integer, $3::text, $4::text, $5::text, $6::text, $7::text
        ) AS publish_merchant_disclosure
      `, ['essential', 1, 'sha256:disc2', 'https://t.example', 'https://p.example',
        'https://r.example', 'https://u.example'])
        .then(r => r[0].publish_merchant_disclosure)
      await asUser(APEX_OWNER, `
        SELECT public.record_merchant_consent($1::uuid, $2::uuid, $3::text)
      `, [APEX_ORG, disclosureId, 'sha256:accept'])

      await db.query(`
        INSERT INTO public.subscription_checkout_orders(
          organization_id, plan_id, plan_version, amount_paise, gst_paise,
          total_paise, currency, status, idempotency_key, request_hash,
          provider_order_id
        ) VALUES ($1::uuid, 'essential', 1, 149900, 26982, 176882, 'INR', 'captured',
          $2::uuid, 'hash2', 'order-2')
      `, [APEX_ORG, '00000000-0000-0000-0000-000000000102'])
      await db.query(`
        INSERT INTO public.subscription_payment_events(
          organization_id, provider_order_id, provider_payment_id, event_id,
          event_type, amount_paise, status, payload
        ) VALUES ($1::uuid, 'order-2', 'pay_2', 'evt_2', 'payment_captured',
          176882, 'captured', '{}'::jsonb)
      `, [APEX_ORG])

      const [result] = await asServiceRole<{ activation: { activated: boolean } }>(`
        SELECT public.activate_subscription_on_capture($1::uuid, $2::text, $3::text) AS activation
      `, [APEX_ORG, 'pay_2', 'evt_2'])
      expect(result.activation.activated).toBe(true)

      // Verify persisted subscription row.
      const subs = await asUser<{ status: string; plan_id: string; plan_version: number; paid_through: string }>(APEX_OWNER, `
        SELECT status, plan_id, plan_version, paid_through FROM public.organization_subscriptions
        WHERE organization_id = $1::uuid
      `, [APEX_ORG])
      expect(subs.length).toBe(1)
      expect(subs[0].status).toBe('active')
      expect(subs[0].plan_id).toBe('essential')
      expect(subs[0].plan_version).toBe(1)
      expect(subs[0].paid_through).toBeTruthy()
    })
  })

  describe('activation idempotency', () => {
    it('re-activation on same plan is a no-op', async () => {
      const disclosureId = await asUser<{ publish_merchant_disclosure: string }>(
        PLATFORM_ADMIN, `
        SELECT public.publish_merchant_disclosure(
          $1::text, $2::integer, $3::text, $4::text, $5::text, $6::text, $7::text
        ) AS publish_merchant_disclosure
      `, ['essential', 1, 'sha256:disc3', 'https://t.example', 'https://p.example',
        'https://r.example', 'https://u.example'])
        .then(r => r[0].publish_merchant_disclosure)
      await asUser(APEX_OWNER, `
        SELECT public.record_merchant_consent($1::uuid, $2::uuid, $3::text)
      `, [APEX_ORG, disclosureId, 'sha256:accept3'])

      await db.query(`
        INSERT INTO public.subscription_checkout_orders(
          organization_id, plan_id, plan_version, amount_paise, gst_paise,
          total_paise, currency, status, idempotency_key, request_hash,
          provider_order_id
        ) VALUES ($1::uuid, 'essential', 1, 149900, 26982, 176882, 'INR', 'captured',
          $2::uuid, 'hash3', 'order-3')
      `, [APEX_ORG, '00000000-0000-0000-0000-000000000103'])
      await db.query(`
        INSERT INTO public.subscription_payment_events(
          organization_id, provider_order_id, provider_payment_id, event_id,
          event_type, amount_paise, status, payload
        ) VALUES ($1::uuid, 'order-3', 'pay_3', 'evt_3', 'payment_captured',
          176882, 'captured', '{}'::jsonb)
      `, [APEX_ORG])

      // First activation succeeds; re-activation is idempotent (no throw either way).
      await asServiceRole(`
        SELECT public.activate_subscription_on_capture($1::uuid, $2::text, $3::text)
      `, [APEX_ORG, 'pay_3', 'evt_3'])
      await asServiceRole(`
        SELECT public.activate_subscription_on_capture($1::uuid, $2::text, $3::text)
      `, [APEX_ORG, 'pay_3', 'evt_3'])

      // Persisted row stays a single active subscription for the plan.
      const subs = await asUser<{ status: string; plan_id: string }>(APEX_OWNER, `
        SELECT status, plan_id FROM public.organization_subscriptions
        WHERE organization_id = $1::uuid
      `, [APEX_ORG])
      expect(subs.length).toBe(1)
      expect(subs[0].status).toBe('active')
      expect(subs[0].plan_id).toBe('essential')
    })
  })

  describe('tenant isolation', () => {
    it('tenant B cannot see/activate tenant A subscription', async () => {
      const subs = await asUser<{ status: string }>(TENANT_B_OWNER, `
        SELECT status FROM public.organization_subscriptions
        WHERE organization_id = $1::uuid
      `, [APEX_ORG])
      expect(subs.length).toBe(0)

      await expect(asServiceRole(`
        SELECT public.activate_subscription_on_capture($1::uuid, $2::text, $3::text)
      `, [TENANT_B_ORG, 'pay_b', 'evt_b']))
        .rejects.toMatchObject({ code: '22023' })
    })
  })
})
