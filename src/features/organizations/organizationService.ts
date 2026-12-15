import { supabase } from '../../lib/supabase'
import type { CreateOrgWithStoreParams, CreateOrgWithStoreResult, Organization, OrganizationMembership } from '../../types/database'

export const organizationService = {
  async getMyOrganizations(): Promise<Organization[]> {
    const { data, error } = await supabase
      .from('organizations')
      .select('*')
      .order('name')
    if (error) throw error
    return data || []
  },

  async getMyMemberships(): Promise<OrganizationMembership[]> {
    const { data, error } = await supabase
      .from('organization_memberships')
      .select('*')
    if (error) throw error
    return data || []
  },

  async createOrganizationWithStore(params: CreateOrgWithStoreParams): Promise<CreateOrgWithStoreResult> {
    const { data, error } = await supabase.rpc('create_organization_with_store', {
      p_org_name: params.orgName,
      p_org_slug: params.orgSlug,
      p_store_name: params.storeName,
      p_store_code: params.storeCode,
      p_store_address: params.storeAddress || null,
      p_store_phone: params.storePhone || null,
    })
    if (error) throw error
    return data as CreateOrgWithStoreResult
  },

  async completeBusinessOnboarding(params: {
    organizationId: string
    storeId: string
    shopName: string
    legalName: string
    email: string
    phone: string
    gstin: string
    address: string
    city: string
    pincode: string
    state: string
    stateCode: string
    invoicePrefix: string
    gstRegistered: boolean
    paymentMethods: string[]
    discoverySource: string
  }): Promise<void> {
    const { error } = await supabase.rpc('complete_business_onboarding_with_discovery_source', {
      p_organization_id: params.organizationId,
      p_store_id: params.storeId,
      p_shop_name: params.shopName,
      p_legal_name: params.legalName,
      p_contact_email: params.email,
      p_contact_phone: params.phone,
      p_gstin: params.gstin,
      p_address_line: params.address,
      p_city: params.city,
      p_pincode: params.pincode,
      p_state_name: params.state,
      p_state_code: params.stateCode,
      p_invoice_prefix: params.invoicePrefix,
      p_gst_registered: params.gstRegistered,
      p_payment_methods: params.paymentMethods,
      p_discovery_source: params.discoverySource,
    })
    if (error) throw error
  },
}
