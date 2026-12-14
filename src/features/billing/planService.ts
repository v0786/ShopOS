import { supabase } from '../../lib/supabase'

export type SubscriptionPlanVersion = {
  plan_id: string
  version: number
  monthly_equivalent_amount: number | null
  annual_base_amount: number | null
  monthly_checkout_amount: number | null
  currency: 'INR'
  gst_rate: number | null
  gst_treatment: 'exclusive' | 'inclusive'
  billing_interval: 'none' | 'annual' | 'contract'
  minimum_commitment_months: number
  monthly_checkout_enabled: boolean
  included_applications: string[]
  feature_entitlements: Record<string, string | boolean | number | object>
  usage_limits: Record<string, number | null>
  storage_limit_bytes: number | null
  user_limit: number | null
  workspace_limit: number | null
  api_limit: number | null
  support_level: string
  trial_eligible: boolean
  custom_pricing: boolean
}

export type SubscriptionPlan = {
  plan_id: string
  name: string
  description: string
  is_active: boolean
  display_order: number
  current_version: number
  version: SubscriptionPlanVersion
}

export type PlanPublication = Omit<SubscriptionPlanVersion, 'plan_id' | 'version' | 'currency'> & {
  plan_id: string
  name: string
  description: string
  is_active: boolean
  display_order: number
}

export function attachCurrentPlanVersions(
  plans: Omit<SubscriptionPlan, 'version'>[],
  versions: SubscriptionPlanVersion[],
): SubscriptionPlan[] {
  const versionsByKey = new Map(versions.map(version => [`${version.plan_id}:${version.version}`, version]))
  return plans.flatMap(plan => {
    const version = versionsByKey.get(`${plan.plan_id}:${plan.current_version}`)
    return version ? [{ ...plan, version }] : []
  })
}

export const subscriptionPlanService = {
  async getCatalog(): Promise<SubscriptionPlan[]> {
    const { data: planData, error: planError } = await supabase
      .from('subscription_plans')
      .select('plan_id,name,description,is_active,display_order,current_version')
      .order('display_order')
    if (planError) throw planError
    const plans = (planData ?? []) as Omit<SubscriptionPlan, 'version'>[]
    if (!plans.length) return []
    const { data: versionData, error: versionError } = await supabase
      .from('subscription_plan_versions')
      .select('plan_id,version,monthly_equivalent_amount,annual_base_amount,monthly_checkout_amount,currency,gst_rate,gst_treatment,billing_interval,minimum_commitment_months,monthly_checkout_enabled,included_applications,feature_entitlements,usage_limits,storage_limit_bytes,user_limit,workspace_limit,api_limit,support_level,trial_eligible,custom_pricing')
      .in('plan_id', plans.map(plan => plan.plan_id))
      .in('version', plans.map(plan => plan.current_version))
    if (versionError) throw versionError
    return attachCurrentPlanVersions(plans, (versionData ?? []) as SubscriptionPlanVersion[])
  },

  async publish(plan: PlanPublication): Promise<{ plan_id: string; version: number; is_active: boolean }> {
    const { data, error } = await supabase.rpc('publish_subscription_plan', { p_plan: plan })
    if (error) throw error
    return data as { plan_id: string; version: number; is_active: boolean }
  },

  async isPlatformAdmin(): Promise<boolean> {
    const { data: userResult, error: userError } = await supabase.auth.getUser()
    if (userError) throw userError
    if (!userResult.user) return false
    const { data, error } = await supabase
      .from('platform_admins')
      .select('user_id')
      .eq('user_id', userResult.user.id)
      .maybeSingle()
    if (error) throw error
    return Boolean(data)
  },
}

export function calculatePlanTax(baseAmount: number, gstRate: number | null, treatment: 'exclusive' | 'inclusive') {
  const rate = (gstRate ?? 0) / 100
  const taxableAmount = treatment === 'inclusive' && rate > 0 ? Math.round((baseAmount / (1 + rate)) * 100) / 100 : baseAmount
  const gstAmount = treatment === 'inclusive' ? Math.round((baseAmount - taxableAmount) * 100) / 100 : Math.round(taxableAmount * rate * 100) / 100
  return { taxableAmount, gstAmount, totalAmount: treatment === 'inclusive' ? baseAmount : Math.round((taxableAmount + gstAmount) * 100) / 100 }
}
