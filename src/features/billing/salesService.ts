import { supabase } from '../../lib/supabase'
import type {
  ExpensePaymentMethod,
  ExpenseRecord,
  OrganizationBusinessSettings,
  PriceTaxMode,
  SaleLineRecord,
  SalePaymentMethod,
  SalePaymentRecord,
  SaleRecord,
} from '../../types/database'

export type CreateSaleLineInput = {
  product_id: string
  quantity: number
  discount_amount?: number
  unit_ids?: string[]
}

export type CreateSalePaymentInput = {
  payment_method: SalePaymentMethod
  amount: number
  external_reference?: string
}

export type CreateSaleInput = {
  organizationId: string
  storeId: string
  customerId?: string | null
  customerName: string
  customerPhone: string
  customerAddress: string
  customerStateCode: string
  customerGstin: string
  paymentMethod: SalePaymentMethod
  idempotencyKey: string
  lines: CreateSaleLineInput[]
  payments?: CreateSalePaymentInput[] | null
}

export type CreateSaleReturnInput = {
  organizationId: string
  storeId: string
  saleId: string
  reason: string
  idempotencyKey: string
  lines: { sale_line_id: string; quantity: number; unit_ids?: string[] }[]
}

export type CreateRefundPaymentInput = {
  organizationId: string
  storeId: string
  saleReturnId: string
  idempotencyKey: string
  paymentMethod: SalePaymentMethod
  amount: number
  externalReference?: string
}

export type RecordExpenseInput = {
  organizationId: string
  storeId: string
  category: string
  description: string
  amount: number
  paymentMethod: ExpensePaymentMethod
  expenseDate: string
  reference?: string
}

function isMissingSchemaObject(error: { code?: string; message?: string }): boolean {
  return error.code === '42P01'
    || error.code === '42703'
    || error.code === 'PGRST204'
    || error.code === 'PGRST205'
    || Boolean(error.message?.includes('Could not find the table'));
}

async function computeRequestHash(payload: unknown): Promise<string> {
  const serialized = JSON.stringify(payload)
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const bytes = new TextEncoder().encode(serialized)
    const digest = await crypto.subtle.digest('SHA-256', bytes)
    return Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, '0')).join('')
  }
  return serialized
}

