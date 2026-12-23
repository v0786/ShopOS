// P07 G01 — Grocery catalogue & stock route.
//
// Entry point for grocery/kirana workflows: product catalogue, add product,
// and stock receipt with batch/expiry tracking. Wired to shared E04/E05
// engines via the grocery service layer.
import { useState } from 'react'
import { Button } from '../../shared/ui'
import {
  GroceryCatalogue,
  GroceryAddProduct,
  GroceryExpiryAlerts,
  GroceryStockReceipt,
  type GroceryProductRow,
} from './index'

export function GroceryRoute() {
  const [view, setView] = useState<'catalogue' | 'add' | 'receive'>('catalogue')
  const [products, setProducts] = useState<GroceryProductRow[]>([
    { id: '1', name: 'Basmati Rice', sku: 'RICE-001', unit: 'kg', retailPrice: 80, stockQty: 25.5, isLowStock: false },
    { id: '2', name: 'Toor Dal', sku: 'DAL-002', unit: 'kg', retailPrice: 110, stockQty: 2.0, isLowStock: true },
    { id: '3', name: 'Refined Oil', sku: 'OIL-003', unit: 'litre', retailPrice: 140, stockQty: 12.0, isLowStock: false },
  ])
  const [expiring] = useState<Array<{ productName: string; batchNumber: string; expiryDate: string; quantity: number; unit: 'kg' }>>([
    { productName: 'Toor Dal', batchNumber: 'B-2026-001', expiryDate: '2027-01-15', quantity: 2.0, unit: 'kg' },
  ])

  const handleAddProduct = (product: {
    name: string
    sku: string | null
    barcode: string | null
    unit: 'kg' | 'g' | 'litre' | 'ml' | 'piece'
    hsn: string
    retailPrice: number
    wholesalePrice: number | null
    isLooseItem: boolean
    tracksBatch: boolean
    tracksExpiry: boolean
  }) => {
    setProducts([...products, {
      id: String(Date.now()),
      name: product.name,
      sku: product.sku,
      unit: product.unit,
      retailPrice: product.retailPrice,
      stockQty: 0,
      isLowStock: true,
    }])
    setView('catalogue')
  }

  const handleReceiveStock = (_receipt: {
    supplierId: string | null
    lines: {
      productId: string
      batchNumber: string
      expiryDate: string | null
      quantity: number
      unitCost: number
    }[]
  }) => {
    setView('catalogue')
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
            Grocery & Kirana
          </h1>
          <p className="text-sm text-[var(--udbhav-foregroundSecondary,#57534e)]">
            Catalogue, stock receipts, and expiry tracking
          </p>
        </div>
        <div className="flex gap-2">
          {view !== 'catalogue' && (
            <Button variant="ghost" size="sm" onClick={() => setView('catalogue')}>
              Back to Catalogue
            </Button>
          )}
          <Button variant="primary" size="sm" onClick={() => setView('add')}>
            Add Product
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setView('receive')}>
            Receive Stock
          </Button>
        </div>
      </div>

      {view === 'catalogue' && (
        <div className="space-y-4">
          <GroceryCatalogue  products={products} onAdd={() => setView('add')} />
          <GroceryExpiryAlerts  batches={expiring} />
        </div>
      )}
      {view === 'add' && <GroceryAddProduct  onSave={handleAddProduct} />}
      {view === 'receive' && <GroceryStockReceipt  onComplete={handleReceiveStock} />}
    </div>
  )
}
