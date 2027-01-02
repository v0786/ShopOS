// P08 M01 — Mobile & Electronics frontend components.
//
// Product catalogue, add product, serial/IMEI stock and warranty alerts UI for
// mobile/electronics workflows, wired to the shared E04/E05 engines via the
// mobile service layer.
import { useState } from 'react'
import { Button, SelectField } from '../../shared/ui'
import { TextField } from '../../shared/ui/Field'
import { DataTable } from '../../shared/ui/DataTable'
import { StatusBadge, NotificationBanner } from '../../shared/ui/Feedback'

import {
  ACCESSORY_TYPES,
  type MobileBatch,
  type Tracking,
} from './types'

export interface MobileProductRow {
  id: string
  name: string
  sku: string | null
  brand: string
  model: string
  variant: string
  imeiRequired: boolean
  serialRequired: boolean
  warrantyMonths: number
  accessoryType: string | null
  stockQty: number
  sellingPrice: string
  isLowStock: boolean
}

export function MobileCatalogue({
  products,
  onAdd,
}: {
  products: MobileProductRow[]
  onAdd: () => void
}) {
  const columns = [
    { key: 'name', header: 'Product', render: (r: MobileProductRow) => r.name },
    { key: 'brand', header: 'Brand', render: (r: MobileProductRow) => r.brand },
    { key: 'model', header: 'Model', render: (r: MobileProductRow) => r.model },
    { key: 'variant', header: 'Variant', render: (r: MobileProductRow) => r.variant },
    {
      key: 'price',
      header: 'Price',
      numeric: true,
      render: (r: MobileProductRow) => `₹${Number(r.sellingPrice || 0).toFixed(2)}`,
    },
    {
      key: 'tracking',
      header: 'Tracking',
      render: (r: MobileProductRow) =>
        r.imeiRequired || r.serialRequired ? 'IMEI/Serial' : 'Piece',
    },
    {
      key: 'stock',
      header: 'Stock',
      numeric: true,
      render: (r: MobileProductRow) => String(r.stockQty),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r: MobileProductRow) => (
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
          Mobile Catalogue
        </h2>
        <Button variant="primary" size="sm" onClick={onAdd}>
          Add Product
        </Button>
      </div>
      <DataTable
        caption="Mobile products"
        columns={columns}
        rows={products}
        getRowKey={(r) => r.id}
        emptyMessage="No mobile products yet. Add your first product."
      />
    </div>
  )
}

export function MobileAddProduct({
  onSave,
}: {
  onSave: (product: {
    name: string
    sku: string | null
    barcode: string | null
    brand: string
    model: string
    variant: string
    imeiRequired: boolean
    serialRequired: boolean
    warrantyMonths: number
    accessoryType: string | null
    sellingPrice: number
    purchasePrice: number | null
  }) => void | Promise<void>
}) {
  const [name, setName] = useState('')
  const [sku, setSku] = useState('')
  const [barcode, setBarcode] = useState('')
  const [brand, setBrand] = useState('')
  const [model, setModel] = useState('')
  const [variant, setVariant] = useState('')
  const [tracking, setTracking] = useState<Tracking>('none')
  const imeiRequired = tracking === 'imei'
  const serialRequired = tracking === 'serial'
  const [warrantyMonths, setWarrantyMonths] = useState('12')
  const [accessoryType, setAccessoryType] = useState<string | null>(null)
  const [sellingPrice, setSellingPrice] = useState('')
  const [purchasePrice, setPurchasePrice] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (saving) return
    setError(null)
    if (!name.trim()) {
      setError('Product name is required')
      return
    }
    if (!brand.trim()) {
      setError('Brand is required')
      return
    }
    if (!model.trim()) {
      setError('Model is required')
      return
    }
    const sp = Number(sellingPrice)
    if (!Number.isFinite(sp) || sp <= 0) {
      setError('Valid selling price is required')
      return
    }
    const wm = Number(warrantyMonths)
    if (!Number.isFinite(wm) || wm < 0) {
      setError('Valid warranty months is required')
      return
    }
    if (!imeiRequired && !serialRequired && !accessoryType) {
      setError('Select IMEI/serial tracking or an accessory type')
      return
    }
    setSaving(true)
    try {
      await onSave({
        name: name.trim(),
        sku: sku.trim() || null,
        barcode: barcode.trim() || null,
        brand: brand.trim(),
        model: model.trim(),
        variant: variant.trim(),
        imeiRequired,
        serialRequired,
        warrantyMonths: wm,
        accessoryType,
        sellingPrice: sp,
        purchasePrice: purchasePrice.trim() ? Number(purchasePrice) : null,
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save product')
    } finally {
      setSaving(false)
    }
  }

  const isDevice = !accessoryType

  return (
    <div className="rounded-lg border border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surface,#ffffff)] p-5 shadow-sm">
      <h3 className="mb-3 text-base font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
        Add Mobile Product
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
          <TextField
            label="Brand"
            required
            value={brand}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setBrand(e.target.value)}
          />
        </div>
        <div className="sm:col-span-1">
          <TextField
            label="Model"
            required
            value={model}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setModel(e.target.value)}
          />
        </div>
        <div className="sm:col-span-1">
          <TextField
            label="Variant"
            value={variant}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setVariant(e.target.value)}
          />
        </div>
        <div className="sm:col-span-1">
          <SelectField
            label="Accessory Type"
            value={accessoryType ?? ''}
            options={[{ value: '', label: 'None (device)' }, ...ACCESSORY_TYPES.map((a) => ({ value: a, label: a }))]}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => {
              setAccessoryType(e.target.value || null)
              setTracking('none')
            }}
            hint="Select an accessory type for non-device items"
          />
        </div>
        <div className="sm:col-span-1">
          <div className="flex items-start gap-3 pt-1">
            <input
              id="imei-required"
              type="checkbox"
              checked={imeiRequired}
              onChange={(e) => setTracking(e.currentTarget.checked ? 'imei' : 'none')}
              disabled={!isDevice}
            />
            <label htmlFor="imei-required" className="text-sm cursor-pointer" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
              IMEI required
            </label>
          </div>
        </div>
        <div className="sm:col-span-1">
          <div className="flex items-start gap-3 pt-1">
            <input
              id="serial-required"
              type="checkbox"
              checked={serialRequired}
              onChange={(e) => setTracking(e.currentTarget.checked ? 'serial' : 'none')}
              disabled={!isDevice}
            />
            <label htmlFor="serial-required" className="text-sm cursor-pointer" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
              Serial required
            </label>
          </div>
        </div>
        <div className="sm:col-span-1">
          <TextField
            label="Warranty (months)"
            type="number"
            value={warrantyMonths}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setWarrantyMonths(e.target.value)}
          />
        </div>
        <div className="sm:col-span-1">
          <TextField
            label="Selling Price (₹)"
            type="number"
            min="0.01"
            step="0.01"
            required
            value={sellingPrice}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSellingPrice(e.target.value)}
          />
        </div>
        <div className="sm:col-span-1">
          <TextField
            label="Purchase Price (₹)"
            type="number"
            value={purchasePrice}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPurchasePrice(e.target.value)}
          />
        </div>
        <div className="col-span-3 flex justify-end pt-3">
          <Button variant="primary" type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Save Product'}
          </Button>
        </div>
      </form>
    </div>
  )
}

