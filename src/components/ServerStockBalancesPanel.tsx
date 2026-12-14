import { useEffect, useState } from 'react'
import { CircleAlert, Package, RotateCw } from 'lucide-react'
import { inventoryService, type StoreStockBalance } from '../features/catalog/inventoryService'
import './server-stock-balances.css'

const money = (value: number) => `₹${Number(value).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export function ServerStockBalancesPanel({ organizationId, storeId }: { organizationId: string; storeId: string }) {
  const [balances, setBalances] = useState<StoreStockBalance[]>([])
  const [loadedStoreId, setLoadedStoreId] = useState('')
  const [loading, setLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)
  const [error, setError] = useState('')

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

  const visibleBalances = loadedStoreId === storeId ? balances : []
  const lowStock = visibleBalances.filter(row => row.is_available && Number(row.quantity_on_hand) <= Number(row.reorder_level))

  return <section className="card server-stock" aria-labelledby="server-stock-title">
    <header className="server-stock-header">
      <div><span className="shop-eyebrow">POSTGRESQL · BRANCH-SCOPED</span><h3 id="server-stock-title">Server stock balances</h3><p>Read-only quantities currently stored for this branch.</p></div>
      <button type="button" className="outline" onClick={refresh} disabled={loading || !storeId}><RotateCw size={15} />Refresh</button>
    </header>
    <div className="server-stock-summary"><span><Package size={15} />{visibleBalances.length} products with branch balances</span><span className={lowStock.length ? 'warning' : 'healthy'}><CircleAlert size={15} />{lowStock.length} available products at or below reorder level</span></div>
    <p className="server-stock-note">Stock receipt and adjustment posting are not connected yet. No local demo stock is included here.</p>
    {error && <p className="server-stock-error" role="alert">{error}</p>}
    {!storeId ? <p className="server-stock-empty">Select a branch to view its stock balances.</p> : loading || loadedStoreId !== storeId && !error ? <p className="server-stock-empty" role="status">Loading branch stock…</p> : error ? null : visibleBalances.length ? <div className="server-stock-table-wrap">
      <table className="server-stock-table"><thead><tr><th>PRODUCT</th><th>ON HAND</th><th>REORDER AT</th><th>SELLING PRICE</th><th>STATUS</th></tr></thead><tbody>
        {visibleBalances.map(row => {
          const needsReorder = row.is_available && Number(row.quantity_on_hand) <= Number(row.reorder_level)
          const status = !row.is_available ? 'Unavailable' : needsReorder ? 'Reorder' : 'In stock'
          return <tr key={row.product_id}><td><strong>{row.product.name}</strong><small>{[row.product.brand, row.product.model, row.product.variant].filter(Boolean).join(' · ') || row.product.sku || row.product.unit}</small></td><td>{Number(row.quantity_on_hand)} {row.product.unit}</td><td>{Number(row.reorder_level)}</td><td>{money(Number(row.selling_price))}</td><td><span className={`server-stock-pill ${!row.is_available ? 'unavailable' : needsReorder ? 'warning' : 'healthy'}`}>{status}</span></td></tr>
        })}
      </tbody></table>
    </div> : <p className="server-stock-empty">No branch stock balances have been recorded in PostgreSQL yet.</p>}
  </section>
}
