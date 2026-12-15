import { supabase } from '../../lib/supabase'
import type { CustomerRecord } from '../../types/database'

export type SaveCustomerInput = {
  organizationId: string
  storeId: string
  name: string
  phone: string
  email: string
  address: string
  stateCode: string
  gstin: string
}

const customerColumns = 'id, organization_id, store_id, name, phone, email, address, state_code, gstin, created_at, updated_at'

export const customerService = {
  async listForStore(organizationId: string, storeId: string): Promise<CustomerRecord[]> {
    const { data, error } = await supabase
      .from('customers')
      .select(customerColumns)
      .eq('organization_id', organizationId)
      .or(`store_id.eq.${storeId},store_id.is.null`)
      .order('name')
    if (error) throw error
    return (data || []) as unknown as CustomerRecord[]
  },

  async createForStore(input: SaveCustomerInput): Promise<CustomerRecord> {
    const { data, error } = await supabase
      .from('customers')
      .insert({
        organization_id: input.organizationId,
        store_id: input.storeId,
        name: input.name.trim(),
        phone: input.phone.trim(),
        email: input.email.trim(),
        address: input.address.trim(),
        state_code: input.stateCode.trim(),
        gstin: input.gstin.trim().toUpperCase(),
      })
      .select(customerColumns)
      .single()
    if (error) throw error
    return data as unknown as CustomerRecord
  },

  async updateForStore(customerId: string, input: SaveCustomerInput): Promise<CustomerRecord> {
    const { data, error } = await supabase
      .from('customers')
      .update({
        store_id: input.storeId,
        name: input.name.trim(),
        phone: input.phone.trim(),
        email: input.email.trim(),
        address: input.address.trim(),
        state_code: input.stateCode.trim(),
        gstin: input.gstin.trim().toUpperCase(),
      })
      .eq('organization_id', input.organizationId)
      .eq('id', customerId)
      .select(customerColumns)
      .single()
    if (error) throw error
    return data as unknown as CustomerRecord
  },
}
