import { supabase } from '../../lib/supabase'

export type OrganizationSubscription = {
  organization_id: string
  status: 'trialing' | 'active' | 'pending_review' | 'expired'
  trial_started_at: string
  trial_ends_at: string
  paid_through: string | null
}

export const subscriptionService = {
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
