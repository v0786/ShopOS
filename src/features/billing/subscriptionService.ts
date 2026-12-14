import { supabase } from '../../lib/supabase'

export type WorkspacePlanState = {
  organization_id: string
  plan_id: string
  plan_version: number
  status: string
  billing_interval: string
  current_period_start: string | null
  created_at: string
  current_period_end: string | null
  trial_ends_at: string | null
  grace_period_ends_at: string | null
  renewal_at: string | null
  cancel_at_period_end: boolean
}

export type OrganizationSubscription = {
  organization_id: string
  status: 'trialing' | 'active' | 'pending_review' | 'expired'
  trial_started_at: string
  trial_ends_at: string
  paid_through: string | null
}

export const subscriptionService = {
  async getWorkspacePlan(organizationId: string): Promise<WorkspacePlanState | null> {
    const { data, error } = await supabase.from('workspace_subscriptions')
      .select('organization_id,plan_id,plan_version,status,billing_interval,current_period_start,current_period_end,trial_ends_at,grace_period_ends_at,renewal_at,cancel_at_period_end,created_at')
      .eq('organization_id', organizationId).maybeSingle()
    if (error) throw error
    return data as WorkspacePlanState | null
  },

  async getBillingHistory(organizationId: string) {
    const [invoices, payments, usage, attempts] = await Promise.all([
      supabase.from('subscription_invoices').select('id,invoice_number,status,currency,taxable_amount,cgst_amount,sgst_amount,igst_amount,total_amount,issued_at,paid_at,buyer_snapshot,line_snapshot').eq('organization_id', organizationId).order('issued_at', { ascending: false }),
      supabase.from('subscription_payments').select('id,invoice_id,provider_payment_id,amount_paise,amount_refunded_paise,status,method,captured_at').eq('organization_id', organizationId).order('captured_at', { ascending: false }),
      supabase.from('workspace_usage_events').select('metric,quantity,period_start').eq('organization_id', organizationId).order('period_start', { ascending: false }).limit(250),
      supabase.from('subscription_payment_attempts').select('id,plan_id,status,amount_paise,created_at,provider_order_id').eq('organization_id', organizationId).in('status', ['creating_order','created','authorized','creation_unknown']).order('created_at', { ascending: false }),
    ])
    if (invoices.error) throw invoices.error
    if (payments.error) throw payments.error
    if (usage.error) throw usage.error
    if (attempts.error) throw attempts.error
    return { invoices: invoices.data ?? [], payments: payments.data ?? [], usage: usage.data ?? [], attempts: attempts.data ?? [] }
  },

  async getAccounts() {
    const { data, error } = await supabase.rpc('get_my_business_workspaces')
    if (error) throw error
    return (data ?? []) as Array<{ account_id: string; account_name: string; organization_id: string; workspace_name: string; role: string }>
  },

  async createWorkspace(input: { accountId: string; name: string; slug: string; storeName: string; storeCode: string }) {
    const { data, error } = await supabase.rpc('create_workspace_under_account', {
      p_account_id: input.accountId,
      p_workspace_name: input.name,
      p_workspace_slug: input.slug,
      p_store_name: input.storeName,
      p_store_code: input.storeCode,
      p_store_address: null,
      p_store_phone: null,
    })
    if (error) throw error
    return data as { organization_id: string; store_id: string; account_id: string }
  },

  async invokeCheckout(organizationId: string, planId: string, promotionCode = '') {
    const storageKey = `ubos-checkout:${organizationId}:${planId}`
    const idempotencyKey = sessionStorage.getItem(storageKey) || crypto.randomUUID()
    sessionStorage.setItem(storageKey, idempotencyKey)
    const { data, error } = await supabase.functions.invoke('create-subscription-order', {
      body: { organization_id: organizationId, plan_id: planId, billing_interval: 'annual', idempotency_key: idempotencyKey, promotion_code: promotionCode },
    })
    if (error) { sessionStorage.removeItem(storageKey); throw error }
    return data as { attempt_id: string; invoice_id: string; order_id: string; amount: number; currency: string; key_id: string }
  },

  async verifyCheckout(organizationId: string, attemptId: string, response: { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }) {
    const { data, error } = await supabase.functions.invoke('verify-subscription-payment', {
      body: { organization_id: organizationId, attempt_id: attemptId, ...response },
    })
    if (error) throw error
    if (data?.status === 'paid') {
      for (const key of Object.keys(sessionStorage)) if (key.startsWith(`ubos-checkout:${organizationId}:`)) sessionStorage.removeItem(key)
    }
    return data as { status: string; duplicate?: boolean }
  },

  async resumeCheckout(organizationId: string, attemptId: string) {
    const { data, error } = await supabase.functions.invoke('create-subscription-order', { body: { organization_id: organizationId, attempt_id: attemptId } })
    if (error) throw error
    return data as { attempt_id: string; invoice_id: string; order_id: string; amount: number; currency: string; key_id: string }
  },

  async getForOrganization(organizationId: string): Promise<OrganizationSubscription | null> {
    const { data, error } = await supabase
      .from('organization_subscriptions')
      .select('organization_id,status,trial_started_at,trial_ends_at,paid_through')
      .eq('organization_id', organizationId)
      .maybeSingle()
    if (error) throw error
    return data as OrganizationSubscription | null
  },
}