export function MobileSerialStock({
  stock,
  onReserve,
}: {
  stock: MobileBatch[]
  onReserve?: (unitId: string) => void
}) {
  if (stock.length === 0) return null
  return (
    <div className="space-y-3">
      <h3 className="text-base font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
        Serial / IMEI Stock
      </h3>
      <DataTable
        caption="Tracked mobile units"
        columns={[
          { key: 'imei', header: 'IMEI / Serial', render: (r: MobileBatch) => r.imei ?? r.serialNumber ?? '—' },
          { key: 'status', header: 'Status', render: (r: MobileBatch) => (
            <StatusBadge
              tone={r.status === 'in_stock' ? 'success' : r.status === 'sold' ? 'error' : 'warning'}
              label={r.status.replace('_', ' ')}
            />
          )},
          { key: 'cost', header: 'Cost Basis', numeric: true, render: (r: MobileBatch) => `₹${r.costBasis.toFixed(2)}` },
          {
            key: 'action',
            header: 'Action',
            render: (r: MobileBatch) =>
              r.status === 'in_stock' && onReserve ? (
                <Button variant="secondary" size="sm" onClick={() => onReserve(r.id)}>
                  Reserve
                </Button>
              ) : null,
          },
        ]}
        rows={stock}
        getRowKey={(r) => r.id}
      />
    </div>
  )
}

export function MobileWarrantyAlerts({
  products,
}: {
  products: Array<{ id: string; name: string; warrantyMonths: number; stockQty: number }>
}) {
  const expiring = products.filter((p) => p.warrantyMonths > 0 && p.warrantyMonths <= 12 && p.stockQty > 0)
  if (expiring.length === 0) return null
  return (
    <NotificationBanner
      tone="info"
      title="Warranty products in stock"
      message={
        expiring.length === 1
          ? `${expiring[0].name} has ${expiring[0].warrantyMonths}-month warranty coverage`
          : `${expiring.length} products with active warranty coverage are in stock`
      }
    />
  )
}
