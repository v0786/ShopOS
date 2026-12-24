// P07 G01 — Grocery frontend components.
//
// Product catalogue and stock receipt UI for grocery/kirana workflows,
// wired to the shared E04/E05 engines via the grocery service layer.
import { useState } from 'react'
import { Button } from '../../shared/ui'
import { TextField, SelectField } from '../../shared/ui/Field'
import { DataTable } from '../../shared/ui/DataTable'
import { StatusBadge } from '../../shared/ui/Feedback'
import {
  GROCERY_UNITS,
  formatGroceryQty,
  type GroceryUnit,
} from './types'

export interface GroceryProductRow {
  id: string
  name: string
  sku: string | null
  unit: GroceryUnit
  retailPrice: number
  stockQty: number
  isLowStock: boolean
}

export function GroceryCatalogue({
  products,
  onAdd,
}: {
  products: GroceryProductRow[]
  onAdd: () => void
}) {
  const columns = [
    { key: 'name', header: 'Product', render: (r: GroceryProductRow) => r.name },
    { key: 'sku', header: 'SKU', render: (r: GroceryProductRow) => r.sku ?? '—' },
    {
      key: 'unit',
      header: 'Unit',
      render: (r: GroceryProductRow) => r.unit,
    },
    {
      key: 'price',
      header: 'Retail Price',
      numeric: true,
      render: (r: GroceryProductRow) => `₹${r.retailPrice.toFixed(2)}`,
    },
    {
      key: 'stock',
      header: 'Stock',
      numeric: true,
      render: (r: GroceryProductRow) => formatGroceryQty(r.stockQty, r.unit),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r: GroceryProductRow) => (
        <StatusBadge
          tone={r.isLowStock ? 'warning' : 'success'}
          label={r.isLowStock ? 'Low stock' : 'OK'}
        />
      ),
    },
  ]

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <h2 className="text-xl font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
          Grocery Catalogue
        </h2>
        <Button variant="primary" size="sm" onClick={onAdd}>
          Add Product
        </Button>
      </div>
      <DataTable
        caption="Grocery products"
        columns={columns}
        rows={products}
        getRowKey={(r) => r.id}
        emptyMessage="No grocery products yet. Add your first product."
      />
    </div>
  )
}

export function GroceryUnitPicker({
  value,
  onChange,
}: {
  value: GroceryUnit
  onChange: (unit: GroceryUnit) => void
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {GROCERY_UNITS.map((u) => (
        <Button
          key={u.id}
          variant={value === u.id ? 'primary' : 'ghost'}
          size="sm"
          onClick={() => onChange(u.id)}
        >
          {u.label}
        </Button>
      ))}
    </div>
  )
}

export function GroceryAddProduct({
  onSave,
}: {
  onSave: (product: {
    name: string
    sku: string | null
    barcode: string | null
    unit: GroceryUnit
    hsn: string
    retailPrice: number
    wholesalePrice: number | null
    isLooseItem: boolean
    tracksBatch: boolean
    tracksExpiry: boolean
  }) => void
}) {
  const [name, setName] = useState('')
  const [sku, setSku] = useState('')
  const [barcode, setBarcode] = useState('')
  const [unit, setUnit] = useState<GroceryUnit>('piece')
  const [hsn, setHsn] = useState('')
  const [retailPrice, setRetailPrice] = useState('')
  const [wholesalePrice, setWholesalePrice] = useState('')
  const [isLooseItem, setIsLooseItem] = useState(false)
  const [tracksBatch, setTracksBatch] = useState(false)
  const [tracksExpiry, setTracksExpiry] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!name.trim()) {
      setError('Product name is required')
      return
    }
    const rp = Number(retailPrice)
    if (!Number.isFinite(rp) || rp <= 0) {
      setError('Valid retail price is required')
      return
    }
    onSave({
      name: name.trim(),
      sku: sku.trim() || null,
      barcode: barcode.trim() || null,
      unit,
      hsn: hsn.trim(),
      retailPrice: rp,
      wholesalePrice: wholesalePrice.trim() ? Number(wholesalePrice) : null,
      isLooseItem,
      tracksBatch,
      tracksExpiry,
    })
  }

  return (
    <div className="rounded-lg border border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surface,#ffffff)] p-5 shadow-sm">
      <h3 className="mb-3 text-base font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
        Add Grocery Product
      </h3>
      {error && (
        <div className="mb-3 p-2 rounded text-xs text-[var(--udbhav-error,#dc2626)] bg-[var(--udbhav-errorBackground,#fef2f2)]">
          {error}
        </div>
      )}
      <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <div className="col-span-2 sm:col-span-1">
          <TextField
            label="Product Name"
            required
            value={name}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setName(e.target.value)}
          />
        </div>
        <div className="sm:col-span-1">
          <TextField
            label="SKU"
            value={sku}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSku(e.target.value)}
          />
        </div>
        <div className="sm:col-span-1">
          <TextField
            label="Barcode"
            value={barcode}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setBarcode(e.target.value)}
          />
        </div>
        <div className="sm:col-span-1">
          <div className="flex flex-col gap-1 mb-2">
            <label className="text-xs font-medium" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
              Unit
            </label>
            <GroceryUnitPicker value={unit} onChange={setUnit} />
          </div>
        </div>
        <div className="sm:col-span-1">
          <TextField
            label="HSN Code"
            value={hsn}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setHsn(e.target.value)}
          />
        </div>
        <div className="sm:col-span-1">
          <TextField
            label="Retail Price (₹)"
            type="number"
            required
            value={retailPrice}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRetailPrice(e.target.value)}
          />
        </div>
        <div className="sm:col-span-1">
          <TextField
            label="Wholesale Price (₹)"
            type="number"
            value={wholesalePrice}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setWholesalePrice(e.target.value)}
          />
        </div>
        <div className="col-span-3 flex items-start gap-3 pt-1">
          <input
            id="loose-item"
            type="checkbox"
            checked={isLooseItem}
            onChange={(e) => setIsLooseItem(e.currentTarget.checked)}
          />
          <label htmlFor="loose-item" className="text-sm cursor-pointer">
            Loose item (sold by weight)
          </label>
        </div>
        <div className="col-span-3 flex items-start gap-3 pt-1">
          <input
            id="tracks-batch"
            type="checkbox"
            checked={tracksBatch}
            onChange={(e) => setTracksBatch(e.currentTarget.checked)}
          />
          <label htmlFor="tracks-batch" className="text-sm cursor-pointer">
            Track batches
          </label>
        </div>
        <div className="col-span-3 flex items-start gap-3 pt-1">
          <input
            id="tracks-expiry"
            type="checkbox"
            checked={tracksExpiry}
            onChange={(e) => setTracksExpiry(e.currentTarget.checked)}
          />
          <label htmlFor="tracks-expiry" className="text-sm cursor-pointer">
            Track expiry dates
          </label>
        </div>
        <div className="col-span-3 flex justify-end pt-3">
          <Button variant="primary" type="submit">
            Save Product
          </Button>
        </div>
      </form>
    </div>
  )
}

