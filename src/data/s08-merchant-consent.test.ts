/**
 * S08 (P13/E15) — Versioned merchant disclosures and mandatory acceptance.
 *
 * Verifies the additive migration `20270110000004_s08_merchant_consent_disclosures.sql`
 * applies cleanly in an isolated PGlite test DB (full migration chain) and that:
 *  - merchant disclosure versions can be recorded and read,
 *  - merchant consent acceptance is recorded server-side (actor, timestamp, hash),
 *  - consent is idempotent per (organization, disclosure),
 *  - RLS default-deny: tenant A cannot read tenant B's agreements,
 *  - direct DML on disclosure/agreement tables is rejected (42501),
 *  - non-consenting organization has no agreement on record.
 *
 * Prices/entitlements from S07 are not modified here.
 */

import { describe, it, expect, beforeAll, afterAll, aroundEach } from 'vitest'
import type { PGlite, Transaction } from '@electric-sql/pglite'
import { createTestDb, withTestIdentity } from './testDb'

const APEX_OWNER = '00000000-0000-0000-0000-000000000001'
const APEX_STAFF1 = '00000000-0000-0000-0000-000000000003'
const APEX_ORG = '10000000-0000-0000-0000-000000000001'
const TENANT_B_OWNER = '00000000-0000-0000-0000-000000000006'
const TENANT_B_ORG = '20000000-0000-0000-0000-000000000001'
const PLATFORM_ADMIN = '00000000-0000-0000-0000-000000000009'

