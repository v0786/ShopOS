/**
 * S07 (P13/E15) — New annual plan versions and industry entitlement registry.
 *
 * Verifies the additive migration `20270110000003_s07_plan_versions_entitlement_registry.sql`
 * applies cleanly in an isolated PGlite test DB (full migration chain) and that:
 *  - new annual plan versions exist with correct pre-GST paise amounts,
 *  - historic plans are preserved (no repricing),
 *  - six-industry feature entitlements / exclusions / limits exist per tier,
 *  - security and essential compliance are never paywalled,
 *  - non-admin cannot update plan versions (immutability).
 *
 * Prices are stored in rupees (numeric) and converted to paise server-side
 * (annual_base_amount * 100), never as floats.
 */

import { describe, it, expect, beforeAll, afterAll, aroundEach } from 'vitest'
import type { PGlite, Transaction } from '@electric-sql/pglite'
import { createTestDb, withTestIdentity } from './testDb'

const APEX_OWNER = '00000000-0000-0000-0000-000000000001'
const APEX_STAFF1 = '00000000-0000-0000-0000-000000000003'
const PLATFORM_ADMIN = '00000000-0000-0000-0000-000000000009'

// New annual tiers seeded by the S07 migration (paise pre-GST).
const ESSENTIAL_ANNUAL_PAISO = 149900n
const ADVANCE_ANNUAL_PAISO = 259900n
const ENTERPRISE_ANNUAL_PAISO = 499900n

// Historic Startup plan (preserved, no repricing).
const STARTUP_ANNUAL_PAISO = 598800n
const STARTUP_MONTHLY_EQUIV = 499

const GST_RATE = 18

