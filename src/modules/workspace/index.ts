import { supabase } from '../../lib/supabase'

export const INDUSTRIES = [
  { id: 'grocery', label: 'Grocery & Kirana', modules: ['catalogue', 'stock', 'sales', 'purchases', 'crm'] },
  { id: 'mobile', label: 'Mobile & Electronics', modules: ['catalogue', 'stock', 'sales', 'crm'] },
  { id: 'restaurant', label: 'Restaurant & Cafe', modules: ['catalogue', 'stock', 'sales', 'appointments', 'crm'] },
  { id: 'clinic', label: 'Clinic', modules: ['appointments', 'crm', 'sales'] },
  { id: 'salon', label: 'Salon & Spa', modules: ['appointments', 'sales', 'crm'] },
  { id: 'pharmacy', label: 'Pharmacy', modules: ['catalogue', 'stock', 'sales', 'crm'] },
]
export const ALL_MODULES = [
  { id: 'catalogue', label: 'Catalogue & inventory' },
  { id: 'stock', label: 'Stock & batches' },
  { id: 'sales', label: 'POS & billing' },
  { id: 'purchases', label: 'Supplier purchasing' },
  { id: 'crm', label: 'Customer CRM' },
  { id: 'appointments', label: 'Appointments & scheduling' },
]

export function resolveModules(ids: string[], industry?: string) {
  const selected = new Set(ids)
  if (selected.has('purchases') ||
      (selected.has('sales') && ['grocery', 'mobile', 'restaurant', 'pharmacy'].includes(industry ?? ''))) {
    selected.add('stock')
  }
  if (selected.has('stock')) selected.add('catalogue')
  if (selected.has('appointments')) selected.add('crm')
  return [...selected]
}

export interface Workspace {
  organization: { id: string; slug: string; name: string }
  stores: { id: string; name: string; code: string }[]
  role: 'owner' | 'admin' | 'staff' | 'technician'
  industry: string | null
  modules: string[]
  access: { status: string; has_access: boolean; trial_ends_at: string | null }
}

export interface ProvisionInput {
  industry: string
  modules: string[]
  businessName: string
  businessSlug: string
  storeName: string
  gstin: string
  taxEnabled: boolean
  priceTaxMode?: 'inclusive' | 'exclusive'
  ownerName?: string
  phone?: string
  address?: string
  invoicePrefix?: string
  currency?: 'INR'
  paymentMethods?: string[]
}

export interface Dashboard {
  widgets: { id: string; label: string; value: string }[]
  actions: string[]
  results: { id: string; module: string; label: string }[]
}

async function request<T>(name: string, params: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(name, params)
  if (error) throw new Error(error.message)
  if (data == null) throw new Error('Workspace unavailable')
  return data as T
}

export function listWorkspaces() {
  return request<Workspace[]>('list_workspaces', {})
}

export function provisionWorkspace(input: ProvisionInput) {
  return request<string>('provision_workspace', { p_input: input })
}

export function getDashboard(organizationId: string, storeId: string, days: 1 | 7 | 30, query: string) {
  return request<Dashboard>('workspace_dashboard', {
    p_organization_id: organizationId, p_store_id: storeId, p_days: days, p_query: query,
  })
}
