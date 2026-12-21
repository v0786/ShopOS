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
  customerTier?: 'retail' | 'wholesale'
}

export type CreateSaleReturnInput = {
  organizationId: string
  storeId: string
  saleId: string
  reason: string
  idempotencyKey: string
  lines: { product_id: string; quantity: number; unit_ids?: string[] }[]
}


export type SaleRefundRecord = {
  id: string
  sale_id: string
  payment_id: string
  amount: number
  refund_method: 'cash' | 'upi' | 'card' | 'bank_transfer' | 'other'
  external_reference: string
  reason: string
  recorded_at: string
}

export type RecordSaleRefundInput = {
  organizationId: string
  storeId: string
  saleId: string
  paymentId: string
  amount: number
  refundMethod: SaleRefundRecord['refund_method']
  externalReference?: string
  reason: string
  idempotencyKey: string
}

export type VoidExpenseInput = {
  organizationId: string
  storeId: string
  expenseId: string
  reason: string
}

export type ConfirmSalePaymentInput = {
  organizationId: string
  storeId: string
  paymentId: string
  confirmationNote: string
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

  async createSaleQuantity(input: CreateSaleInput): Promise<{ sale_id: string; invoice_number: string; total: number; tax_total: number; duplicate: boolean }> {
    const requestHash = await computeRequestHash({
      customerId: input.customerId ?? null,
      customerName: input.customerName.trim(),
      customerPhone: input.customerPhone.trim(),
      customerStateCode: input.customerStateCode.trim(),
      customerGstin: input.customerGstin.trim().toUpperCase(),
      paymentMethod: input.paymentMethod,
      lines: input.lines,
      payments: input.payments ?? null,
      customerTier: input.customerTier ?? 'retail',
    })
    const { data, error } = await supabase.rpc('create_sale_quantity', {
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
      p_customer_tier: input.customerTier ?? 'retail',
    })
    if (error) throw error
    return data as { sale_id: string; invoice_number: string; total: number; tax_total: number; duplicate: boolean }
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

  async createSaleReturn(input: CreateSaleReturnInput): Promise<{ sale_id: string; returned_units: number; duplicate: boolean }> {
    const requestHash = await computeRequestHash({
      saleId: input.saleId,
      reason: input.reason.trim(),
      lines: input.lines,
    })
    const { data, error } = await supabase.rpc('create_sale_return_quantity', {
      p_organization_id: input.organizationId,
      p_store_id: input.storeId,
      p_sale_id: input.saleId,
      p_reason: input.reason.trim(),
      p_idempotency_key: input.idempotencyKey,
      p_request_hash: requestHash,
      p_lines: input.lines,
    })
    if (error) throw error
    return data as { sale_id: string; returned_units: number; duplicate: boolean }
  },

  async allocateSalePayment(input: { organizationId: string; storeId: string; saleId: string; paymentMethod: SalePaymentMethod; amount: number; externalReference?: string; idempotencyKey: string }): Promise<{ payment_id: string; amount: number; remaining_amount: number; duplicate: boolean }> {
    const requestHash = await computeRequestHash({
      saleId: input.saleId, paymentMethod: input.paymentMethod,
      amount: Number(input.amount.toFixed(2)), externalReference: (input.externalReference || '').trim(),
    })
    const { data, error } = await supabase.rpc('allocate_sale_payment', {
      p_organization_id: input.organizationId, p_store_id: input.storeId,
      p_sale_id: input.saleId, p_idempotency_key: input.idempotencyKey,
      p_request_hash: requestHash, p_payment_method: input.paymentMethod,
      p_amount: input.amount, p_external_reference: (input.externalReference || '').trim(),
    })
    if (error) throw error
    return data as { payment_id: string; amount: number; remaining_amount: number; duplicate: boolean }
  },

  async confirmSalePayment(input: ConfirmSalePaymentInput): Promise<{
    payment_id: string
    sale_id: string
    confirmed_amount: number
    remaining_amount: number
    sale_payment_status: SaleRecord['payment_status']
    duplicate: boolean
  }> {
    const { data, error } = await supabase.rpc('confirm_sale_payment', {
      p_organization_id: input.organizationId,
      p_store_id: input.storeId,
      p_payment_id: input.paymentId,
      p_confirmation_note: input.confirmationNote.trim(),
    })
    if (error) throw error
    return data as {
      payment_id: string
      sale_id: string
      confirmed_amount: number
      remaining_amount: number
      sale_payment_status: SaleRecord['payment_status']
      duplicate: boolean
    }
  },


  async listSaleRefunds(organizationId: string, storeId: string): Promise<SaleRefundRecord[]> {
    const { data, error } = await supabase
      .from('sale_refunds')
      .select('id,sale_id,payment_id,amount,refund_method,external_reference,reason,recorded_at')
      .eq('organization_id', organizationId)
      .eq('store_id', storeId)
      .order('recorded_at', { ascending: false })
      .limit(200)
    if (error) throw error
    return (data || []).map(row => ({ ...row, amount: Number(row.amount) })) as SaleRefundRecord[]
  },

  async recordSaleRefund(input: RecordSaleRefundInput): Promise<{
    refund_id: string
    amount: number
    payment_remaining: number
    sale_refunded_total: number
    sale_payment_status: SaleRecord['payment_status']
    duplicate: boolean
  }> {
    const payload = {
      saleId: input.saleId,
      paymentId: input.paymentId,
      amount: Number(input.amount.toFixed(2)),
      refundMethod: input.refundMethod,
      externalReference: (input.externalReference || '').trim(),
      reason: input.reason.trim(),
    }
    const requestHash = await computeRequestHash(payload)
    const { data, error } = await supabase.rpc('record_sale_refund', {
      p_organization_id: input.organizationId,
      p_store_id: input.storeId,
      p_sale_id: input.saleId,
      p_payment_id: input.paymentId,
      p_amount: input.amount,
      p_refund_method: input.refundMethod,
      p_external_reference: payload.externalReference,
      p_reason: payload.reason,
      p_idempotency_key: input.idempotencyKey,
      p_request_hash: requestHash,
    })
    if (error) throw error
    return data as {
      refund_id: string
      amount: number
      payment_remaining: number
      sale_refunded_total: number
      sale_payment_status: SaleRecord['payment_status']
      duplicate: boolean
    }
  },

  async listSales(organizationId: string, storeId: string, limit = 100): Promise<SaleRecord[]> {
    let { data: sales, error: salesError } = await supabase
      .from('sales')
      .select('id, organization_id, store_id, customer_id, invoice_number, customer_name_snapshot, customer_phone_snapshot, customer_address_snapshot, customer_state_code_snapshot, customer_gstin_snapshot, taxable_subtotal, discount_total, tax_total, total, tax_snapshot, payment_method, payment_status, cogs_total, returned_cogs_total, costing_status, created_at')
      .eq('organization_id', organizationId)
      .eq('store_id', storeId)
      .order('created_at', { ascending: false })
      .limit(limit)

    if (salesError && (
      salesError.code === '42703' ||
      salesError.code === 'PGRST204' ||
      /cogs_total|costing_status|schema cache/i.test(salesError.message)
    )) {
      const legacy = await supabase
        .from('sales')
        .select('id, organization_id, store_id, customer_id, invoice_number, customer_name_snapshot, customer_phone_snapshot, customer_address_snapshot, customer_state_code_snapshot, customer_gstin_snapshot, taxable_subtotal, discount_total, tax_total, total, tax_snapshot, payment_method, payment_status, created_at')
        .eq('organization_id', organizationId)
        .eq('store_id', storeId)
        .order('created_at', { ascending: false })
        .limit(limit)
      sales = (legacy.data || []).map(row => ({
        ...row,
        cogs_total: 0,
        returned_cogs_total: 0,
        costing_status: 'unavailable',
      }))
      salesError = legacy.error
    }
    if (salesError) throw salesError

    const rows = (sales || []) as unknown as Omit<SaleRecord, 'lines' | 'payments'>[]
    if (!rows.length) return []

    const saleIds = rows.map(row => row.id)
    const [linesResult, paymentsResult] = await Promise.all([
      supabase
        .from('sale_lines')
        .select('id, sale_id, product_id, product_name_snapshot, variant_snapshot, hsn_snapshot, quantity, unit_price, taxable_value, tax_amount, tax_rate, tax_category, unit_cost_snapshot, cost_source_snapshot, cogs_total')
        .eq('organization_id', organizationId)
        .eq('store_id', storeId)
        .in('sale_id', saleIds),
      supabase
        .from('sale_payments')
        .select('id, sale_id, payment_method, amount, status, external_reference, created_at, confirmation_note, confirmed_by, confirmed_at')
        .eq('organization_id', organizationId)
        .eq('store_id', storeId)
        .in('sale_id', saleIds),
    ])
    let lineRows = linesResult.data
    if (linesResult.error) {
      const missingCostColumns =
        linesResult.error.code === '42703' ||
        linesResult.error.code === 'PGRST204' ||
        /unit_cost_snapshot|cost_source_snapshot|schema cache/i.test(linesResult.error.message)
      if (!missingCostColumns) throw linesResult.error

      const legacyLines = await supabase
        .from('sale_lines')
        .select('id, sale_id, product_id, product_name_snapshot, variant_snapshot, hsn_snapshot, quantity, unit_price, taxable_value, tax_amount, tax_rate, tax_category')
        .eq('organization_id', organizationId)
        .eq('store_id', storeId)
        .in('sale_id', saleIds)
      if (legacyLines.error) throw legacyLines.error
      lineRows = (legacyLines.data || []).map(line => ({
        ...line,
        unit_cost_snapshot: 0,
        cost_source_snapshot: 'unknown',
        cogs_total: 0,
      }))
    }

    let paymentRows = paymentsResult.data
    if (paymentsResult.error) {
      const missingConfirmationColumns =
        paymentsResult.error.code === '42703' ||
        paymentsResult.error.code === 'PGRST204' ||
        /confirmation_note|confirmed_by|confirmed_at|schema cache/i.test(paymentsResult.error.message)
      if (!missingConfirmationColumns) throw paymentsResult.error

      const legacyPayments = await supabase
        .from('sale_payments')
        .select('id, sale_id, payment_method, amount, status, external_reference, created_at')
        .eq('organization_id', organizationId)
        .eq('store_id', storeId)
        .in('sale_id', saleIds)
      if (legacyPayments.error) throw legacyPayments.error
      paymentRows = (legacyPayments.data || []).map(payment => ({
        ...payment,
        confirmation_note: null,
        confirmed_by: null,
        confirmed_at: null,
      }))
    }

    const linesBySale = new Map<string, SaleLineRecord[]>()
    for (const line of (lineRows || []) as unknown as SaleLineRecord[]) {
      const list = linesBySale.get(line.sale_id) ?? []
      list.push(line)
      linesBySale.set(line.sale_id, list)
    }

    const paymentsBySale = new Map<string, SalePaymentRecord[]>()
    for (const payment of (paymentRows || []) as unknown as SalePaymentRecord[]) {
      const list = paymentsBySale.get(payment.sale_id) ?? []
      list.push({ ...payment, reconciliation_enabled: !paymentsResult.error })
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
      .select('id, organization_id, store_id, category, description, amount, payment_method, expense_date, reference, recorded_by, created_at, status, void_reason, voided_by, voided_at')
      .eq('organization_id', organizationId)
      .eq('store_id', storeId)
      .order('expense_date', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(limit)
    if (error) {
      // Keep existing production databases readable until the additive audit migration is applied.
      const missingAuditColumns =
        error.code === '42703' ||
        error.code === 'PGRST204' ||
        /column .*status|schema cache/i.test(error.message)
      if (!missingAuditColumns) throw error

      const legacy = await supabase
        .from('expenses')
        .select('id, organization_id, store_id, category, description, amount, payment_method, expense_date, reference, recorded_by, created_at')
        .eq('organization_id', organizationId)
        .eq('store_id', storeId)
        .order('expense_date', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(limit)
      if (legacy.error) throw legacy.error
      return (legacy.data || []).map(expense => ({
        ...expense,
        status: 'posted' as const,
        void_reason: null,
        voided_by: null,
        voided_at: null,
        audit_voids_enabled: false,
      })) as unknown as ExpenseRecord[]
    }
    return (data || []).map(expense => ({
      ...expense,
      audit_voids_enabled: true,
    })) as unknown as ExpenseRecord[]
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

  async voidExpense(input: VoidExpenseInput): Promise<ExpenseRecord> {
    const { data, error } = await supabase.rpc('void_expense', {
      p_organization_id: input.organizationId,
      p_store_id: input.storeId,
      p_expense_id: input.expenseId,
      p_reason: input.reason.trim(),
    })
    if (error) throw error
    return data as unknown as ExpenseRecord
  },
}

export type CashSessionRecord = {
  id: string
  organization_id: string
  store_id: string
  user_id: string
  status: 'open' | 'closed'
  opening_cash: number
  closing_cash: number | null
  expected_cash: number | null
  variance: number | null
  opened_at: string
  closed_at: string | null
  notes: string
}

export type OpenCashSessionInput = {
  organizationId: string
  storeId: string
  openingCash: number
  notes?: string
}

export type CloseCashSessionInput = {
  organizationId: string
  storeId: string
  sessionId: string
  closingCash: number
  expectedCash: number
  notes?: string
}

export const cashSessionService = {
  async listCashSessions(organizationId: string, storeId: string): Promise<CashSessionRecord[]> {
    const { data, error } = await supabase
      .from('cash_sessions')
      .select('id, organization_id, store_id, user_id, status, opening_cash, closing_cash, expected_cash, variance, opened_at, closed_at, notes')
      .eq('organization_id', organizationId)
      .eq('store_id', storeId)
      .order('opened_at', { ascending: false })
      .limit(100)
    if (error) throw error
    return (data || []).map(row => ({
      ...row,
      opening_cash: Number(row.opening_cash),
      closing_cash: row.closing_cash ? Number(row.closing_cash) : null,
      expected_cash: row.expected_cash ? Number(row.expected_cash) : null,
      variance: row.variance ? Number(row.variance) : null,
    })) as unknown as CashSessionRecord[]
  },

  async openCashSession(input: OpenCashSessionInput): Promise<{
    session_id: string
    status: string
    opening_cash: number
    opened_at: string
  }> {
    const { data, error } = await supabase.rpc('open_cash_session', {
      p_organization_id: input.organizationId,
      p_store_id: input.storeId,
      p_opening_cash: input.openingCash,
      p_notes: input.notes ?? '',
    })
    if (error) throw error
    return data as {
      session_id: string
      status: string
      opening_cash: number
      opened_at: string
    }
  },

  async closeCashSession(input: CloseCashSessionInput): Promise<{
    session_id: string
    status: string
    opening_cash: number
    closing_cash: number
    expected_cash: number
    variance: number
    closed_at: string
  }> {
    const { data, error } = await supabase.rpc('close_cash_session', {
      p_organization_id: input.organizationId,
      p_store_id: input.storeId,
      p_session_id: input.sessionId,
      p_closing_cash: input.closingCash,
      p_expected_cash: input.expectedCash,
      p_notes: input.notes ?? '',
    })
    if (error) throw error
    return data as {
      session_id: string
      status: string
      opening_cash: number
      closing_cash: number
      expected_cash: number
      variance: number
      closed_at: string
    }
  },
}

export type DailySalesSummary = {
  organization_id: string
  store_id: string
  sale_date: string
  sale_count: number
  gross_sales: number
  tax_collected: number
  discounts: number
  cogs: number
  returned_cogs: number
}

export type MonthlySalesSummary = {
  organization_id: string
  store_id: string
  sale_month: string
  sale_count: number
  gross_sales: number
  tax_collected: number
  discounts: number
  cogs: number
  returned_cogs: number
}

export type ExpenseSummaryRow = {
  organization_id: string
  store_id: string
  category: string
  expense_count: number
  total_amount: number
  last_expense_date: string | null
}

export type FinancialSummaryRow = {
  organization_id: string
  store_id: string
  gross_sales: number
  tax_collected: number
  cogs: number
  returned_cogs: number
  net_sales: number
  estimated_gross_profit: number
  total_expenses: number
  estimated_operating_profit: number
}

export const financialReportService = {
  async getDailySalesSummary(organizationId: string, storeId: string): Promise<DailySalesSummary[]> {
    const { data, error } = await supabase
      .from('daily_sales_summary')
      .select('*')
      .eq('organization_id', organizationId)
      .eq('store_id', storeId)
      .order('sale_date', { ascending: false })
      .limit(100)
    if (error) throw error
    return (data || []).map(row => ({
      ...row,
      gross_sales: Number(row.gross_sales),
      tax_collected: Number(row.tax_collected),
      discounts: Number(row.discounts),
      cogs: Number(row.cogs),
      returned_cogs: Number(row.returned_cogs),
    })) as unknown as DailySalesSummary[]
  },

  async getMonthlySalesSummary(organizationId: string, storeId: string): Promise<MonthlySalesSummary[]> {
    const { data, error } = await supabase
      .from('monthly_sales_summary')
      .select('*')
      .eq('organization_id', organizationId)
      .eq('store_id', storeId)
      .order('sale_month', { ascending: false })
      .limit(100)
    if (error) throw error
    return (data || []).map(row => ({
      ...row,
      gross_sales: Number(row.gross_sales),
      tax_collected: Number(row.tax_collected),
      discounts: Number(row.discounts),
      cogs: Number(row.cogs),
      returned_cogs: Number(row.returned_cogs),
    })) as unknown as MonthlySalesSummary[]
  },

  async getExpenseSummary(organizationId: string, storeId: string): Promise<ExpenseSummaryRow[]> {
    const { data, error } = await supabase
      .from('expense_summary')
      .select('*')
      .eq('organization_id', organizationId)
      .eq('store_id', storeId)
      .order('total_amount', { ascending: false })
    if (error) throw error
    return (data || []).map(row => ({
      ...row,
      total_amount: Number(row.total_amount),
    })) as unknown as ExpenseSummaryRow[]
  },

  async getFinancialSummary(organizationId: string, storeId: string): Promise<FinancialSummaryRow | null> {
    const { data, error } = await supabase
      .from('financial_summary')
      .select('*')
      .eq('organization_id', organizationId)
      .eq('store_id', storeId)
      .maybeSingle()
    if (error) throw error
    if (!data) return null
    return {
      ...data,
      gross_sales: Number(data.gross_sales),
      tax_collected: Number(data.tax_collected),
      cogs: Number(data.cogs),
      returned_cogs: Number(data.returned_cogs),
      net_sales: Number(data.net_sales),
      estimated_gross_profit: Number(data.estimated_gross_profit),
      total_expenses: Number(data.total_expenses),
      estimated_operating_profit: Number(data.estimated_operating_profit),
    } as unknown as FinancialSummaryRow
  },
}
