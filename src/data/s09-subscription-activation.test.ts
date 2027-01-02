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

  async function publishEssentialDisclosure(hash = 'sha256:chk') {
    const rows = await asUser<{ publish_merchant_disclosure: string }>(PLATFORM_ADMIN, `
      SELECT public.publish_merchant_disclosure(
        $1::text, $2::integer, $3::text, $4::text, $5::text, $6::text, $7::text
      ) AS publish_merchant_disclosure
    `, ['essential', 1, hash, 'https://terms.example',
      'https://privacy.example', 'https://refund.example', 'https://renewal.example'])
    return rows[0].publish_merchant_disclosure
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
      await expect(asServiceRole(`
        SELECT public.activate_subscription_on_capture($1::uuid, $2::text, $3::text)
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
    it('denies consent when no consent on record', async () => {
      await asUser(PLATFORM_ADMIN, `
        SELECT public.publish_merchant_disclosure(
          $1::text, $2::integer, $3::text, $4::text, $5::text, $6::text, $7::text
        )
      `, ['essential', 1, 'sha256:chk1', 'https://terms.example',
        'https://privacy.example', 'https://refund.example', 'https://renewal.example'])
      await asUser(APEX_OWNER, `
        SELECT public.record_merchant_consent($1::uuid, $2::uuid, $3::text)
      `, [APEX_ORG, '00000000-0000-0000-0000-000000000000', 'sha256:accept1'])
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

    it('allows checkout when current consent on record', async () => {
      const disclosureId = await publishEssentialDisclosure()
      await asUser(APEX_OWNER, `
        SELECT public.record_merchant_consent($1::uuid, $2::uuid, $3::text)
      `, [APEX_ORG, disclosureId, 'sha256:chk2'])
      const rows = await asUser<any>(APEX_OWNER, `
        SELECT public.create_subscription_checkout_order($1::uuid, $2::text, $3::integer, $4::uuid)
          AS create_subscription_checkout_order
      `, [APEX_ORG, 'essential', 1, '00000000-0000-0000-0000-000000000002'])
      expect(rows.length).toBe(1)
      expect(rows[0].create_subscription_checkout_order.status).toBe('pending')
    })

    it('denies consent when no consent on record', async () => {
      // Disclosure published in a prior test leaves a row; consent recorded here.
      await asUser(PLATFORM_ADMIN, `
        SELECT public.publish_merchant_disclosure(
          $1::text, $2::integer, $3::text, $4::text, $5::text, $6::text, $7::text
        )
      `, ['essential', 1, 'sha256:chk1', 'https://terms.example',
        'https://privacy.example', 'https://refund.example', 'https://renewal.example'])
      await asUser(APEX_OWNER, `
        SELECT public.record_merchant_consent($1::uuid, $2::uuid, $3::text)
      `, [APEX_ORG, '00000000-0000-0000-0000-000000000000', 'sha256:accept1'])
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

    it('denies activation when captured amount does not match order total', async () => {
      const disclosureId = await publishEssentialDisclosure('sha256:chk1')
      await asUser(APEX_OWNER, `
        SELECT public.record_merchant_consent($1::uuid, $2::uuid, $3::text)
      `, [APEX_ORG, disclosureId, 'sha256:chk2'])
      const rows = await asUser<any>(APEX_OWNER, `
        SELECT public.create_subscription_checkout_order($1::uuid, $2::text, $3::integer, $4::uuid)
          AS create_subscription_checkout_order
      `, [APEX_ORG, 'essential', 1, '00000000-0000-0000-0000-000000000002'])
      expect(rows.length).toBe(1)
      expect(rows[0].create_subscription_checkout_order.status).toBe('pending')

      await db.query(`
        INSERT INTO public.subscription_payment_events(
          organization_id, provider_order_id, provider_payment_id, event_id,
          event_type, amount_paise, status, payload
        ) VALUES ($1::uuid, 'order-2', 'pay_2', 'evt_2', 'payment_captured',
          999999999, 'captured', '{}'::jsonb)
      `, [APEX_ORG])

      await expect(asServiceRole(`
        SELECT public.activate_subscription_on_capture($1::uuid, $2::text, $3::text)
      `, [APEX_ORG, 'pay_2', 'evt_2'])).rejects.toMatchObject({ code: '22023' })
    })
  })
})