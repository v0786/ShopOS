// P07 G02 — Grocery POS (billing & counter UX) components.
//
// Fast barcode/weight cart, mixed/partial payment, receipt, atomic stock and tax.
// Touch/keyboard optimized for grocery counter workflows.
import { useState, useCallback, useEffect, useRef, useMemo } from 'react'
import { Button } from '../../shared/ui'
import { DataTable } from '../../shared/ui/DataTable'
import { StatePanel } from '../../shared/patterns'
import { formatGroceryQty, type GroceryUnit } from './types'
import {
  lookupProductByBarcode,
  searchProducts,
  getProductStock,
  postGrocerySale,
  getGroceryInvoiceSnapshot,
  calculateLineTotals,
  QUICK_TENDER_AMOUNTS,
  TENDER_METHOD_LABELS,
  type TenderMethod,
} from './pos.service'
import { useWorkspace } from '../../app/providers/workspace-provider'
import { formatThermalReceipt } from '../../modules/sale/service'

export interface PosCartItem {
  id: string
  productId: string
  productName: string
  sku: string | null
  barcode: string | null
  unit: GroceryUnit
  unitPrice: number
  quantity: number
  discountAmount: number
  taxRate: number
  isTaxable: boolean
  isLooseItem: boolean
  inventoryUnitId?: string | null
}

export interface PosCart {
  items: PosCartItem[]
  customerId: string | null
  customerName: string | null
  interState: boolean
}

export interface PosSaleResult {
  saleId: string
  invoiceNumber: string
  totalAmount: number
  receipt: string
}

const TENDER_METHODS: TenderMethod[] = ['cash', 'upi', 'card', 'bank_transfer', 'credit', 'other']

