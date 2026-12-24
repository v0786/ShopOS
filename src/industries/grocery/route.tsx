// P07 G01 — Grocery catalogue & stock route.
//
// Entry point for grocery/kirana workflows: product catalogue, add product,
// and stock receipt with batch/expiry tracking. Wired to shared E04/E05
// engines via the grocery service layer.
import { useState, useEffect, useCallback } from 'react'
import { Button } from '../../shared/ui'
import { StatePanel } from '../../shared/patterns'
import { useWorkspace } from '../../app/providers/workspace-provider'
import {
  GroceryCatalogue,
  GroceryAddProduct,
  GroceryExpiryAlerts,
  GroceryStockReceipt,
  type GroceryProductRow,
  type GroceryReceiptPayload,
} from './index'
import {
  createGroceryProduct,
  listGroceryProducts,
  getGroceryStock,
  receiveGroceryStock,
  getGroceryExpiringBatches,
} from './service.supabase'

export function GroceryRoute({ locale }: { locale: 'en' | 'hi' | 'mr' }) {
  const context = useWorkspace()
  const organization = context?.workspace?.organization
  const store = context?.store
  const [view, setView] = useState<'catalogue' | 'add' | 'receive'>('catalogue')
  const [products, setProducts] = useState<GroceryProductRow[]>([])
  const [expiring, setExpiring] = useState<Array<{ productName: string; batchNumber: string; expiryDate: string; quantity: number; unit: 'kg' | 'g' | 'litre' | 'ml' | 'piece' }>>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadData = useCallback(async () => {
    if (!organization || !store) return
    setLoading(true)
    setError(null)
    try {
      const [productsData, stockData, expiringData] = await Promise.all([
        listGroceryProducts(organization.id),
        getGroceryStock(organization.id, store.id),
        getGroceryExpiringBatches(organization.id, store.id),
      ])

      // Merge products with stock data
      const stockMap = new Map(stockData.map((s: any) => [s.product_id, s]))
      const mergedProducts: GroceryProductRow[] = productsData.map((p: any) => {
        const stock = stockMap.get(p.id)
        // Reserved quantities are tracked per serialized unit (E05B
        // inventory_units); the branch aggregate ledger is the grocery
        // source of truth for available stock.
        const available = Number(stock?.quantity_on_hand ?? 0)
        return {
          id: p.id,
          name: p.name,
          sku: p.sku,
          unit: p.unit as 'kg' | 'g' | 'litre' | 'ml' | 'piece',
          retailPrice: p.default_selling_price,
          stockQty: available,
          isLowStock: available <= 5, // configurable threshold
        }
      })
      setProducts(mergedProducts)

      // Transform expiring batches. The service maps the get_expiring_batches
      // RPC snake_case rows to GroceryBatch (productName, batchNumber,
      // expiryDate, quantityRemaining) but carries no unit — resolve the unit
      // from the product row instead of reading a non-existent column.
      const unitById = new Map(productsData.map((p: any) => [p.id, p.unit]))
      const expiringBatches = (expiringData || []).map((b) => ({
        productName: b.productName || 'Unknown',
        batchNumber: b.batchNumber ?? '',
        expiryDate: b.expiryDate ?? '',
        quantity: Number(b.quantityRemaining ?? 0),
        unit: (unitById.get(b.productId) ?? 'piece') as 'kg' | 'g' | 'litre' | 'ml' | 'piece',
      }))
      setExpiring(expiringBatches)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load data')
    } finally {
      setLoading(false)
    }
  }, [organization, store])

  useEffect(() => {
    loadData()
  }, [loadData])

  // Listen for workspace changes
  useEffect(() => {
    const handleWorkspaceChange = () => loadData()
    window.addEventListener('shopos.workspace-changed', handleWorkspaceChange)
    return () => window.removeEventListener('shopos.workspace-changed', handleWorkspaceChange)
  }, [loadData])

  const handleAddProduct = async (product: {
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
    if (!organization) return
    setError(null)
    try {
      await createGroceryProduct({
        organizationId: organization.id,
        name: product.name,
        sku: product.sku,
        barcode: product.barcode,
        unit: product.unit,
        hsn: product.hsn,
        retailPrice: product.retailPrice,
        wholesalePrice: product.wholesalePrice,
        isLooseItem: product.isLooseItem,
        tracksBatch: product.tracksBatch,
        tracksExpiry: product.tracksExpiry,
        isTaxable: true, // default to taxable for grocery
        gstRate: 5, // default GST rate for grocery items
      })
      await loadData()
      setView('catalogue')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add product')
    }
  }

  const handleReceiveStock = async (receipt: GroceryReceiptPayload) => {
    if (!organization || !store) return
    setError(null)
    try {
      await receiveGroceryStock({
        organizationId: organization.id,
        storeId: store.id,
        supplierName: receipt.supplierName,
        invoiceNumber: receipt.invoiceNumber,
        invoiceDate: receipt.invoiceDate,
        lines: receipt.lines,
      })
      await loadData()
      setView('catalogue')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to receive stock')
    }
  }

  if (!organization || !store) {
    return (
      <div className="flex items-center justify-center h-64">
        <StatePanel
          locale={locale}
          kind="empty"
          title="No workspace selected"
          description="Please select a store from the sidebar to access grocery workflows."
        />
      </div>
    )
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

      {error && (
        <div className="rounded-lg border border-[var(--udbhav-error,#dc2626)] bg-[var(--udbhav-errorBackground,#fef2f2)] p-4 text-sm text-[var(--udbhav-error,#dc2626)]">
          {error}
        </div>
      )}

      {view === 'catalogue' && (
        <div className="space-y-4">
          {loading ? (
            <StatePanel locale={locale} kind="loading" title="Loading catalogue..." />
          ) : (
            <>
              <GroceryCatalogue products={products} onAdd={() => setView('add')} />
              <GroceryExpiryAlerts batches={expiring} />
            </>
          )}
        </div>
      )}
      {view === 'add' && <GroceryAddProduct onSave={handleAddProduct} />}
      {view === 'receive' && <GroceryStockReceipt products={products} onComplete={handleReceiveStock} />}
    </div>
  )
}