describe('S07 — annual plan versions and industry entitlement registry', () => {
  let cluster: PGlite
  let db: Transaction

  beforeAll(async () => { cluster = await createTestDb() })
  afterAll(async () => { await cluster?.close() })

  // Fresh transaction per test; writes rolled back, schema/seed persist.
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

  /** Run SQL as a given test identity inside the current transaction. */
  async function asUser<T = Record<string, unknown>>(
    userId: string | null, sql: string, params: unknown[] = [],
  ): Promise<T[]> {
    return withTestIdentity<T[]>(db, userId, async () => (await db.query<T>(sql, params)).rows)
  }

  async function planVersion(planId: string) {
    const rows = await asUser<{
      annual_base_amount: string
      monthly_equivalent_amount: string
      billing_interval: string
      minimum_commitment_months: string
      gst_rate: string
      monthly_checkout_enabled: string
      trial_eligible: string
      custom_pricing: string
      support_level: string
      feature_entitlements: any
      usage_limits: any
    }>(APEX_OWNER, `
      SELECT v.annual_base_amount, v.monthly_equivalent_amount, v.billing_interval,
             v.minimum_commitment_months, v.gst_rate, v.monthly_checkout_enabled,
             v.trial_eligible, v.custom_pricing, v.support_level,
             v.feature_entitlements, v.usage_limits
      FROM public.subscription_plan_versions v
      JOIN public.subscription_plans p ON p.plan_id = v.plan_id
      WHERE p.plan_id = $1 AND v.version = p.current_version
    `, [planId])
    if (rows.length === 0) throw new Error(`plan version not found: ${planId}`)
    const row = rows[0]
    return {
      ...row,
      feature_entitlements: typeof row.feature_entitlements === 'string'
        ? JSON.parse(row.feature_entitlements)
        : row.feature_entitlements,
      usage_limits: typeof row.usage_limits === 'string'
        ? JSON.parse(row.usage_limits)
        : row.usage_limits,
    }
  }

  describe('migration applies cleanly (full chain)', () => {
    it('installs the new plan versions table rows for all three annual tiers', async () => {
      const rows = await asUser<{ plan_id: string; version: string }>(APEX_OWNER, `
        SELECT plan_id, version FROM public.subscription_plan_versions
        WHERE plan_id IN ('essential','advance','enterprise_annual')
        ORDER BY plan_id
      `)
      expect(rows.map(r => r.plan_id)).toEqual(expect.arrayContaining(['advance', 'essential', 'enterprise_annual']))
      expect(rows.every(r => Number(r.version) === 1)).toBe(true)
    })

    it('applies with deferred composite FK satisfied (plan -> version)', async () => {
      const rows = await asUser<{ plan_id: string; current_version: string }>(APEX_OWNER, `
        SELECT plan_id, current_version FROM public.subscription_plans
        WHERE plan_id IN ('essential','advance','enterprise_annual')
        ORDER BY plan_id
      `)
      expect(rows.map(r => r.plan_id)).toEqual(expect.arrayContaining(['advance', 'essential', 'enterprise_annual']))
      expect(rows.every(r => Number(r.current_version) === 1)).toBe(true)
    })

    it('applies with deferred composite FK satisfied (plan -> version)', async () => {
      const rows = await asUser<{ plan_id: string; current_version: string }>(APEX_OWNER, `
        SELECT plan_id, current_version FROM public.subscription_plans
        WHERE plan_id IN ('essential','advance','enterprise_annual')
        ORDER BY plan_id
      `)
      expect(rows.map(r => r.plan_id)).toEqual(expect.arrayContaining(['advance', 'essential', 'enterprise_annual']))
      expect(rows.every(r => Number(r.current_version) === 1)).toBe(true)
    })
  })

  describe('approved pricing (pre-GST paise, annual)', () => {
    it('Essential annual base is 1499.00 INR = 149900 paise', async () => {
      const v = await planVersion('essential')
      expect(Number(v.annual_base_amount)).toBe(1499)
      expect(BigInt(Math.round(Number(v.annual_base_amount) * 100))).toBe(ESSENTIAL_ANNUAL_PAISO)
    })

    it('Advance annual base is 2599.00 INR = 259900 paise', async () => {
      const v = await planVersion('advance')
      expect(Number(v.annual_base_amount)).toBe(2599)
      expect(BigInt(Math.round(Number(v.annual_base_amount) * 100))).toBe(ADVANCE_ANNUAL_PAISO)
    })

    it('Enterprise annual base is 4999.00 INR = 499900 paise', async () => {
      const v = await planVersion('enterprise_annual')
      expect(Number(v.annual_base_amount)).toBe(4999)
      expect(BigInt(Math.round(Number(v.annual_base_amount) * 100))).toBe(ENTERPRISE_ANNUAL_PAISO)
    })

    it('all new tiers are annual, 12-month commitment, 18% GST, no monthly checkout', async () => {
      for (const planId of ['essential', 'advance', 'enterprise_annual']) {
        const v = await planVersion(planId)
        expect(v.billing_interval).toBe('annual')
        expect(Number(v.minimum_commitment_months)).toBe(12)
        expect(Number(v.gst_rate)).toBe(GST_RATE)
        expect(v.monthly_checkout_enabled).toBe(false)
        expect(v.custom_pricing).toBe(false)
      }
    })
  })

  describe('historic plans preserved (no repricing)', () => {
    it('Startup plan retains ₹5,988 annual / ₹499 monthly equivalent', async () => {
      const v = await planVersion('startup')
      expect(Number(v.annual_base_amount)).toBe(5988)
      expect(BigInt(Math.round(Number(v.annual_base_amount) * 100))).toBe(STARTUP_ANNUAL_PAISO)
      expect(Number(v.monthly_equivalent_amount)).toBe(STARTUP_MONTHLY_EQUIV)
      expect(v.billing_interval).toBe('annual')
    })

    it('historic plans are not modified and new tiers are additive', async () => {
      const before = await asUser<{ plan_id: string }>(APEX_OWNER, `
        SELECT plan_id FROM public.subscription_plans ORDER BY plan_id
      `)
      const ids = before.map(r => r.plan_id)
      expect(ids).toContain('free')
      expect(ids).toContain('startup')
      expect(ids).toContain('professional')
      expect(ids).toContain('business')
      expect(ids).toContain('enterprise')
      expect(ids).toContain('essential')
      expect(ids).toContain('advance')
      expect(ids).toContain('enterprise_annual')
      // Startup annual amount untouched.
      const startup = await asUser<{ annual_base_amount: string }>(APEX_OWNER, `
        SELECT annual_base_amount FROM public.subscription_plan_versions v
        JOIN public.subscription_plans p ON p.plan_id = v.plan_id
        WHERE p.plan_id = 'startup' AND v.version = 1
      `)
      expect(Number(startup[0].annual_base_amount)).toBe(5988)
    })
  })

  describe('six-industry feature entitlements per tier', () => {
    const industryKeys = [
      'grocery.pos', 'mobile.serial_imei_tracking', 'restaurant.menu_modifiers',
      'clinic.patient_registration', 'salon.services_booking', 'pharmacy.medicine_catalogue',
    ]

    it('every tier entitles all six industries', async () => {
      for (const planId of ['essential', 'advance', 'enterprise_annual']) {
        const v = await planVersion(planId)
        for (const key of industryKeys) {
          expect(v.feature_entitlements?.[key]).toBeDefined()
        }
      }
    })

    it('Essential enables day-one operation, restricts advanced/growth features', async () => {
      const v = await planVersion('essential')
      const f = v.feature_entitlements
      expect(f['grocery.pos']).toBe('yes')
      expect(f['mobile.serial_imei_tracking']).toBe('yes')
      expect(f['restaurant.kot_kds']).toBe('yes')
      expect(f['clinic.patient_registration']).toBe('yes')
      expect(f['salon.services_booking']).toBe('yes')
      expect(f['pharmacy.prescription_gated_sale']).toBe('yes')
      // Advanced / growth features excluded on Essential.
      expect(f['grocery.advanced_reports']).toBe('no')
      expect(f['mobile.repair_job_cards']).toBe('no')
      expect(f['restaurant.qr_ordering']).toBe('no')
      expect(f['clinic.lab_orders']).toBe('no')
      expect(f['salon.commission_rules']).toBe('no')
      expect(f['pharmacy.cold_storage_logs']).toBe('no')
    })

    it('Advance adds automation and growth tooling over Essential', async () => {
      const advance = await planVersion('advance')
      const af = advance.feature_entitlements
      expect(af['grocery.wholesale_pricing']).toBe('yes')      // 'no' on Essential
      expect(af['grocery.local_delivery']).toBe('yes')          // 'no' on Essential
      expect(af['mobile.warranty_management']).toBe('yes')      // 'limited' on Essential
      expect(af['restaurant.qr_ordering']).toBe('yes')          // 'no' on Essential
      expect(af['clinic.lab_orders']).toBe('limited')           // 'no' on Essential
      expect(af['salon.packages_membership']).toBe('yes')       // 'limited' on Essential
      // Advance still limits some enterprise-grade features.
      expect(af['clinic.telemedicine']).toBe('no')
      expect(af['pharmacy.batch_recall']).toBe('no')
    })

    it('Enterprise unlocks industry features across all six industries', async () => {
      const v = await planVersion('enterprise_annual')
      const f = v.feature_entitlements
      for (const key of industryKeys) {
        expect(['yes', 'custom']).toContain(f[key])
      }
      expect(f['grocery.auto_reorder']).toBe('yes')
      expect(f['mobile.financing_emi_tracking']).toBe('yes')
      expect(f['restaurant.recipe_costing']).toBe('yes')
      expect(f['clinic.telemedicine']).toBe('yes')
      expect(f['salon.commission_rules']).toBe('yes')
      expect(f['pharmacy.cold_storage_logs']).toBe('yes')
      expect(f['pharmacy.batch_recall']).toBe('yes')
    })
  })

  describe('security and essential compliance never paywalled', () => {
    const neverPaywalled = [
      'security.data_access',
      'security.audit_log',
      'security.tenant_isolation',
      'compliance.gst_invoicing',
      'compliance.tax_settings',
      'core.dashboard',
      'core.receipts',
      'stock.batch_expiry',
    ]

    it('never-paywalled features are enabled on every tier', async () => {
      for (const planId of ['essential', 'advance', 'enterprise_annual']) {
        const v = await planVersion(planId)
        const f = v.feature_entitlements
        for (const key of neverPaywalled) {
          expect(f[key]).toBe('yes')
        }
      }
    })

    it('usage limits scale by tier', async () => {
      const essential = (await planVersion('essential')).usage_limits
      const advance = (await planVersion('advance')).usage_limits
      const enterprise = (await planVersion('enterprise_annual')).usage_limits
      expect(Number(essential.users)).toBe(3)
      expect(Number(essential.workspaces)).toBe(1)
      expect(Number(advance.users)).toBe(10)
      expect(Number(advance.workspaces)).toBe(3)
      expect(enterprise.users).toBeNull()
      expect(enterprise.workspaces).toBeNull()
    })
  })

  describe('plan version immutability and access', () => {
    it('non-admin cannot update a posted plan version (42501)', async () => {
      await expect(asUser(APEX_STAFF1, `
        UPDATE public.subscription_plan_versions
        SET annual_base_amount = 99999
        WHERE plan_id = 'essential' AND version = 1
      `)).rejects.toMatchObject({ code: '42501' })
    })

    it('anon can read active plans (public read)', async () => {
      const rows = await asUser(null, `
        SELECT plan_id FROM public.subscription_plans
        WHERE is_active = true ORDER BY display_order
      `)
      const ids = rows.map(r => r.plan_id)
      expect(ids).toContain('essential')
      expect(ids).toContain('advance')
      expect(ids).toContain('enterprise_annual')
      expect(ids).toContain('startup')
    })

    it('platform admin can read plan versions', async () => {
      const rows = await asUser(PLATFORM_ADMIN, `
        SELECT count(*)::text AS cnt FROM public.subscription_plan_versions
        WHERE plan_id IN ('essential','advance','enterprise_annual')
      `)
      expect(Number(rows[0].cnt)).toBe(3)
    })
  })
})
