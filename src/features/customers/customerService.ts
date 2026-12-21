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

export type CustomerLedgerEntry = {
  id: string
  organization_id: string
  store_id: string
  customer_id: string
  entry_type: 'sale' | 'payment' | 'adjustment' | 'refund' | 'credit'
  source_type: string
  source_id: string
  amount: number
  reference: string
  idempotency_key: string | null
  request_hash: string | null
  created_by: string | null
  created_at: string
}

export type CustomerLedgerInput = {
  organizationId: string
  storeId: string
  customerId: string
  entryType: CustomerLedgerEntry['entry_type']
  sourceType: string
  sourceId: string
  amount: number
  reference?: string
  idempotencyKey: string
}

const customerColumns = 'id, organization_id, store_id, name, phone, email, address, state_code, gstin, created_at, updated_at'

const ledgerColumns = 'id, organization_id, store_id, customer_id, entry_type, source_type, source_id, amount, reference, idempotency_key, request_hash, created_by, created_at'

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

  async listCustomerLedger(
    organizationId: string,
    storeId: string,
    customerId?: string | null
  ): Promise<CustomerLedgerEntry[]> {
    let query = supabase
      .from('customer_ledger_entries')
      .select(ledgerColumns)
      .eq('organization_id', organizationId)
      .eq('store_id', storeId)
      .order('created_at', { ascending: false })
      .limit(500)
    if (customerId) query = query.eq('customer_id', customerId)
    const { data, error } = await query
    if (error) throw error
    return (data || []).map(row => ({
      ...row,
      amount: Number(row.amount),
    })) as unknown as CustomerLedgerEntry[]
  },

  async getCustomerBalance(
    organizationId: string,
    storeId: string,
    customerId: string
  ): Promise<{ outstanding_balance: number; total_sales: number; total_payments: number }> {
    const { data, error } = await supabase
      .from('customer_ledger_entries')
      .select('entry_type, amount')
      .eq('organization_id', organizationId)
      .eq('store_id', storeId)
      .eq('customer_id', customerId)
    if (error) throw error
    const rows = (data || []) as Array<{ entry_type: string; amount: number }>
    let totalSales = 0
    let totalPayments = 0
    for (const row of rows) {
      const amount = Number(row.amount)
      if (row.entry_type === 'sale') totalSales += amount
      else if (row.entry_type === 'payment') totalPayments += amount
    }
    return {
      outstanding_balance: totalSales - totalPayments,
      total_sales: totalSales,
      total_payments: totalPayments,
    }
  },

  async recordCustomerLedgerEntry(input: CustomerLedgerInput): Promise<{
    ledger_id: string
    customer_id: string
    amount: number
    entry_type: string
    duplicate: boolean
  }> {
    const { data, error } = await supabase.rpc('record_customer_ledger_entry', {
      p_organization_id: input.organizationId,
      p_store_id: input.storeId,
      p_customer_id: input.customerId,
      p_entry_type: input.entryType,
      p_source_type: input.sourceType,
      p_source_id: input.sourceId,
      p_amount: input.amount,
      p_reference: input.reference ?? '',
      p_idempotency_key: input.idempotencyKey,
      p_request_hash: JSON.stringify({
        customerId: input.customerId,
        entryType: input.entryType,
        sourceType: input.sourceType,
        sourceId: input.sourceId,
        amount: input.amount,
      }),
    })
    if (error) throw error
    return data as {
      ledger_id: string
      customer_id: string
      amount: number
      entry_type: string
      duplicate: boolean
    }
  },
}
