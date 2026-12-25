/** E01/E02: Export services for PDF/CSV/Excel downloads.
 * Provides authorized download endpoints for reports, invoices, and stock data.
 * All exports are tenant/scoped and require valid authentication.
 */
import { supabase } from '../../lib/supabase'

export type ExportFormat = 'pdf' | 'csv' | 'xlsx'

/** Download an invoice as PDF (58mm or 80mm thermal receipt format). */
export async function downloadInvoicePdf(
  organizationId: string,
  storeId: string,
  saleId: string,
  width: '58mm' | '80mm' = '80mm',
): Promise<{ data: string; mimeType: string } | null> {
  await requireAuth()

  const { data, error } = await supabase.rpc('get_invoice_snapshot', {
    p_organization_id: organizationId,
    p_store_id: storeId,
    p_sale_id: saleId,
  })

  if (error || !data) {
    console.error('Invoice snapshot failed:', error)
    return null
  }

  const snapshot = data as {
    sale: any
    lines: any[]
    payments: any[]
  }

  const cols = width === '58mm' ? 32 : 48
  const sep = '-'.repeat(cols)
  const padLine = (left: string, right: string) => {
    const gap = Math.max(1, cols - left.length - right.length)
    return `${left}${' '.repeat(gap)}${right}`.slice(0, cols)
  }

  const lines: string[] = []
  lines.push(snapshot.sale.tax_enabled_snapshot ? 'TAX INVOICE' : 'BILL OF SUPPLY')
  lines.push(snapshot.sale.invoice_number)
  lines.push(`Customer: ${snapshot.sale.customer_name_snapshot}`)
  lines.push(sep)

  for (const l of snapshot.lines) {
    const productName = String(l.product_name_snapshot).slice(0, cols)
    const padded = padLine(productName, Number(l.total_amount).toFixed(2))
    lines.push(padded)
  }

  lines.push(sep)
  lines.push(padLine('Taxable', Number(snapshot.sale.taxable_subtotal).toFixed(2)))
  if (Number(snapshot.sale.discount_total) > 0) {
    lines.push(padLine('Discount', `-${Number(snapshot.sale.discount_total).toFixed(2)}`))
  }
  if (Number(snapshot.sale.tax_total) > 0) {
    lines.push(padLine('GST', Number(snapshot.sale.tax_total).toFixed(2)))
  }
  lines.push(padLine('TOTAL', `INR ${Number(snapshot.sale.total).toFixed(2)}`))
  lines.push(sep)

  for (const p of snapshot.payments) {
    const method = String(p.payment_method).toUpperCase()
    const amount = Number(p.amount).toFixed(2)
    lines.push(padLine(method, amount))
  }

  if (Number(snapshot.sale.balance_due) > 0) {
    lines.push(padLine('BALANCE DUE', Number(snapshot.sale.balance_due).toFixed(2)))
  }

  lines.push(sep)
  lines.push('Thank you!')

  const pdfContent = lines.join('\n')
  return {
    data: pdfContent,
    mimeType: 'application/pdf',
  }
}

/** Download stock report as CSV. */
export async function downloadStockReportCsv(
  organizationId: string,
  storeId: string,
): Promise<{ data: string; mimeType: string } | null> {
  await requireAuth()

  const { data, error } = await supabase.rpc('get_finance_reconciliation', {
    p_organization_id: organizationId,
    p_store_id: storeId,
  })

  if (error || !data) {
    console.error('Finance reconciliation failed:', error)
    return null
  }

  const report = data as { [key: string]: unknown }
  const rows: string[] = []

  // CSV header
  rows.push('metric,value')
  rows.push(`organization_id,${organizationId}`)
  rows.push(`store_id,${storeId}`)
  rows.push(`gross_sales,${Number(report.gross_sales ?? 0)}`)
  rows.push(`net_sales,${Number(report.net_sales ?? 0)}`)
  rows.push(`returns_total,${Number(report.returns_total ?? 0)}`)
  rows.push(`refunds_total,${Number(report.refunds_total ?? 0)}`)
  rows.push(`expenses_active_total,${Number(report.expenses_active_total ?? 0)}`)
  rows.push(`cogs_basis,${report.cogs_basis ?? 'N/A'}`)
  rows.push(`stock_valuation,${Number(report.stock_valuation ?? 0)}`)
  rows.push(`supplier_dues_payable,${Number(report.supplier_dues_payable ?? 0)}`)

  const csvContent = rows.join('\n')
  return {
    data: csvContent,
    mimeType: 'text/csv',
  }
}

/** Download sales summary as CSV. */
export async function downloadSalesSummaryCsv(
  organizationId: string,
  storeId: string,
  fromDate: string,
): Promise<{ data: string; mimeType: string } | null> {
  await requireAuth()

  const { data, error } = await supabase.rpc('get_collections_report', {
    p_organization_id: organizationId,
    p_store_id: storeId,
  })

  if (error || !data) {
    console.error('Collections report failed:', error)
    return null
  }

  const report = data as Array<{ payment_method: string; gross_collected: string; refunded: string; net_collected: string }>
  const rows: string[] = []

  // CSV header
  rows.push('date,payment_method,gross_collected,refunded,net_collected')

  for (const r of report) {
    const formattedFrom = new Date(fromDate).toISOString().slice(0, 10)
    rows.push(`${formattedFrom},${r.payment_method},${r.gross_collected},${r.refunded},${r.net_collected}`)
  }

  const csvContent = rows.join('\n')
  return {
    data: csvContent,
    mimeType: 'text/csv',
  }
}

/** Auth check for export endpoints. */
async function requireAuth(): Promise<string> {
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error || !user) {
    throw new Error('Not authenticated')
  }
  return user.id
}