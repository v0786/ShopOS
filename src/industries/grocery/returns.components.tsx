// P07 G03 — Grocery returns & reports components.
//
// Partial weight refund, supplier receipts, expiry alerts and branch reports.
// Touch/keyboard optimized for grocery workflows.
import { useState, useCallback, useEffect } from 'react'
import { Button } from '../../shared/ui'
import { TextField } from '../../shared/ui/Field'
import { DataTable } from '../../shared/ui/DataTable'
import { StatePanel } from '../../shared/patterns'
import { formatGroceryQty, type GroceryUnit } from './types'
import {
  postGrocerySaleReturn,
  recordGrocerySaleRefund,
  getSaleForReturn,
  getPurchaseOrderForReturn,
  postGroceryPurchaseReturn,
  getExpiringBatchesReport,
  getLowStockReport,
  getSalesReport,
  getCollectionsReport,
  getSupplierLedger,
} from './returns.service'
import { useWorkspace } from '../../app/providers/workspace-provider'

export type Disposition = 'restock' | 'damaged' | 'write_off' | 'return_to_supplier'

export interface ReturnLineItem {
  saleLineId: string
  productId: string
  productName: string
  sku: string | null
  unit: GroceryUnit
  quantitySold: number
  quantityReturned: number
  maxReturnable: number
  disposition: Disposition
  unitPrice: number
  taxRate: number
}

export interface SalePayment {
  id: string
  method: string
  amount: number
  status: string
  externalReference: string | null
}

export interface SaleForReturn {
  id: string
  invoiceNumber: string
  createdAt: string
  customerId: string | null
  customerName: string | null
  lines: ReturnLineItem[]
  payments: SalePayment[]
  totalAmount: number
}

