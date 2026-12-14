import { describe, expect, it } from 'vitest'
import { attachCurrentPlanVersions, calculatePlanTax, type SubscriptionPlan, type SubscriptionPlanVersion } from './planService'

describe('subscription plan pricing', () => {
  it('calculates the official Startup annual tax and total exactly', () => {
    expect(calculatePlanTax(5988, 18, 'exclusive')).toEqual({
      taxableAmount: 5988,
      gstAmount: 1077.84,
      totalAmount: 7065.84,
    })
  })

  it('extracts tax included in an inclusive configured price', () => {
    expect(calculatePlanTax(118, 18, 'inclusive')).toEqual({
      taxableAmount: 100,
      gstAmount: 18,
      totalAmount: 118,
    })
  })

  it('treats an unconfigured tax rate as zero without changing taxable value', () => {
    expect(calculatePlanTax(2500, null, 'exclusive')).toEqual({
      taxableAmount: 2500,
      gstAmount: 0,
      totalAmount: 2500,
    })
  })

  it('attaches the exact current plan version even when historical rows are returned first', () => {
    const plan: Omit<SubscriptionPlan, 'version'> = {
      plan_id: 'professional', name: 'Professional', description: '', is_active: true,
      display_order: 30, current_version: 2,
    }
    const makeVersion = (version: number, annualAmount: number): SubscriptionPlanVersion => ({
      plan_id: 'professional', version, monthly_equivalent_amount: annualAmount / 12,
      annual_base_amount: annualAmount, monthly_checkout_amount: null, currency: 'INR',
      gst_rate: 18, gst_treatment: 'exclusive', billing_interval: 'annual',
      minimum_commitment_months: 12, monthly_checkout_enabled: false, included_applications: [],
      feature_entitlements: {}, usage_limits: {}, storage_limit_bytes: null, user_limit: null,
      workspace_limit: null, api_limit: null, support_level: 'standard', trial_eligible: true,
      custom_pricing: false,
    })
    const oldVersion = makeVersion(1, 12000)
    const currentVersion = makeVersion(2, 18000)
    const catalog = attachCurrentPlanVersions([plan], [oldVersion, currentVersion])

    expect(catalog[0].version.version).toBe(2)
    expect(catalog[0].version.annual_base_amount).toBe(18000)
  })
})