/** Payload matching ReceiveGroceryStockRequest (supplier name + invoice identity). */
export interface GroceryReceiptPayload {
  supplierName: string
  invoiceNumber: string
  invoiceDate: string
  lines: {
    productId: string
    quantity: number
    unitCost: number
    batchNumber: string
    expiryDate: string | null
  }[]
}

export function GroceryStockReceipt({
  products,
  onComplete,
}: {
  products: GroceryProductRow[]
  onComplete: (receipt: GroceryReceiptPayload) => void
}) {
  const [supplierName, setSupplierName] = useState('')
  const [invoiceNumber, setInvoiceNumber] = useState('')
  const [invoiceDate, setInvoiceDate] = useState('')
  const [lines, setLines] = useState<Array<{
    id: string
    productId: string
    batchNumber: string
    expiryDate: string | null
    quantity: number
    unitCost: number
  }>>([{ id: '1', productId: '', batchNumber: '', expiryDate: null, quantity: 1, unitCost: 0 }])
  const [error, setError] = useState<string | null>(null)

  const addLine = () => {
    setLines([...lines, { id: String(Date.now()), productId: '', batchNumber: '', expiryDate: null, quantity: 1, unitCost: 0 }])
  }

  const removeLine = (id: string) => {
    if (lines.length <= 1) return
    setLines(lines.filter((l) => l.id !== id))
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!supplierName.trim()) {
      setError('Supplier name is required')
      return
    }
    if (!invoiceNumber.trim()) {
      setError('Invoice number is required')
      return
    }
    if (!invoiceDate) {
      setError('Invoice date is required')
      return
    }
    if (lines.some((l) => !l.productId)) {
      setError('Each line needs a product')
      return
    }
    onComplete({
      supplierName: supplierName.trim(),
      invoiceNumber: invoiceNumber.trim(),
      invoiceDate,
      lines: lines.map(({ productId, quantity, unitCost, batchNumber, expiryDate }) => ({
        productId, quantity, unitCost, batchNumber, expiryDate,
      })),
    })
  }

  const productOptions = products.map((p) => ({
    value: p.id,
    label: p.sku ? `${p.name} (${p.sku})` : p.name,
  }))

  return (
    <div className="rounded-lg border border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surface,#ffffff)] p-5 shadow-sm">
      <h3 className="mb-3 text-base font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
        Stock Receipt
      </h3>
      {error && (
        <div className="mb-3 p-2 rounded text-xs text-[var(--udbhav-error,#dc2626)] bg-[var(--udbhav-errorBackground,#fef2f2)]">
          {error}
        </div>
      )}
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <TextField
            label="Supplier name"
            required
            value={supplierName}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSupplierName(e.target.value)}
          />
          <TextField
            label="Invoice number"
            required
            value={invoiceNumber}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setInvoiceNumber(e.target.value)}
          />
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
              Invoice date<span aria-hidden="true" className="ml-0.5 text-[color:var(--udbhav-errorText,#b91c1c)]">*</span>
            </label>
            <input
              type="date"
              required
              value={invoiceDate}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setInvoiceDate(e.target.value)}
              className="min-h-11 w-full rounded-md border border-[var(--udbhav-controlBorder,#78716c)] px-3 py-2 text-sm bg-[var(--udbhav-surface,#ffffff)]"
            />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr style={{ borderBottom: '1px solid var(--udbhav-border,#e7e5e4)' }}>
                <th className="px-3 py-2 text-left text-xs font-semibold">Product</th>
                <th className="px-3 py-2 text-left text-xs font-semibold">Batch #</th>
                <th className="px-3 py-2 text-left text-xs font-semibold">Expiry</th>
                <th className="px-3 py-2 text-right text-xs font-semibold">Qty</th>
                <th className="px-3 py-2 text-right text-xs font-semibold">Unit Cost</th>
                <th className="px-3 py-2 text-right text-xs font-semibold"></th>
              </tr>
            </thead>
            <tbody>
              {lines.map((line) => (
                <tr key={line.id} style={{ borderBottom: '1px solid var(--udbhav-border,#e7e5e4)' }}>
                  <td className="px-3 py-2">
                    <SelectField
                      label="Product"
                      options={productOptions}
                      value={line.productId}
                      onChange={(e: React.ChangeEvent<HTMLSelectElement>) => {
                        const idx = lines.findIndex((l) => l.id === line.id)
                        const next = [...lines]
                        next[idx].productId = e.target.value
                        setLines(next)
                      }}
                    />
                  </td>
                  <td className="px-3 py-2">
                    <TextField
                      label="Batch"
                      value={line.batchNumber}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                        const idx = lines.findIndex((l) => l.id === line.id)
                        const next = [...lines]
                        next[idx].batchNumber = e.target.value
                        setLines(next)
                      }}
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="date"
                      value={line.expiryDate || ''}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                        const idx = lines.findIndex((l) => l.id === line.id)
                        const next = [...lines]
                        next[idx].expiryDate = e.target.value || null
                        setLines(next)
                      }}
                      className="w-full rounded-md border border-[var(--udbhav-border,#e7e5e4)] px-2 py-1 bg-[var(--udbhav-surface,#ffffff)]"
                    />
                  </td>
                  <td className="px-3 py-2 text-right">
                    <input
                      type="number"
                      step="0.001"
                      value={line.quantity}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                        const idx = lines.findIndex((l) => l.id === line.id)
                        const next = [...lines]
                        next[idx].quantity = Number(e.target.value) || 0
                        setLines(next)
                      }}
                      className="w-full rounded-md border border-[var(--udbhav-border,#e7e5e4)] px-2 py-1 text-right bg-[var(--udbhav-surface,#ffffff)]"
                    />
                  </td>
                  <td className="px-3 py-2 text-right">
                    <input
                      type="number"
                      step="0.01"
                      value={line.unitCost}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                        const idx = lines.findIndex((l) => l.id === line.id)
                        const next = [...lines]
                        next[idx].unitCost = Number(e.target.value) || 0
                        setLines(next)
                      }}
                      className="w-full rounded-md border border-[var(--udbhav-border,#e7e5e4)] px-2 py-1 text-right bg-[var(--udbhav-surface,#ffffff)]"
                    />
                  </td>
                  <td className="px-3 py-2 text-right">
                    <Button variant="ghost" size="sm" onClick={() => removeLine(line.id)}>
                      ×
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex justify-between pt-3">
          <Button variant="ghost" size="sm" onClick={addLine}>
            Add Line
          </Button>
          <Button variant="primary" type="submit">
            Receive Stock
          </Button>
        </div>
      </form>
    </div>
  )
}

export function GroceryExpiryAlerts({
  batches,
}: {
  batches: Array<{
    productName: string
    batchNumber: string
    expiryDate: string
    quantity: number
    unit: GroceryUnit
  }>
}) {
  if (batches.length === 0) return null
  return (
    <div className="rounded-lg border border-[var(--udbhav-warning,#ca8a04)] bg-[var(--udbhav-warningBackground,#fbfbdc)] p-4">
      <h3 className="mb-2 text-sm font-semibold" style={{ color: '#854d0e' }}>
        Expiring Soon
      </h3>
      <DataTable
        caption="Expiring batches"
        columns={[
          { key: 'product', header: 'Product', render: (r) => r.productName },
          { key: 'batch', header: 'Batch', render: (r) => r.batchNumber },
          { key: 'expiry', header: 'Expiry', render: (r) => r.expiryDate },
          { key: 'qty', header: 'Qty', numeric: true, render: (r) => formatGroceryQty(r.quantity, r.unit) },
        ]}
        rows={batches}
        getRowKey={(r) => `${r.productName}-${r.batchNumber}`}
      />
    </div>
  )
}
