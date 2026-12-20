export type OrgRole = 'owner' | 'admin' | 'staff' | 'technician'
export type MembershipStatus = 'active' | 'deactivated'

export interface Profile {
  id: string
  full_name: string
  phone: string | null
  created_at: string
  updated_at: string
}

export interface Organization {
  id: string
  name: string
  slug: string
  created_by: string | null
  created_at: string
  updated_at: string
}

export interface OrganizationMembership {
  id: string
  organization_id: string
  user_id: string
  role: OrgRole
  status: MembershipStatus
  created_at: string
  updated_at: string
}

export interface Store {
  id: string
  organization_id: string
  name: string
  code: string
  address: string | null
  phone: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface StoreAssignment {
  id: string
  organization_id: string
  store_id: string
  user_id: string
  created_at: string
}

export interface PlatformAdmin {
  id: string
  user_id: string
  created_at: string
}

export interface CreateOrgWithStoreParams {
  orgName: string
  orgSlug: string
  storeName: string
  storeCode: string
  storeAddress?: string
  storePhone?: string
}

export interface CreateOrgWithStoreResult {
  organization_id: string
  organization_name: string
  organization_slug: string
  store_id: string
  store_name: string
  store_code: string
}

export type PriceTaxMode = 'inclusive' | 'exclusive'
export type SalePaymentMethod = 'cash' | 'upi' | 'card' | 'bank_transfer' | 'finance' | 'other'
export type ExpensePaymentMethod = 'cash' | 'upi' | 'card' | 'bank_transfer' | 'other'

export interface OrganizationBusinessSettings {
  organization_id: string
  shop_name: string
  legal_name: string
  gstin: string
  address: string
  phone: string
  email: string
  state_code: string
  invoice_prefix: string
  price_tax_mode: PriceTaxMode | null
  revision: number
  updated_at: string
}

export interface CustomerRecord {
  id: string
  organization_id: string
  store_id: string | null
  name: string
  phone: string
  email: string
  address: string
  state_code: string
  gstin: string
  created_at: string
  updated_at: string
}

export interface SupplierRecord {
  id: string
  organization_id: string
  name: string
  phone: string
  email: string
  address: string
  gstin: string
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface InventoryUnitRecord {
  id: string
  organization_id: string
  store_id: string
  product_id: string
  receipt_line_id: string | null
  imei: string | null
  serial_number: string | null
  status: 'in_stock' | 'sold' | 'returned' | 'written_off'
  created_at: string
}

export interface StockMovementRecord {
  id: string
  organization_id: string
  store_id: string
  product_id: string
  quantity_delta: number
  movement_type: 'receipt' | 'sale' | 'adjustment' | 'transfer_in' | 'transfer_out' | 'return' | 'reversal'
  source_type: string
  source_id: string
  reason: string
  actor_id: string
  created_at: string
}

export interface StockReceiptLineRecord {
  id: string
  receipt_id: string
  product_id: string
  product_name_snapshot: string
  variant_snapshot: string
  quantity: number
  unit_cost: number
}

export interface StockReceiptRecord {
  id: string
  organization_id: string
  store_id: string
  supplier_id: string | null
  supplier_name: string
  invoice_number: string
  invoice_date: string
  intake_method: 'manual' | 'tally' | 'scan'
  posted_at: string
  lines: StockReceiptLineRecord[]
}

export interface SaleLineRecord {
  id: string
  sale_id: string
  product_id: string
  product_name_snapshot: string
  variant_snapshot: string
  hsn_snapshot: string
  quantity: number
  unit_price: number
  taxable_value: number
  tax_amount: number
  tax_rate: number
  tax_category: 'taxable' | 'zero_rated' | 'exempt' | 'non_taxable'
}

export interface SalePaymentRecord {
  id: string
  sale_id: string
  payment_method: SalePaymentMethod
  amount: number
  status: 'recorded_unverified' | 'confirmed' | 'refunded'
  external_reference: string | null
  created_at: string
}

export interface SaleRecord {
  id: string
  organization_id: string
  store_id: string
  customer_id: string | null
  invoice_number: string
  customer_name_snapshot: string
  customer_phone_snapshot: string
  customer_address_snapshot: string
  customer_state_code_snapshot: string
  customer_gstin_snapshot: string
  taxable_subtotal: number
  discount_total: number
  tax_total: number
  total: number
  tax_snapshot: {
    tax_enabled?: boolean
    inter_state?: boolean
    price_tax_mode?: PriceTaxMode
    seller_gstin?: string
    seller_state_code?: string
    cgst_total?: number
    sgst_total?: number
    igst_total?: number
  }
  payment_method: SalePaymentMethod
  payment_status: 'recorded_unverified' | 'confirmed' | 'partially_refunded' | 'refunded'
  created_at: string
  lines: SaleLineRecord[]
  payments: SalePaymentRecord[]
}

export interface SaleReturnRecord {
  id: string
  organization_id: string
  store_id: string
  sale_id: string
  reason: string
  returned_units: number
  refund_amount: number
  refund_status: 'pending' | 'partially_paid' | 'paid' | 'not_required'
  created_by: string
  created_at: string
}

export interface SaleReturnLineRecord {
  id: string
  organization_id: string
  store_id: string
  sale_id: string
  sale_return_id: string
  sale_line_id: string
  product_id: string
  quantity: number
  refund_amount: number
  created_at: string
}

export interface SaleRefundPaymentRecord {
  id: string
  organization_id: string
  store_id: string
  sale_return_id: string
  payment_method: SalePaymentMethod
  amount: number
  external_reference: string
  status: 'pending' | 'confirmed' | 'voided'
  created_by: string
  confirmed_by: string | null
  confirmed_at: string | null
  voided_by: string | null
  voided_at: string | null
  void_reason: string | null
  created_at: string
}

export interface ExpenseRecord {
  id: string
  organization_id: string
  store_id: string
  category: string
  description: string
  amount: number
  payment_method: ExpensePaymentMethod
  expense_date: string
  reference: string
  recorded_by: string
  created_at: string
  status: 'posted' | 'voided'
  voided_at: string | null
  voided_by: string | null
  void_reason: string | null
}