export function GroceryPos() {
  const context = useWorkspace()
  const organization = context?.workspace?.organization
  const store = context?.store
  const [cart, setCart] = useState<PosCart>({ items: [], customerId: null, customerName: null, interState: false })
  const [view, setView] = useState<'cart' | 'payment' | 'receipt'>('cart')
  const [barcodeInput, setBarcodeInput] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<Array<{ id: string; name: string; sku: string | null; barcode: string | null; unit: string; default_selling_price: number; default_purchase_price: number | null; is_taxable: boolean; gst_rate: number | null; is_loose_item: boolean; tracks_batch: boolean; tracks_expiry: boolean }>>([])
  const [weightInput, setWeightInput] = useState('')
  const [paymentAmount, setPaymentAmount] = useState('0')
  const [paymentMethod, setPaymentMethod] = useState<TenderMethod>('cash')
  const [tenders, setTenders] = useState<Array<{ method: TenderMethod; amount: number; externalReference?: string }>>([])
  const [saleResult, setSaleResult] = useState<PosSaleResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showSearch, setShowSearch] = useState(false)
  const barcodeInputRef = useRef<HTMLInputElement>(null)

  // Focus barcode input on mount and when returning to cart view
  useEffect(() => {
    barcodeInputRef.current?.focus()
  }, [view])

  // Add product to cart
  const addProductToCart = useCallback(async (product: any) => {
    if (!organization || !store) return

    // Check stock availability
    const stock = await getProductStock(organization.id, store.id, product.id)
    if (stock.available <= 0 && !product.is_loose_item) {
      setError(`Out of stock: ${product.name}`)
      return
    }

    const unit = product.unit as GroceryUnit
    const isLoose = product.is_loose_item || unit !== 'piece'

    const newItem: PosCartItem = {
      id: crypto.randomUUID(),
      productId: product.id,
      productName: product.name,
      sku: product.sku,
      barcode: product.barcode,
      unit,
      unitPrice: product.default_selling_price,
      quantity: isLoose ? 0 : 1,
      discountAmount: 0,
      taxRate: product.gst_rate ?? 0,
      isTaxable: product.is_taxable,
      isLooseItem: isLoose,
    }

    setCart((prev) => {
      // Check if product already in cart
      const existingIndex = prev.items.findIndex((item) => item.productId === product.id)
      if (existingIndex >= 0) {
        const updated = [...prev.items]
        if (isLoose) {
          // For loose items, we don't auto-increment quantity
        } else {
          updated[existingIndex] = { ...updated[existingIndex], quantity: updated[existingIndex].quantity + 1 }
        }
        return { ...prev, items: updated }
      }
      return { ...prev, items: [...prev.items, newItem] }
    })

    // Focus quantity/weight input for the new item
    setTimeout(() => {
      const input = document.querySelector(`[data-item-id="${newItem.id}"] input`) as HTMLInputElement
      input?.focus()
    }, 50)
  }, [organization, store])

  // Auto-search when query changes
  useEffect(() => {
    if (!organization || !searchQuery.trim()) {
      setSearchResults([])
      return
    }
    const timer = setTimeout(async () => {
      try {
        const results = await searchProducts(organization.id, searchQuery)
        setSearchResults(results)
        setShowSearch(results.length > 0)
      } catch {
        setSearchResults([])
      }
    }, 300)
    return () => clearTimeout(timer)
  }, [organization, searchQuery])

  // Handle barcode scan/entry
  const handleBarcodeSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault()
    if (!organization || !store || !barcodeInput.trim()) return

    setError(null)
    setLoading(true)
    try {
      const product = await lookupProductByBarcode(organization.id, barcodeInput.trim())
      if (product) {
        await addProductToCart(product)
        setBarcodeInput('')
      } else {
        setError('Product not found for barcode: ' + barcodeInput.trim())
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to look up product')
    } finally {
      setLoading(false)
      barcodeInputRef.current?.focus()
    }
  }, [organization, store, barcodeInput, addProductToCart])

  // Update item quantity
  const updateItemQuantity = useCallback((itemId: string, quantity: number) => {
    setCart((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        item.id === itemId ? { ...item, quantity: Math.max(0, quantity) } : item
      ),
    }))
  }, [])

  // Update item weight (for loose items)
  const updateItemWeight = useCallback((itemId: string, weight: number) => {
    setCart((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        item.id === itemId ? { ...item, quantity: Math.max(0, weight) } : item
      ),
    }))
  }, [])

  // Update item discount
  const updateItemDiscount = useCallback((itemId: string, discount: number) => {
    setCart((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        item.id === itemId ? { ...item, discountAmount: Math.max(0, discount) } : item
      ),
    }))
  }, [])

  // Remove item from cart
  const removeItem = useCallback((itemId: string) => {
    setCart((prev) => ({
      ...prev,
      items: prev.items.filter((item) => item.id !== itemId),
    }))
  }, [])

  // Clear cart
  const clearCart = useCallback(() => {
    setCart({ items: [], customerId: null, customerName: null, interState: false })
    setTenders([])
    setPaymentAmount('0')
    setSaleResult(null)
    setError(null)
    barcodeInputRef.current?.focus()
  }, [])

  // Calculate cart totals
  const cartTotals = useMemo(() => {
    const lines = cart.items.map((item) => ({
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      discountAmount: item.discountAmount,
      taxRate: item.taxRate,
      isTaxable: item.isTaxable,
    }))
    return calculateLineTotals(lines)
  }, [cart.items])

  // Handle payment
  const handleAddTender = useCallback(() => {
    const amount = Number(paymentAmount)
    if (!Number.isFinite(amount) || amount <= 0) return

    setTenders((prev) => [...prev, { method: paymentMethod, amount }])
    setPaymentAmount('0')
  }, [paymentAmount, paymentMethod])

  const handleRemoveTender = useCallback((index: number) => {
    setTenders((prev) => prev.filter((_, i) => i !== index))
  }, [])

  const tenderTotal = useMemo(() => tenders.reduce((sum, t) => sum + t.amount, 0), [tenders])
  const changeDue = Math.max(0, tenderTotal - cartTotals.grandTotal)
  const canCompleteSale = cart.items.length > 0 && tenderTotal >= cartTotals.grandTotal - 0.01 // allow small rounding

  const handleCompleteSale = useCallback(async () => {
    if (!organization || !store || cart.items.length === 0) return

    setError(null)
    setLoading(true)
    try {
      const lines = cart.items.map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        discountAmount: item.discountAmount,
        taxRate: item.taxRate,
        isTaxable: item.isTaxable,
        inventoryUnitId: item.inventoryUnitId ?? null,
      }))

      const result = await postGrocerySale({
        organizationId: organization.id,
        storeId: store.id,
        customerId: cart.customerId,
        lines,
        tenders,
        interState: cart.interState,
      })

      // Get invoice snapshot for receipt
      const invoice = await getGroceryInvoiceSnapshot(organization.id, store.id, result.sale_id)

      const receipt = formatThermalReceipt(
        invoice,
        organization.name ?? 'ShopOS',
        '80mm',
      )

      setSaleResult({
        saleId: result.sale_id,
        invoiceNumber: invoice.sale?.invoice_number ?? '',
        totalAmount: result.total_amount,
        receipt,
      })
      setView('receipt')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to complete sale')
    } finally {
      setLoading(false)
    }
  }, [organization, store, cart, tenders])

  const handleNewSale = useCallback(() => {
    clearCart()
    setView('cart')
  }, [clearCart])

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return

      switch (e.key) {
        case 'F2':
          e.preventDefault()
          barcodeInputRef.current?.focus()
          break
        case 'F8':
          e.preventDefault()
          if (view === 'cart' && canCompleteSale) {
            setView('payment')
          } else if (view === 'payment' && canCompleteSale) {
            handleCompleteSale()
          }
          break
        case 'Escape':
          if (view === 'payment') setView('cart')
          else if (view === 'receipt') handleNewSale()
          break
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [view, canCompleteSale, handleCompleteSale, handleNewSale])

  if (!organization || !store) {
    return (
      <div className="flex items-center justify-center h-64">
        <StatePanel kind="empty" title="No workspace selected" description="Please select a store to access POS." />
      </div>
    )
  }

  return (
    <div className="h-[calc(100vh-8rem)] flex flex-col">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-4 p-4 bg-[var(--udbhav-surface,#ffffff)] rounded-lg border border-[var(--udbhav-border,#e7e5e4)]">
        <div>
          <h1 className="text-xl font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
            Grocery POS
          </h1>
          <p className="text-sm text-[var(--udbhav-foregroundSecondary,#57534e)]">
            {organization.name} · {store.name} · {cart.items.length} items
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" onClick={clearCart} disabled={cart.items.length === 0}>
            Clear Cart (Esc)
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setView('cart')}>
            Cart (F2)
          </Button>
          {view === 'cart' && canCompleteSale && (
            <Button variant="primary" size="sm" onClick={() => setView('payment')}>
              Payment (F8)
            </Button>
          )}
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-lg border border-[var(--udbhav-error,#dc2626)] bg-[var(--udbhav-errorBackground,#fef2f2)] text-sm text-[var(--udbhav-error,#dc2626)]">
          {error}
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Cart view */}
        {view === 'cart' && (
          <div className="flex flex-col h-full">
            {/* Barcode/Scanner input */}
            <div className="mb-3 p-3 bg-[var(--udbhav-surface,#ffffff)] rounded-lg border border-[var(--udbhav-border,#e7e5e4)]">
              <form onSubmit={handleBarcodeSubmit} className="flex gap-2">
                <label htmlFor="barcode-input" className="sr-only">Barcode / SKU</label>
                <input
                  ref={barcodeInputRef}
                  id="barcode-input"
                  type="text"
                  value={barcodeInput}
                  onChange={(e) => setBarcodeInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && !barcodeInput && setSearchQuery((e.target as HTMLInputElement).value)}
                  placeholder="Scan barcode or type SKU... (F2 to focus)"
                  className="flex-1 min-h-11 px-3 py-2 text-lg rounded-md border border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surface,#ffffff)] focus-visible:outline-2 focus-visible:outline-offset-2"
                  style={{ outlineColor: 'var(--udbhav-borderFocus,#22c55e)' }}
                  autoComplete="off"
                  spellCheck={false}
                />
                <Button type="submit" variant="primary" size="lg" disabled={loading || !barcodeInput.trim()}>
                  Add
                </Button>
              </form>
              {/* Search results dropdown */}
              {showSearch && searchResults.length > 0 && (
                <div className="mt-2 absolute z-10 w-full max-h-60 overflow-y-auto bg-[var(--udbhav-surface,#ffffff)] rounded-md border border-[var(--udbhav-border,#e7e5e4)] shadow-lg">
                  {searchResults.map((product) => (
                    <button
                      key={product.id}
                      onClick={() => {
                        addProductToCart(product)
                        setSearchQuery('')
                        setSearchResults([])
                        setShowSearch(false)
                      }}
                      className="w-full px-3 py-2 text-left text-sm hover:bg-[var(--udbhav-surfaceHover,#f5f5f4)] border-b border-[var(--udbhav-border,#e7e5e4)] last:border-0"
                    >
                      <div className="font-medium">{product.name}</div>
                      <div className="text-xs text-[var(--udbhav-foregroundSecondary,#57534e)]">
                        {product.sku ? `SKU: ${product.sku}` : product.barcode ? `Barcode: ${product.barcode}` : ''}
                        · ₹{product.default_selling_price.toFixed(2)}/{product.unit}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Cart items */}
            <div className="flex-1 overflow-y-auto">
              {cart.items.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-[var(--udbhav-foregroundSecondary,#57534e)]">
                  <div className="text-6xl mb-2">🛒</div>
                  <p className="text-lg">Cart is empty</p>
                  <p className="text-sm">Scan a barcode or search for a product</p>
                </div>
              ) : (
                <div className="space-y-2 p-2">
                  {cart.items.map((item) => (
                    <div
                      key={item.id}
                      className="bg-[var(--udbhav-surface,#ffffff)] rounded-lg border border-[var(--udbhav-border,#e7e5e4)] p-3"
                      data-item-id={item.id}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="font-medium truncate">{item.productName}</div>
                          <div className="text-xs text-[var(--udbhav-foregroundSecondary,#57534e)]">
                            {item.sku && `SKU: ${item.sku}`} {item.barcode && `· Barcode: ${item.barcode}`}
                            · ₹{item.unitPrice.toFixed(2)}/{item.unit}
                            {item.isTaxable && ` · GST ${item.taxRate}%`}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          {item.isLooseItem ? (
                            <>
                              <label className="text-xs text-[var(--udbhav-foregroundSecondary,#57534e)]">
                                Weight ({item.unit})
                              </label>
                              <input
                                type="number"
                                step={item.unit === 'kg' || item.unit === 'litre' ? '0.001' : '0.1'}
                                value={weightInput || item.quantity}
                                onChange={(e) => {
                                  const val = Number(e.target.value) || 0
                                  setWeightInput(String(val))
                                  updateItemWeight(item.id, val)
                                }}
                                onBlur={() => setWeightInput('')}
                                className="w-24 px-2 py-1 text-right rounded border border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surface,#ffffff)]"
                                placeholder="0"
                              />
                            </>
                          ) : (
                            <>
                              <label className="text-xs text-[var(--udbhav-foregroundSecondary,#57534e)]">Qty</label>
                              <input
                                type="number"
                                step="1"
                                min="0"
                                value={item.quantity}
                                onChange={(e) => updateItemQuantity(item.id, Number(e.target.value) || 0)}
                                className="w-16 px-2 py-1 text-right rounded border border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surface,#ffffff)]"
                              />
                            </>
                          )}
                          <label className="text-xs text-[var(--udbhav-foregroundSecondary,#57534e)]">Disc ₹</label>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={item.discountAmount}
                            onChange={(e) => updateItemDiscount(item.id, Number(e.target.value) || 0)}
                            className="w-20 px-2 py-1 text-right rounded border border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surface,#ffffff)]"
                          />
                          <div className="text-right min-w-[80px]">
                            <div className="font-semibold">
                              ₹{(item.quantity * item.unitPrice - item.discountAmount).toFixed(2)}
                            </div>
                          </div>
                          <Button variant="ghost" size="sm" onClick={() => removeItem(item.id)} aria-label="Remove item">
                            ×
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Cart totals */}
            {cart.items.length > 0 && (
              <div className="mt-4 p-4 bg-[var(--udbhav-surface,#ffffff)] rounded-lg border border-[var(--udbhav-border,#e7e5e4)]">
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>Subtotal</div>
                  <div className="text-right font-medium">₹{cartTotals.subtotal.toFixed(2)}</div>
                  {cartTotals.totalDiscount > 0 && (
                    <>
                      <div className="text-[var(--udbhav-success,#15803d)]">Discount</div>
                      <div className="text-right text-[var(--udbhav-success,#15803d)]">-₹{cartTotals.totalDiscount.toFixed(2)}</div>
                    </>
                  )}
                  <div>Tax</div>
                  <div className="text-right">₹{cartTotals.totalTax.toFixed(2)}</div>
                  <div className="col-span-2 border-t border-[var(--udbhav-border,#e7e5e4)] pt-2"></div>
                  <div className="font-semibold text-lg">Total</div>
                  <div className="text-right font-semibold text-lg">₹{cartTotals.grandTotal.toFixed(2)}</div>
                </div>
                <Button
                  variant="primary"
                  fullWidth
                  className="mt-3"
                  size="lg"
                  onClick={() => setView('payment')}
                  disabled={!canCompleteSale}
                >
                  Proceed to Payment (F8) — ₹{cartTotals.grandTotal.toFixed(2)}
                </Button>
              </div>
            )}
          </div>
        )}

        {/* Payment view */}
        {view === 'payment' && (
          <div className="flex flex-col h-full">
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {/* Order summary */}
              <div className="bg-[var(--udbhav-surface,#ffffff)] rounded-lg border border-[var(--udbhav-border,#e7e5e4)] p-4">
                <h3 className="font-semibold mb-3">Order Summary</h3>
                <DataTable
                  caption="Items"
                  columns={[
                    { key: 'name', header: 'Item', render: (r: PosCartItem) => r.productName },
                    { key: 'qty', header: 'Qty', numeric: true, render: (r: PosCartItem) => formatGroceryQty(r.quantity, r.unit) },
                    { key: 'price', header: 'Price', numeric: true, render: (r: PosCartItem) => `₹${r.unitPrice.toFixed(2)}` },
                    { key: 'total', header: 'Total', numeric: true, render: (r: PosCartItem) => `₹${(r.quantity * r.unitPrice - r.discountAmount).toFixed(2)}` },
                  ]}
                  rows={cart.items}
                  getRowKey={(r) => r.id}
                />
                <div className="mt-3 space-y-1 text-sm">
                  <div className="flex justify-between"><span>Subtotal</span><span>₹{cartTotals.subtotal.toFixed(2)}</span></div>
                  {cartTotals.totalDiscount > 0 && <div className="flex justify-between text-[var(--udbhav-success,#15803d)]"><span>Discount</span><span>-₹{cartTotals.totalDiscount.toFixed(2)}</span></div>}
                  <div className="flex justify-between"><span>Tax</span><span>₹{cartTotals.totalTax.toFixed(2)}</span></div>
                  <div className="flex justify-between border-t border-[var(--udbhav-border,#e7e5e4)] pt-1 font-semibold text-lg"><span>Total</span><span>₹{cartTotals.grandTotal.toFixed(2)}</span></div>
                </div>
              </div>

              {/* Payment methods */}
              <div className="bg-[var(--udbhav-surface,#ffffff)] rounded-lg border border-[var(--udbhav-border,#e7e5e4)] p-4">
                <h3 className="font-semibold mb-3">Payment</h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 mb-3">
                  {TENDER_METHODS.map((method) => (
                    <Button
                      key={method}
                      variant={paymentMethod === method ? 'primary' : 'ghost'}
                      size="sm"
                      fullWidth
                      onClick={() => setPaymentMethod(method)}
                    >
                      {TENDER_METHOD_LABELS[method]}
                    </Button>
                  ))}
                </div>

                {/* Quick amount buttons */}
                <div className="flex flex-wrap gap-2 mb-3">
                  {QUICK_TENDER_AMOUNTS.map((amt) => (
                    <Button
                      key={amt}
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setPaymentAmount(String(amt))
                        handleAddTender()
                      }}
                    >
                      ₹{amt}
                    </Button>
                  ))}
                </div>

                {/* Custom amount entry */}
                <div className="flex gap-2 mb-3">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleAddTender()}
                    placeholder="Custom amount"
                    className="flex-1 px-3 py-2 rounded border border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surface,#ffffff)] text-right text-lg"
                  />
                  <Button variant="primary" onClick={handleAddTender} disabled={!paymentAmount || Number(paymentAmount) <= 0}>
                    Add
                  </Button>
                </div>

                {/* Tender list */}
                {tenders.length > 0 && (
                  <div className="space-y-1 border-t border-[var(--udbhav-border,#e7e5e4)] pt-3">
                    <h4 className="font-medium text-sm">Tenders</h4>
                    {tenders.map((tender, index) => (
                      <div key={index} className="flex justify-between items-center text-sm py-1">
                        <span>{TENDER_METHOD_LABELS[tender.method]}</span>
                        <div className="flex items-center gap-2">
                          <span className="font-medium">₹{tender.amount.toFixed(2)}</span>
                          <Button variant="ghost" size="sm" onClick={() => handleRemoveTender(index)} aria-label="Remove tender">×</Button>
                        </div>
                      </div>
                    ))}
                    <div className="flex justify-between font-semibold pt-2 border-t border-[var(--udbhav-border,#e7e5e4)]">
                      <span>Total Tendered</span>
                      <span>₹{tenderTotal.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-[var(--udbhav-success,#15803d)]">
                      <span>Change Due</span>
                      <span>₹{changeDue.toFixed(2)}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Payment actions */}
            <div className="p-4 border-t border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surface,#ffffff)]">
              <div className="flex gap-2">
                <Button variant="ghost" onClick={() => setView('cart')}>
                  Back to Cart (Esc)
                </Button>
                <Button
                  variant="primary"
                  fullWidth
                  size="lg"
                  onClick={handleCompleteSale}
                  disabled={loading || !canCompleteSale}
                >
                  {loading ? 'Processing...' : `Complete Sale — ₹${cartTotals.grandTotal.toFixed(2)}`}
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Receipt view */}
        {view === 'receipt' && saleResult && (
          <div className="flex flex-col h-full">
            <div className="p-4 bg-[var(--udbhav-surface,#ffffff)] rounded-lg border border-[var(--udbhav-border,#e7e5e4)]">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-semibold">Sale Complete</h2>
                <div className="flex gap-2">
                  <Button variant="ghost" onClick={handleNewSale}>
                    New Sale (Esc)
                  </Button>
                  <Button variant="secondary" onClick={() => navigator.clipboard.writeText(saleResult!.receipt)}>
                    Copy Receipt
                  </Button>
                </div>
              </div>
              <div className="font-mono text-sm whitespace-pre bg-[var(--udbhav-background,#ffffff)] p-4 rounded border border-[var(--udbhav-border,#e7e5e4)] max-h-96 overflow-y-auto">
                {saleResult.receipt}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