describe('S08 — merchant disclosures and mandatory consent', () => {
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

  describe('migration applies cleanly (full chain)', () => {
    it('creates merchant_disclosure_versions and merchant_agreements tables', async () => {
      const rows = await asUser<{ tablename: string }>(APEX_OWNER, `
        SELECT tablename FROM pg_tables
        WHERE schemaname = 'public'
          AND tablename IN ('merchant_disclosure_versions', 'merchant_agreements')
        ORDER BY tablename
      `)
      expect(rows.map(r => r.tablename)).toEqual([
        'merchant_agreements', 'merchant_disclosure_versions',
      ])
    })

    it('RLS is enabled on both tables', async () => {
      const rows = await asUser<{ relname: string; relrowsecurity: boolean }>(APEX_OWNER, `
        SELECT relname, relrowsecurity FROM pg_class
        WHERE relname IN ('merchant_disclosure_versions', 'merchant_agreements')
        ORDER BY relname
      `)
      expect(rows.every(r => r.relrowsecurity)).toBe(true)
    })
  })

  describe('disclosure versions and consent recording', () => {
    async function publishDisclosure() {
      const rows = await asUser<{ publish_merchant_disclosure: string }>(PLATFORM_ADMIN, `
        SELECT public.publish_merchant_disclosure(
          $1::text, $2::integer, $3::text, $4::text, $5::text, $6::text, $7::text
        ) AS publish_merchant_disclosure
      `, ['essential', 1, 'sha256:abc123', 'https://terms.example',
        'https://privacy.example', 'https://refund.example', 'https://renewal.example'])
      expect(rows.length).toBe(1)
      expect(rows[0].publish_merchant_disclosure).toBeTruthy()
      return rows[0].publish_merchant_disclosure
    }

    it('platform owner can publish a disclosure version', async () => {
      const disclosureId = await publishDisclosure()
      expect(disclosureId).toBeTruthy()
    })

    it('record_merchant_consent records acceptance server-side', async () => {
      const disclosureId = await publishDisclosure()
      const rows = await asUser<{ record_merchant_consent: string }>(APEX_OWNER, `
        SELECT public.record_merchant_consent($1::uuid, $2::uuid, $3::text)
          AS record_merchant_consent
      `, [APEX_ORG, disclosureId, 'sha256:accept1'])
      expect(rows.length).toBe(1)
      expect(rows[0].record_merchant_consent).toBeTruthy()
    })

    it('get_merchant_consent_state returns the recorded acceptance', async () => {
      const disclosureId = await publishDisclosure()
      await asUser(APEX_OWNER, `
        SELECT public.record_merchant_consent($1::uuid, $2::uuid, $3::text)
      `, [APEX_ORG, disclosureId, 'sha256:accept1'])
      const rows = await asUser<any>(APEX_OWNER, `
        SELECT * FROM public.get_merchant_consent_state($1::uuid)
      `, [APEX_ORG])
      expect(rows.length).toBe(1)
      expect(rows[0].disclosure_id).toBe(disclosureId)
      expect(rows[0].acceptance_hash).toBe('sha256:accept1')
      expect(rows[0].accepted_by).toBe(APEX_OWNER)
    })

    it('consent is idempotent per (organization, disclosure)', async () => {
      const disclosureId = await publishDisclosure()
      // First consent: count goes 0 -> 1.
      await asUser(APEX_OWNER, `
        SELECT public.record_merchant_consent($1::uuid, $2::uuid, $3::text)
      `, [APEX_ORG, disclosureId, 'sha256:accept1'])
      const afterFirst = await asUser<any>(APEX_OWNER, `
        SELECT count(*)::text AS cnt FROM public.merchant_agreements
        WHERE organization_id = $1::uuid AND disclosure_id = $2::uuid
      `, [APEX_ORG, disclosureId])
      expect(Number(afterFirst[0].cnt)).toBe(1)

      // Repeated consent on same (org, disclosure): count stays 1 (upsert).
      await asUser(APEX_OWNER, `
        SELECT public.record_merchant_consent($1::uuid, $2::uuid, $3::text)
      `, [APEX_ORG, disclosureId, 'sha256:accept1'])
      const afterSecond = await asUser<any>(APEX_OWNER, `
        SELECT count(*)::text AS cnt FROM public.merchant_agreements
        WHERE organization_id = $1::uuid AND disclosure_id = $2::uuid
      `, [APEX_ORG, disclosureId])
      expect(Number(afterSecond[0].cnt)).toBe(1)
    })

    it('tenant B cannot read tenant A agreements (RLS isolation)', async () => {
      const disclosureId = await publishDisclosure()
      await asUser(APEX_OWNER, `
        SELECT public.record_merchant_consent($1::uuid, $2::uuid, $3::text)
      `, [APEX_ORG, disclosureId, 'sha256:accept1'])
      const rows = await asUser<any>(TENANT_B_OWNER, `
        SELECT * FROM public.get_merchant_consent_state($1::uuid)
      `, [TENANT_B_ORG])
      expect(rows.length).toBe(0)
    })
  })

  describe('access control', () => {
    it('direct INSERT on merchant_disclosure_versions is rejected (42501)', async () => {
      await expect(asUser(APEX_OWNER, `
        INSERT INTO public.merchant_disclosure_versions(
          version, plan_id, plan_version, disclosure_hash, is_current
        ) VALUES (2, 'essential', 1, 'sha256:x', true)
      `)).rejects.toMatchObject({ code: '42501' })
    })

    it('direct UPDATE on merchant_agreements is rejected (42501)', async () => {
      await expect(asUser(APEX_OWNER, `
        UPDATE public.merchant_agreements SET acceptance_hash = 'tampered'
      `)).rejects.toMatchObject({ code: '42501' })
    })

    it('non-member staff cannot record consent for another tenant', async () => {
      await expect(asUser(APEX_STAFF1, `
        SELECT public.record_merchant_consent($1::uuid, $2::uuid, $3::text)
      `, [TENANT_B_ORG, '00000000-0000-0000-0000-000000000000', 'sha256:x']))
        .rejects.toMatchObject({ code: '42501' })
    })
  })

  describe('get_merchant_consent_state tenant guard', () => {
    async function publishDisclosure() {
      const rows = await asUser<{ publish_merchant_disclosure: string }>(PLATFORM_ADMIN, `
        SELECT public.publish_merchant_disclosure(
          $1::text, $2::integer, $3::text, $4::text, $5::text, $6::text, $7::text
        ) AS publish_merchant_disclosure
      `, ['essential', 1, 'sha256:guard1', 'https://terms.example',
        'https://privacy.example', 'https://refund.example', 'https://renewal.example'])
      return rows[0].publish_merchant_disclosure
    }

    it('outsider org owner cannot read another tenant consent state (42501)', async () => {
      const disclosureId = await publishDisclosure()
      await asUser(APEX_OWNER, `
        SELECT public.record_merchant_consent($1::uuid, $2::uuid, $3::text)
      `, [APEX_ORG, disclosureId, 'sha256:accept1'])
      await expect(asUser<any>(TENANT_B_OWNER, `
        SELECT * FROM public.get_merchant_consent_state($1::uuid)
      `, [APEX_ORG])).rejects.toMatchObject({ code: '42501' })
    })

    it('deactivated user cannot read consent state (42501)', async () => {
      const disclosureId = await publishDisclosure()
      await asUser(APEX_OWNER, `
        SELECT public.record_merchant_consent($1::uuid, $2::uuid, $3::text)
      `, [APEX_ORG, disclosureId, 'sha256:accept1'])
      await expect(asUser<any>('00000000-0000-0000-0000-000000000005', `
        SELECT * FROM public.get_merchant_consent_state($1::uuid)
      `, [APEX_ORG])).rejects.toMatchObject({ code: '42501' })
    })

    it('active owner can read own org consent state', async () => {
      const disclosureId = await publishDisclosure()
      await asUser(APEX_OWNER, `
        SELECT public.record_merchant_consent($1::uuid, $2::uuid, $3::text)
      `, [APEX_ORG, disclosureId, 'sha256:accept1'])
      const rows = await asUser<any>(APEX_OWNER, `
        SELECT * FROM public.get_merchant_consent_state($1::uuid)
      `, [APEX_ORG])
      expect(rows.length).toBe(1)
      expect(rows[0].disclosure_id).toBe(disclosureId)
    })

    it('platform admin can read any org consent state', async () => {
      const disclosureId = await publishDisclosure()
      await asUser(APEX_OWNER, `
        SELECT public.record_merchant_consent($1::uuid, $2::uuid, $3::text)
      `, [APEX_ORG, disclosureId, 'sha256:accept1'])
      const rows = await asUser<any>(PLATFORM_ADMIN, `
        SELECT * FROM public.get_merchant_consent_state($1::uuid)
      `, [APEX_ORG])
      expect(rows.length).toBe(1)
    })
  })

  describe('no consent on record for fresh organization', () => {
    it('get_merchant_consent_state returns empty when no acceptance recorded', async () => {
      const rows = await asUser<any>(TENANT_B_OWNER, `
        SELECT * FROM public.get_merchant_consent_state($1::uuid)
      `, [TENANT_B_ORG])
      expect(rows.length).toBe(0)
    })
  })

  describe('checkout consent enforcement', () => {
    async function publishEssentialDisclosure() {
      const rows = await asUser<{ publish_merchant_disclosure: string }>(PLATFORM_ADMIN, `
        SELECT public.publish_merchant_disclosure(
          $1::text, $2::integer, $3::text, $4::text, $5::text, $6::text, $7::text
        ) AS publish_merchant_disclosure
      `, ['essential', 1, 'sha256:chk1', 'https://terms.example',
        'https://privacy.example', 'https://refund.example', 'https://renewal.example'])
      return rows[0].publish_merchant_disclosure
    }

    it('denies checkout when no consent on record but disclosures published', async () => {
      await publishEssentialDisclosure()
      await expect(asUser<any>(APEX_OWNER, `
        SELECT public.create_subscription_checkout_order($1::uuid, $2::text, $3::integer, $4::uuid)
      `, [APEX_ORG, 'essential', 1, '00000000-0000-0000-0000-000000000001']))
        .rejects.toMatchObject({ code: '42501' })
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
  })
})
