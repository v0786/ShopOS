import { useEffect, useState, type FormEvent } from 'react'
import { CircleAlert, Package, Plus, RotateCw } from 'lucide-react'
import { inventoryService, type StoreStockBalance } from '../features/catalog/inventoryService'
import type { ProductRecord } from '../features/catalog/productService'
import './server-stock-balances.css'

const money = (value: number) => `₹${Number(value).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export function ServerStockBalancesPanel({
  organizationId,
  storeId,
  canManage = false,
  products = [],
  onStockChanged,
}: {
  organizationId: string
  storeId: string
  canManage?: boolean
  products?: ProductRecord[]
  onStockChanged?: () => void
}) {
  const [balances, setBalances] = useState<StoreStockBalance[]>([])
  const [loadedStoreId, setLoadedStoreId] = useState('')
  const [loading, setLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [showAdjust, setShowAdjust] = useState(false)
  const [saving, setSaving] = useState(false)
  const [adjustDraft, setAdjustDraft] = useState({ productId: '', delta: '', reason: '', reorderLevel: '', sellingPrice: '' })

  useEffect(() => {
    let active = true
    if (!storeId) {
      return () => { active = false }
    }
    void inventoryService.listForStore(organizationId, storeId)
      .then(rows => {
        if (!active) return
        setBalances(rows)
        setLoadedStoreId(storeId)
        setError('')
      })
      .catch(cause => {
        if (active) setError(cause instanceof Error ? cause.message : 'Branch stock balances could not be loaded.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [organizationId, storeId, reloadKey])

  const refresh = () => {
    setError('')
    setLoading(true)
    setReloadKey(value => value + 1)
  }

  const submitAdjustment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setNotice('')
    const delta = Number(adjustDraft.delta)
    if (!adjustDraft.productId) {
      setError('Choose a catalog product to adjust.')
      return
    }
    if (!Number.isInteger(delta) || delta === 0) {
      setError('Enter a non-zero whole number for the quantity change.')
      return
    }
    if (!adjustDraft.reason.trim()) {
      setError('Enter a reason for this stock adjustment.')
      return
    }
    const reorderLevel = adjustDraft.reorderLevel === '' ? null : Number(adjustDraft.reorderLevel)
    const sellingPrice = adjustDraft.sellingPrice === '' ? null : Number(adjustDraft.sellingPrice)
    if (reorderLevel !== null && (!Number.isInteger(reorderLevel) || reorderLevel < 0)) {
      setError('Reorder level must be zero or a positive whole number.')
      return
    }
    if (sellingPrice !== null && (!Number.isFinite(sellingPrice) || sellingPrice < 0)) {
      setError('Selling price must be zero or more.')
      return
    }
    setSaving(true)
    try {
      await inventoryService.adjustStock({
        organizationId,
        storeId,
        productId: adjustDraft.productId,
        quantityDelta: delta,
        reason: adjustDraft.reason,
        reorderLevel,
        sellingPrice,
      })
      setAdjustDraft({ productId: '', delta: '', reason: '', reorderLevel: '', sellingPrice: '' })
      setShowAdjust(false)
      setNotice('Branch inventory adjustment recorded as an auditable movement.')
      refresh()
      onStockChanged?.()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Inventory adjustment failed.')
    } finally {
      setSaving(false)
    }
  }

  const visibleBalances = loadedStoreId === storeId ? balances : []
  const lowStock = visibleBalances.filter(row => row.is_available && Number(row.quantity_on_hand) <= Number(row.reorder_level))
  const inventoryValue = visibleBalances.reduce((sum, row) => sum + Number(row.inventory_value || 0), 0)
  const adjustableProducts = products.length
    ? products
    : visibleBalances.map(row => ({ id: row.product_id, name: row.product.name, variant: row.product.variant } as Pick<ProductRecord, 'id' | 'name' | 'variant'>))

  return <section className="card server-stock" aria-labelledby="server-stock-title">
    <header className="server-stock-header">
      <div><span className="shop-eyebrow">POSTGRESQL · BRANCH-SCOPED</span><h3 id="server-stock-title">Server stock balances</h3><p>Authoritative quantities currently stored for this branch.</p></div>
      <div className="server-stock-actions">
        {canManage && storeId && <button type="button" onClick={() => { setShowAdjust(value => !value); setError(''); setNotice('') }}><Plus size={15} />{showAdjust ? 'Close adjustment' : 'Adjust stock'}</button>}
        <button type="button" onClick={refresh} disabled={loading || !storeId}><RotateCw size={15} />Refresh</button>
      </div>
    </header>
    <div className="server-stock-summary"><span><Package size={15} />{visibleBalances.length} products with branch balances</span><span className={lowStock.length ? 'warning' : 'healthy'}><CircleAlert size={15} />{lowStock.length} available products at or below reorder level</span><span>Estimated stock value: {money(inventoryValue)}</span></div>
    <p className="server-stock-note">Costing uses moving weighted average from posted receipts. Legacy purchase-price values are estimates until fresh receipts establish a weighted cost.</p>
    {notice && <p className="server-stock-note" role="status">{notice}</p>}
    {error && <p className="server-stock-error" role="alert">{error}</p>}
    {canManage && showAdjust && <form className="server-stock-adjust" onSubmit={event => void submitAdjustment(event)}>
      <label>Product<select required value={adjustDraft.productId} onChange={event => setAdjustDraft(current => ({ ...current, productId: event.target.value }))}><option value="">Choose product</option>{adjustableProducts.map(product => <option key={product.id} value={product.id}>{product.name}{product.variant ? ` · ${product.variant}` : ''}</option>)}</select></label>
      <label>Quantity change<input required type="number" step="1" value={adjustDraft.delta} onChange={event => setAdjustDraft(current => ({ ...current, delta: event.target.value }))} placeholder="e.g. 5 or -1" /></label>
      <label>Reason<input required value={adjustDraft.reason} onChange={event => setAdjustDraft(current => ({ ...current, reason: event.target.value }))} placeholder="Opening count, damage, recount" /></label>
      <label>Reorder level <span>(optional)</span><input type="number" min="0" step="1" value={adjustDraft.reorderLevel} onChange={event => setAdjustDraft(current => ({ ...current, reorderLevel: event.target.value }))} placeholder="Leave blank to keep" /></label>
      <label>Branch selling price <span>(optional)</span><input type="number" min="0" step="0.01" value={adjustDraft.sellingPrice} onChange={event => setAdjustDraft(current => ({ ...current, sellingPrice: event.target.value }))} placeholder="Leave blank to keep" /></label>
      <button type="submit" className="primary" disabled={saving}>{saving ? 'Saving…' : 'Apply adjustment'}</button>
    </form>}
    {!storeId ? <p className="server-stock-empty">Select a branch to view its stock balances.</p> : loading || loadedStoreId !== storeId && !error ? <p className="server-stock-empty" role="status">Loading branch stock…</p> : error ? null : visibleBalances.length ? <div className="server-stock-table-wrap">
      <table className="server-stock-table"><thead><tr><th>PRODUCT</th><th>ON HAND</th><th>AVG. COST</th><th>STOCK VALUE</th><th>REORDER AT</th><th>SELLING PRICE</th><th>STATUS</th></tr></thead><tbody>
        {visibleBalances.map(row => {
          const needsReorder = row.is_available && Number(row.quantity_on_hand) <= Number(row.reorder_level)
          const status = !row.is_available ? 'Unavailable' : needsReorder ? 'Reorder' : 'In stock'
          return <tr key={row.product_id}><td><strong>{row.product.name}</strong><small>{[row.product.brand, row.product.model, row.product.variant].filter(Boolean).join(' · ') || row.product.sku || row.product.unit}</small></td><td>{Number(row.quantity_on_hand)} {row.product.unit}</td><td>{Number(row.average_cost) > 0 ? money(Number(row.average_cost)) : '—'}{row.average_cost_source !== 'receipt_weighted_average' && <small>Estimate</small>}</td><td>{money(Number(row.inventory_value || 0))}</td><td>{Number(row.reorder_level)}</td><td>{money(Number(row.selling_price))}</td><td><span className={`server-stock-pill ${!row.is_available ? 'unavailable' : needsReorder ? 'warning' : 'healthy'}`}>{status}</span></td></tr>
        })}
      </tbody></table>
    </div> : <p className="server-stock-empty">No branch stock balances have been recorded in PostgreSQL yet.</p>}
  </section>
}
