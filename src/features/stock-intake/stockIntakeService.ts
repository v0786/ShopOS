import { supabase } from '../../lib/supabase'
import type { StockReceiptLineRecord, StockReceiptRecord, SupplierRecord } from '../../types/database'

export type PostStockReceiptLineInput = {
  product_id: string
  quantity: number
  unit_cost: number
  units?: { imei?: string; serial_number?: string }[]
}

export type PostStockReceiptInput = {
  organizationId: string
  storeId: string
  supplierName: string
  supplierId?: string | null
  invoiceNumber: string
  invoiceDate: string
  intakeMethod: 'manual' | 'tally' | 'scan'
  idempotencyKey: string
  lines: PostStockReceiptLineInput[]
  originalSourceRows?: Record<string, unknown>[]
  batchDetails?: { product_id: string; batch_code?: string; supplier_lot?: string; manufactured_on?: string; expires_on?: string }[]
}

export type CreateSupplierInput = {
  organizationId: string
  name: string
  phone: string
  email: string
  address: string
  gstin: string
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

export const stockIntakeService = {
  async listSuppliers(organizationId: string): Promise<SupplierRecord[]> {
    const { data, error } = await supabase
      .from('suppliers')
      .select('id, organization_id, name, phone, email, address, gstin, is_active, created_at, updated_at')
      .eq('organization_id', organizationId)
      .eq('is_active', true)
      .order('name')
    if (error) throw error
    return (data || []) as unknown as SupplierRecord[]
  },

  async createSupplier(input: CreateSupplierInput): Promise<SupplierRecord> {
    const { data, error } = await supabase
      .from('suppliers')
      .insert({
        organization_id: input.organizationId,
        name: input.name.trim(),
        phone: input.phone.trim(),
        email: input.email.trim(),
        address: input.address.trim(),
        gstin: input.gstin.trim().toUpperCase(),
      })
      .select('id, organization_id, name, phone, email, address, gstin, is_active, created_at, updated_at')
      .single()
    if (error) throw error
    return data as unknown as SupplierRecord
  },

  async archiveSupplier(organizationId: string, supplierId: string): Promise<void> {
    const { error } = await supabase
      .from('suppliers')
      .update({ is_active: false })
      .eq('organization_id', organizationId)
      .eq('id', supplierId)
    if (error) throw error
  },

  async listReceipts(organizationId: string, storeId: string, limit = 50): Promise<StockReceiptRecord[]> {
    const { data: receipts, error: receiptError } = await supabase
      .from('stock_receipts')
      .select('id, organization_id, store_id, supplier_id, supplier_name, invoice_number, invoice_date, intake_method, posted_at')
      .eq('organization_id', organizationId)
      .eq('store_id', storeId)
      .order('posted_at', { ascending: false })
      .limit(limit)
    if (receiptError) throw receiptError

    const rows = (receipts || []) as unknown as Omit<StockReceiptRecord, 'lines'>[]
    if (!rows.length) return []

    const { data: lines, error: lineError } = await supabase
      .from('stock_receipt_lines')
      .select('id, receipt_id, product_id, product_name_snapshot, variant_snapshot, quantity, unit_cost')
      .eq('organization_id', organizationId)
      .eq('store_id', storeId)
      .in('receipt_id', rows.map(row => row.id))
    if (lineError) throw lineError

    const linesByReceipt = new Map<string, StockReceiptLineRecord[]>()
    for (const line of (lines || []) as unknown as StockReceiptLineRecord[]) {
      const list = linesByReceipt.get(line.receipt_id) ?? []
      list.push(line)
      linesByReceipt.set(line.receipt_id, list)
    }

    return rows.map(row => ({
      ...row,
      lines: linesByReceipt.get(row.id) ?? [],
    }))
  },

  async postReceipt(input: PostStockReceiptInput): Promise<{ receipt_id: string; duplicate: boolean; line_count?: number }> {
    const requestHash = await computeRequestHash({
      supplierName: input.supplierName.trim(),
      supplierId: input.supplierId ?? null,
      invoiceNumber: input.invoiceNumber.trim(),
      invoiceDate: input.invoiceDate,
      intakeMethod: input.intakeMethod,
      lines: input.lines,
      batchDetails: input.batchDetails ?? [],
    })

    const { data, error } = await supabase.rpc('post_stock_receipt_with_batches', {
      p_organization_id: input.organizationId,
      p_store_id: input.storeId,
      p_supplier_name: input.supplierName.trim(),
      p_supplier_id: input.supplierId ?? null,
      p_invoice_number: input.invoiceNumber.trim(),
      p_invoice_date: input.invoiceDate,
      p_intake_method: input.intakeMethod,
      p_idempotency_key: input.idempotencyKey,
      p_request_hash: requestHash,
      p_lines: input.lines,
      p_original_source_rows: input.originalSourceRows ?? [],
      p_batch_details: input.batchDetails ?? [],
    })
    if (error) throw error
    return data as { receipt_id: string; duplicate: boolean; line_count?: number }
  },
}