export const salesService = {
  async getBusinessSettings(organizationId: string): Promise<OrganizationBusinessSettings | null> {
    const { data, error } = await supabase
      .from('organization_business_settings')
      .select('organization_id, shop_name, legal_name, gstin, address, phone, email, state_code, invoice_prefix, price_tax_mode, revision, updated_at')
      .eq('organization_id', organizationId)
      .maybeSingle()
    if (error) throw error
    return data as unknown as OrganizationBusinessSettings | null
  },

  async updateTaxMode(organizationId: string, priceTaxMode: PriceTaxMode): Promise<OrganizationBusinessSettings> {
    const { data, error } = await supabase.rpc('update_workspace_tax_mode', {
      p_organization_id: organizationId,
      p_price_tax_mode: priceTaxMode,
    })
    if (error) throw error
    return data as unknown as OrganizationBusinessSettings
  },

  async createSale(input: CreateSaleInput): Promise<{ sale_id: string; invoice_number: string; total: number; tax_total: number; duplicate: boolean }> {
    const requestHash = await computeRequestHash({
      customerId: input.customerId ?? null,
      customerName: input.customerName.trim(),
      customerPhone: input.customerPhone.trim(),
      customerStateCode: input.customerStateCode.trim(),
      customerGstin: input.customerGstin.trim().toUpperCase(),
      paymentMethod: input.paymentMethod,
      lines: input.lines,
      payments: input.payments ?? null,
    })

    const { data, error } = await supabase.rpc('create_sale', {
      p_organization_id: input.organizationId,
      p_store_id: input.storeId,
      p_customer_id: input.customerId ?? null,
      p_customer_name: input.customerName.trim(),
      p_customer_phone: input.customerPhone.trim(),
      p_customer_address: input.customerAddress.trim(),
      p_customer_state_code: input.customerStateCode.trim(),
      p_customer_gstin: input.customerGstin.trim().toUpperCase(),
      p_payment_method: input.paymentMethod,
      p_idempotency_key: input.idempotencyKey,
      p_request_hash: requestHash,
      p_lines: input.lines,
      p_payments: input.payments ?? null,
    })
    if (error) throw error
    return data as { sale_id: string; invoice_number: string; total: number; tax_total: number; duplicate: boolean }
  },

  async createSaleReturn(input: CreateSaleReturnInput): Promise<{
    sale_id: string
    return_id: string
    returned_units: number
    refund_amount: number
    refund_status: 'pending' | 'partially_paid' | 'paid' | 'not_required'
    duplicate: boolean
  }> {
    const { data, error } = await supabase.rpc('create_sale_return_v2', {
      p_organization_id: input.organizationId,
      p_store_id: input.storeId,
      p_sale_id: input.saleId,
      p_reason: input.reason.trim(),
      p_idempotency_key: input.idempotencyKey,
      p_lines: input.lines,
    })
    if (error) throw error
    return data as {
      sale_id: string
      return_id: string
      returned_units: number
      refund_amount: number
      refund_status: 'pending' | 'partially_paid' | 'paid' | 'not_required'
      duplicate: boolean
    }
  },

  async listSaleReturns(organizationId: string, storeId: string): Promise<{
    id: string; organization_id: string; store_id: string; sale_id: string; reason: string; returned_units: number;
    refund_amount: number; created_by: string; refund_status: 'pending' | 'partially_paid' | 'paid' | 'not_required'; created_at: string
  }[]> {
    const { data, error } = await supabase
      .from('sale_returns')
      .select('id, organization_id, store_id, sale_id, reason, returned_units, refund_amount, refund_status, created_by, created_at')
      .eq('organization_id', organizationId)
      .eq('store_id', storeId)
      .order('created_at', { ascending: false })
    if (error) {
      if (isMissingSchemaObject(error)) {
        console.warn('Sale return migrations are not installed in this database yet.')
        return []
      }
      throw error
    }
    return (data || []) as {
      id: string; organization_id: string; store_id: string; sale_id: string; reason: string; returned_units: number;
      refund_amount: number; created_by: string; refund_status: 'pending' | 'partially_paid' | 'paid' | 'not_required'; created_at: string
    }[]
  },

  async listSaleRefundPayments(organizationId: string, storeId: string, returnIds: string[]): Promise<{
    id: string; organization_id: string; store_id: string; sale_return_id: string; payment_method: SalePaymentMethod; amount: number;
    external_reference: string; status: 'pending' | 'confirmed' | 'voided'; created_by: string; confirmed_by: string | null; confirmed_at: string | null; voided_by: string | null; voided_at: string | null; void_reason: string | null; created_at: string
  }[]> {
    if (!returnIds.length) return []
    const { data, error } = await supabase
      .from('sale_refund_payments')
      .select('id, organization_id, store_id, sale_return_id, payment_method, amount, external_reference, status, created_by, confirmed_by, confirmed_at, voided_by, voided_at, void_reason, created_at')
      .eq('organization_id', organizationId)
      .eq('store_id', storeId)
      .in('sale_return_id', returnIds)
      .order('created_at', { ascending: false })
    if (error) {
      if (isMissingSchemaObject(error)) {
        console.warn('Sale refund payment migrations are not installed in this database yet.')
        return []
      }
      throw error
    }
    return (data || []) as {
      id: string; organization_id: string; store_id: string; sale_return_id: string; payment_method: SalePaymentMethod; amount: number;
      external_reference: string; status: 'pending' | 'confirmed' | 'voided'; created_by: string; confirmed_by: string | null; confirmed_at: string | null; voided_by: string | null; voided_at: string | null; void_reason: string | null; created_at: string
    }[]
  },

  async listReturnedSaleLines(organizationId: string, storeId: string, saleId: string): Promise<{ sale_line_id: string; quantity: number }[]> {
    const { data, error } = await supabase
      .from('sale_return_lines')
      .select('sale_line_id, quantity')
      .eq('organization_id', organizationId)
      .eq('store_id', storeId)
      .eq('sale_id', saleId)
    if (error) throw error
    return (data || []) as { sale_line_id: string; quantity: number }[]
  },

  async listReturnableUnits(organizationId: string, storeId: string, saleId: string): Promise<{
    id: string; sale_line_id: string; product_id: string; imei: string | null; serial_number: string | null
  }[]> {
    const { data, error } = await supabase
      .from('inventory_units')
      .select('id, sale_line_id, product_id, imei, serial_number')
      .eq('organization_id', organizationId)
      .eq('store_id', storeId)
      .eq('sale_id', saleId)
      .eq('status', 'sold')
    if (error) throw error
    return (data || []) as {
      id: string; sale_line_id: string; product_id: string; imei: string | null; serial_number: string | null
    }[]
  },

  async recordRefundPayment(input: CreateRefundPaymentInput): Promise<{ payment_id: string; status: 'pending'; duplicate: boolean }> {
    const { data, error } = await supabase.rpc('record_sale_refund_payment', {
      p_organization_id: input.organizationId,
      p_store_id: input.storeId,
      p_sale_return_id: input.saleReturnId,
      p_idempotency_key: input.idempotencyKey,
      p_payment_method: input.paymentMethod,
      p_amount: input.amount,
      p_external_reference: input.externalReference ?? '',
    })
    if (error) throw error
    return data as { payment_id: string; status: 'pending'; duplicate: boolean }
  },

  async voidRefundPayment(organizationId: string, storeId: string, paymentId: string, reason: string): Promise<{
    payment_id: string; status: 'voided'; duplicate: boolean
  }> {
    const { data, error } = await supabase.rpc('void_sale_refund_payment', {
      p_organization_id: organizationId,
      p_store_id: storeId,
      p_payment_id: paymentId,
      p_reason: reason.trim(),
    })
    if (error) throw error
    return data as { payment_id: string; status: 'voided'; duplicate: boolean }
  },

  async confirmRefundPayment(organizationId: string, storeId: string, paymentId: string): Promise<{
    payment_id: string; status: 'confirmed'; return_id: string; return_refund_status: string;
    confirmed_return_amount: number; duplicate: boolean
  }> {
    const { data, error } = await supabase.rpc('confirm_sale_refund_payment', {
      p_organization_id: organizationId,
      p_store_id: storeId,
      p_payment_id: paymentId,
    })
    if (error) throw error
    return data as {
      payment_id: string; status: 'confirmed'; return_id: string; return_refund_status: string;
      confirmed_return_amount: number; duplicate: boolean
    }
  },

  async listSales(organizationId: string, storeId: string, limit = 100): Promise<SaleRecord[]> {
    const { data: sales, error: salesError } = await supabase
      .from('sales')
      .select('id, organization_id, store_id, customer_id, invoice_number, customer_name_snapshot, customer_phone_snapshot, customer_address_snapshot, customer_state_code_snapshot, customer_gstin_snapshot, taxable_subtotal, discount_total, tax_total, total, tax_snapshot, payment_method, payment_status, created_at')
      .eq('organization_id', organizationId)
      .eq('store_id', storeId)
      .order('created_at', { ascending: false })
      .limit(limit)
    if (salesError) throw salesError

    const rows = (sales || []) as unknown as Omit<SaleRecord, 'lines' | 'payments'>[]
    if (!rows.length) return []

    const saleIds = rows.map(row => row.id)
    const [linesResult, paymentsResult] = await Promise.all([
      supabase
        .from('sale_lines')
        .select('id, sale_id, product_id, product_name_snapshot, variant_snapshot, hsn_snapshot, quantity, unit_price, taxable_value, tax_amount, tax_rate, tax_category')
        .eq('organization_id', organizationId)
        .eq('store_id', storeId)
        .in('sale_id', saleIds),
      supabase
        .from('sale_payments')
        .select('id, sale_id, payment_method, amount, status, external_reference, created_at')
        .eq('organization_id', organizationId)
        .eq('store_id', storeId)
        .in('sale_id', saleIds),
    ])
    if (linesResult.error) throw linesResult.error
    if (paymentsResult.error) throw paymentsResult.error

    const linesBySale = new Map<string, SaleLineRecord[]>()
    for (const line of (linesResult.data || []) as unknown as SaleLineRecord[]) {
      const list = linesBySale.get(line.sale_id) ?? []
      list.push(line)
      linesBySale.set(line.sale_id, list)
    }

    const paymentsBySale = new Map<string, SalePaymentRecord[]>()
    for (const payment of (paymentsResult.data || []) as unknown as SalePaymentRecord[]) {
      const list = paymentsBySale.get(payment.sale_id) ?? []
      list.push(payment)
      paymentsBySale.set(payment.sale_id, list)
    }

    return rows.map(row => ({
      ...row,
      lines: linesBySale.get(row.id) ?? [],
      payments: paymentsBySale.get(row.id) ?? [],
    }))
  },

  async listExpenses(organizationId: string, storeId: string, limit = 100): Promise<ExpenseRecord[]> {
    const { data, error } = await supabase
      .from('expenses')
      .select('id, organization_id, store_id, category, description, amount, payment_method, expense_date, reference, recorded_by, created_at, status, voided_at, voided_by, void_reason')
      .eq('organization_id', organizationId)
      .eq('store_id', storeId)
      .order('expense_date', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(limit)
    if (error) throw error
    return (data || []) as unknown as ExpenseRecord[]
  },

  async recordExpense(input: RecordExpenseInput): Promise<ExpenseRecord> {
    const { data, error } = await supabase.rpc('record_expense', {
      p_organization_id: input.organizationId,
      p_store_id: input.storeId,
      p_category: input.category.trim(),
      p_description: input.description.trim(),
      p_amount: input.amount,
      p_payment_method: input.paymentMethod,
      p_expense_date: input.expenseDate,
      p_reference: (input.reference ?? '').trim(),
    })
    if (error) throw error
    return data as unknown as ExpenseRecord
  },

  async voidExpense(organizationId: string, storeId: string, expenseId: string, reason: string): Promise<void> {
    const { error } = await supabase.rpc('void_expense', {
      p_organization_id: organizationId,
      p_store_id: storeId,
      p_expense_id: expenseId,
      p_reason: reason,
    })
    if (error) throw error
  },
}