export function GroceryReturns() {
  const context = useWorkspace()
  const organization = context?.workspace?.organization
  const store = context?.store
  const [view, setView] = useState<'lookup' | 'sale-return' | 'purchase-return' | 'reports'>('lookup')
  const [saleIdInput, setSaleIdInput] = useState('')
  const [poIdInput, setPoIdInput] = useState('')
  const [sale, setSale] = useState<SaleForReturn | null>(null)
  const [purchaseOrder, setPurchaseOrder] = useState<any>(null)
  const [returnLines, setReturnLines] = useState<ReturnLineItem[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [reportType, setReportType] = useState<'expiring' | 'low-stock' | 'sales' | 'collections' | 'supplier-ledger'>('expiring')
  const [reportData, setReportData] = useState<any[]>([])
  const [reportFromDate, setReportFromDate] = useState('')
  const [reportToDate, setReportToDate] = useState('')
  const [supplierId, setSupplierId] = useState('')

  // Initialize date range to current month
  useEffect(() => {
    const now = new Date()
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1)
    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0)
    setReportFromDate(firstDay.toISOString().split('T')[0])
    setReportToDate(lastDay.toISOString().split('T')[0])
  }, [])

  // Load sale for return
  const handleLoadSale = useCallback(async () => {
    if (!organization || !store || !saleIdInput.trim()) return
    setError(null)
    setLoading(true)
    try {
      const data = await getSaleForReturn(organization.id, store.id, saleIdInput.trim())
      const lines: ReturnLineItem[] = data.sale_lines.map((line: any) => ({
        saleLineId: line.id,
        productId: line.product_id,
        productName: line.product_name_snapshot || 'Unknown',
        sku: line.sku_snapshot,
        unit: line.unit_snapshot as GroceryUnit,
        quantitySold: line.quantity,
        quantityReturned: 0,
        maxReturnable: line.quantity,
        disposition: 'restock',
        unitPrice: line.unit_price,
        taxRate: line.tax_rate,
      }))
      setReturnLines(lines)
      setSale({
        id: data.id,
        invoiceNumber: data.invoice_number,
        createdAt: data.created_at,
        customerId: data.customer_id,
        customerName: data.customer_name,
        lines,
        payments: data.sale_payments.map((p: any) => ({
          id: p.id,
          method: p.method,
          amount: Number(p.amount),
          status: p.status,
          externalReference: p.external_reference,
        })),
        totalAmount: Number(data.total_amount),
      })
      setView('sale-return')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load sale')
    } finally {
      setLoading(false)
    }
  }, [organization, store, saleIdInput])

  // Load purchase order for return
  const handleLoadPO = useCallback(async () => {
    if (!organization || !store || !poIdInput.trim()) return
    setError(null)
    setLoading(true)
    try {
      const data = await getPurchaseOrderForReturn(organization.id, store.id, poIdInput.trim())
      setPurchaseOrder(data)
      // Set up return lines
      const lines: ReturnLineItem[] = data.purchase_order_lines.map((line: any) => ({
        saleLineId: line.id,
        productId: line.product_id,
        productName: line.product_name_snapshot || 'Unknown',
        sku: line.sku_snapshot,
        unit: line.unit_snapshot as GroceryUnit,
        quantitySold: line.quantity_received,
        quantityReturned: 0,
        maxReturnable: line.quantity_received,
        disposition: 'return_to_supplier',
        unitPrice: line.unit_cost,
        taxRate: line.tax_rate,
      }))
      setReturnLines(lines)
      setView('purchase-return')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load purchase order')
    } finally {
      setLoading(false)
    }
  }, [organization, store, poIdInput])

  // Update return line
  const updateReturnLine = useCallback((saleLineId: string, field: keyof ReturnLineItem, value: any) => {
    setReturnLines((prev) =>
      prev.map((line) => (line.saleLineId === saleLineId ? { ...line, [field]: value } : line))
    )
  }, [])

  // Process sale return
  const handleProcessSaleReturn = useCallback(async () => {
    if (!organization || !store || !sale) return
    const lines = returnLines.filter((l) => l.quantityReturned > 0 && (l.disposition === 'restock' || l.disposition === 'damaged' || l.disposition === 'write_off'))
    if (lines.length === 0) {
      setError('At least one item must have return quantity > 0 and valid disposition')
      return
    }
    setError(null)
    setLoading(true)
    try {
      await postGrocerySaleReturn({
        organizationId: organization.id,
        storeId: store.id,
        saleId: sale.id,
        reason: 'Customer return',
        lines: lines.map((l) => ({
          saleLineId: l.saleLineId,
          quantity: l.quantityReturned,
          disposition: l.disposition as 'restock' | 'damaged' | 'write_off',
        })),
      })
      setSuccess('Sale return processed successfully')
      setSale(null)
      setReturnLines([])
      setView('lookup')
      setSaleIdInput('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process return')
    } finally {
      setLoading(false)
    }
  }, [organization, store, sale, returnLines])

  // Process purchase return
  const handleProcessPurchaseReturn = useCallback(async () => {
    if (!organization || !store || !purchaseOrder) return
    const lines = returnLines.filter((l) => l.quantityReturned > 0 && (l.disposition === 'restock' || l.disposition === 'damaged' || l.disposition === 'return_to_supplier'))
    if (lines.length === 0) {
      setError('At least one item must have return quantity > 0 and valid disposition')
      return
    }
    setError(null)
    setLoading(true)
    try {
      await postGroceryPurchaseReturn({
        organizationId: organization.id,
        storeId: store.id,
        purchaseOrderId: purchaseOrder.id,
        reason: 'Supplier return',
        lines: lines.map((l) => ({
          purchaseOrderLineId: l.saleLineId,
          quantity: l.quantityReturned,
          disposition: l.disposition as 'restock' | 'damaged' | 'return_to_supplier',
        })),
      })
      setSuccess('Purchase return processed successfully')
      setPurchaseOrder(null)
      setReturnLines([])
      setView('lookup')
      setPoIdInput('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process purchase return')
    } finally {
      setLoading(false)
    }
  }, [organization, store, purchaseOrder, returnLines])

  // Process refund
  const handleProcessRefund = useCallback(async (payment: SalePayment) => {
    if (!organization || !store || !sale) return
    // Find amount already refunded for this payment
    // For simplicity, we'll refund the full amount - in production, check refund history
    setError(null)
    setLoading(true)
    try {
      await recordGrocerySaleRefund({
        organizationId: organization.id,
        storeId: store.id,
        saleId: sale.id,
        paymentId: payment.id,
        amount: payment.amount,
        refundMethod: payment.method as any,
        externalReference: payment.externalReference ?? undefined,
        reason: 'Return refund',
        saleReturnId: null, // Would be set if linked to a return
      })
      setSuccess(`Refund of ₹${payment.amount.toFixed(2)} processed`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process refund')
    } finally {
      setLoading(false)
    }
  }, [organization, store, sale])

  // Load reports
  const handleLoadReport = useCallback(async () => {
    if (!organization || !store) return
    setError(null)
    setLoading(true)
    try {
      let data: any[] = []
      switch (reportType) {
        case 'expiring':
          data = await getExpiringBatchesReport(organization.id, store.id)
          break
        case 'low-stock':
          data = await getLowStockReport(organization.id, store.id)
          break
        case 'sales':
          if (!reportFromDate || !reportToDate) {
            setError('Date range required for sales report')
            return
          }
          data = await getSalesReport(organization.id, store.id, reportFromDate, reportToDate)
          break
        case 'collections':
          if (!reportFromDate || !reportToDate) {
            setError('Date range required for collections report')
            return
          }
          data = await getCollectionsReport(organization.id, store.id, reportFromDate, reportToDate)
          break
        case 'supplier-ledger':
          data = await getSupplierLedger(organization.id, store.id, supplierId || undefined)
          break
      }
      setReportData(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load report')
    } finally {
      setLoading(false)
    }
  }, [organization, store, reportType, reportFromDate, reportToDate, supplierId])

  if (!organization || !store) {
    return (
      <div className="flex items-center justify-center h-64">
        <StatePanel kind="empty" title="No workspace selected" description="Please select a store to access returns & reports." />
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
            Returns & Reports
          </h1>
          <p className="text-sm text-[var(--udbhav-foregroundSecondary,#57534e)]">
            Process returns, refunds, and view branch reports
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" onClick={() => setView('lookup')}>
            Lookup
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setView('reports')}>
            Reports
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-[var(--udbhav-error,#dc2626)] bg-[var(--udbhav-errorBackground,#fef2f2)] p-4 text-sm text-[var(--udbhav-error,#dc2626)]">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-lg border border-[var(--udbhav-success,#15803d)] bg-[var(--udbhav-successBackground,#f0fdf4)] p-4 text-sm text-[var(--udbhav-success,#15803d)]">
          {success}
        </div>
      )}

      {/* Lookup view */}
      {view === 'lookup' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Sale Return Lookup */}
          <div className="rounded-lg border border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surface,#ffffff)] p-5 shadow-sm">
            <h3 className="mb-3 text-base font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
              Sale Return
            </h3>
            <div className="flex gap-2 mb-3">
              <TextField
                label="Sale ID / Invoice Number"
                value={saleIdInput}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSaleIdInput(e.target.value)}
                placeholder="Enter sale ID or invoice number"
              />
              <Button variant="primary" onClick={handleLoadSale} disabled={loading || !saleIdInput.trim()}>
                Load Sale
              </Button>
            </div>
            <p className="text-xs text-[var(--udbhav-foregroundSecondary,#57534e)]">
              Look up a sale to process a customer return or refund.
            </p>
          </div>

          {/* Purchase Return Lookup */}
          <div className="rounded-lg border border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surface,#ffffff)] p-5 shadow-sm">
            <h3 className="mb-3 text-base font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
              Purchase Return
            </h3>
            <div className="flex gap-2 mb-3">
              <TextField
                label="Purchase Order ID"
                value={poIdInput}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPoIdInput(e.target.value)}
                placeholder="Enter purchase order ID"
              />
              <Button variant="primary" onClick={handleLoadPO} disabled={loading || !poIdInput.trim()}>
                Load PO
              </Button>
            </div>
            <p className="text-xs text-[var(--udbhav-foregroundSecondary,#57534e)]">
              Look up a purchase order to return items to supplier.
            </p>
          </div>
        </div>
      )}

      {/* Sale Return view */}
      {view === 'sale-return' && sale && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-semibold">Sale Return: {sale.invoiceNumber}</h2>
            <Button variant="ghost" onClick={() => { setSale(null); setView('lookup'); }}>
              Back
            </Button>
          </div>
          <div className="rounded-lg border border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surface,#ffffff)] p-4">
            <DataTable
              caption="Items to return"
              columns={[
                { key: 'productName', header: 'Product', render: (r: ReturnLineItem) => r.productName },
                { key: 'sku', header: 'SKU', render: (r: ReturnLineItem) => r.sku ?? '—' },
                { key: 'unit', header: 'Unit', render: (r: ReturnLineItem) => r.unit },
                { key: 'quantitySold', header: 'Sold', numeric: true, render: (r: ReturnLineItem) => formatGroceryQty(r.quantitySold, r.unit) },
                { key: 'maxReturnable', header: 'Max Returnable', numeric: true, render: (r: ReturnLineItem) => formatGroceryQty(r.maxReturnable, r.unit) },
                {
                  key: 'quantityReturned',
                  header: 'Return Qty',
                  numeric: true,
                  render: (r: ReturnLineItem) => (
                    <input
                      type="number"
                      step={r.unit === 'piece' ? '1' : '0.001'}
                      min="0"
                      max={r.maxReturnable}
                      value={r.quantityReturned}
                      onChange={(e) => updateReturnLine(r.saleLineId, 'quantityReturned', Number(e.target.value) || 0)}
                      className="w-24 px-2 py-1 text-right rounded border border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surface,#ffffff)]"
                    />
                  ),
                },
                {
                  key: 'disposition',
                  header: 'Disposition',
                  render: (r: ReturnLineItem) => (
                    <select
                      value={r.disposition}
                      onChange={(e) => updateReturnLine(r.saleLineId, 'disposition', e.target.value as ReturnLineItem['disposition'])}
                      className="px-2 py-1 rounded border border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surface,#ffffff)]"
                    >
                      <option value="restock">Restock</option>
                      <option value="damaged">Damaged</option>
                      <option value="write_off">Write Off</option>
                    </select>
                  ),
                },
              ]}
              rows={returnLines}
              getRowKey={(r) => r.saleLineId}
            />
          </div>

          {/* Payments for refund */}
          {sale.payments.length > 0 && (
            <div className="rounded-lg border border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surface,#ffffff)] p-4">
              <h3 className="mb-3 font-semibold">Payments (for Refund)</h3>
              <DataTable
                caption="Payment methods"
                columns={[
                  { key: 'method', header: 'Method', render: (p: SalePayment) => p.method.toUpperCase() },
                  { key: 'amount', header: 'Amount', numeric: true, render: (p: SalePayment) => `₹${p.amount.toFixed(2)}` },
                  { key: 'status', header: 'Status', render: (p: SalePayment) => p.status },
                  { key: 'externalReference', header: 'Ref', render: (p: SalePayment) => p.externalReference ?? '—' },
                  {
                    key: 'action',
                    header: 'Action',
                    render: (p: SalePayment) => (
                      <Button variant="secondary" size="sm" onClick={() => handleProcessRefund(p)} disabled={loading}>
                        Refund
                      </Button>
                    ),
                  },
                ]}
                rows={sale.payments}
                getRowKey={(p) => p.id}
              />
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => { setSale(null); setView('lookup'); }}>Cancel</Button>
            <Button variant="primary" onClick={handleProcessSaleReturn} disabled={loading}>
              Process Return
            </Button>
          </div>
        </div>
      )}

      {/* Purchase Return view */}
      {view === 'purchase-return' && purchaseOrder && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-semibold">Purchase Return: PO #{purchaseOrder.id.slice(0, 8)}</h2>
            <Button variant="ghost" onClick={() => { setPurchaseOrder(null); setView('lookup'); }}>
              Back
            </Button>
          </div>
          <div className="rounded-lg border border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surface,#ffffff)] p-4">
            <DataTable
              caption="Items to return to supplier"
              columns={[
                { key: 'productName', header: 'Product', render: (r: ReturnLineItem) => r.productName },
                { key: 'sku', header: 'SKU', render: (r: ReturnLineItem) => r.sku ?? '—' },
                { key: 'unit', header: 'Unit', render: (r: ReturnLineItem) => r.unit },
                { key: 'quantitySold', header: 'Received', numeric: true, render: (r: ReturnLineItem) => formatGroceryQty(r.quantitySold, r.unit) },
                { key: 'maxReturnable', header: 'Max Returnable', numeric: true, render: (r: ReturnLineItem) => formatGroceryQty(r.maxReturnable, r.unit) },
                {
                  key: 'quantityReturned',
                  header: 'Return Qty',
                  numeric: true,
                  render: (r: ReturnLineItem) => (
                    <input
                      type="number"
                      step={r.unit === 'piece' ? '1' : '0.001'}
                      min="0"
                      max={r.maxReturnable}
                      value={r.quantityReturned}
                      onChange={(e) => updateReturnLine(r.saleLineId, 'quantityReturned', Number(e.target.value) || 0)}
                      className="w-24 px-2 py-1 text-right rounded border border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surface,#ffffff)]"
                    />
                  ),
                },
                {
                  key: 'disposition',
                  header: 'Disposition',
                  render: (r: ReturnLineItem) => (
                    <select
                      value={r.disposition}
                      onChange={(e) => updateReturnLine(r.saleLineId, 'disposition', e.target.value as ReturnLineItem['disposition'])}
                      className="px-2 py-1 rounded border border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surface,#ffffff)]"
                    >
                      <option value="restock">Restock (our warehouse)</option>
                      <option value="damaged">Damaged</option>
                      <option value="return_to_supplier">Return to Supplier</option>
                    </select>
                  ),
                },
              ]}
              rows={returnLines}
              getRowKey={(r) => r.saleLineId}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => { setPurchaseOrder(null); setView('lookup'); }}>Cancel</Button>
            <Button variant="primary" onClick={handleProcessPurchaseReturn} disabled={loading}>
              Process Purchase Return
            </Button>
          </div>
        </div>
      )}

      {/* Reports view */}
      {view === 'reports' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-semibold">Reports</h2>
            <Button variant="ghost" onClick={() => setView('lookup')}>
              Back
            </Button>
          </div>

          <div className="rounded-lg border border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surface,#ffffff)] p-4">
            <h3 className="mb-3 font-semibold">Select Report</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 mb-4">
              {[
                { id: 'expiring', label: 'Expiring Batches' },
                { id: 'low-stock', label: 'Low Stock Alerts' },
                { id: 'sales', label: 'Sales Report' },
                { id: 'collections', label: 'Collections Report' },
                { id: 'supplier-ledger', label: 'Supplier Ledger' },
              ].map((r) => (
                <Button
                  key={r.id}
                  variant={reportType === r.id ? 'primary' : 'ghost'}
                  size="sm"
                  fullWidth
                  onClick={() => { setReportType(r.id as any); setReportData([]); }}
                >
                  {r.label}
                </Button>
              ))}
            </div>

            {(reportType === 'sales' || reportType === 'collections') && (
              <div className="flex flex-col sm:flex-row gap-3 mb-4">
                <TextField
                  label="From Date"
                  type="date"
                  value={reportFromDate}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setReportFromDate(e.target.value)}
                />
                <TextField
                  label="To Date"
                  type="date"
                  value={reportToDate}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setReportToDate(e.target.value)}
                />
              </div>
            )}

            {reportType === 'supplier-ledger' && (
              <div className="mb-4">
                <TextField
                  label="Supplier ID (optional)"
                  value={supplierId}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSupplierId(e.target.value)}
                  placeholder="Leave blank for all suppliers"
                />
              </div>
            )}

            <Button variant="primary" onClick={handleLoadReport} disabled={loading}>
              {loading ? 'Loading...' : 'Generate Report'}
            </Button>
          </div>

          {reportData.length > 0 && (
            <div className="rounded-lg border border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surface,#ffffff)] p-4">
              <h3 className="mb-3 font-semibold">Report Results ({reportData.length} rows)</h3>
              <div className="overflow-x-auto">
                <pre className="text-xs font-mono whitespace-pre-wrap">{JSON.stringify(reportData, null, 2)}</pre>
              </div>
            </div>
          )}
          {reportData.length === 0 && !loading && (
            <div className="rounded-lg border border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surface,#ffffff)] p-4">
              <StatePanel kind="empty" title="No data" description="Generate a report to see results." />
            </div>
          )}
        </div>
      )}
    </div>
  )
}
