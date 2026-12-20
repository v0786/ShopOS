import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { RotateCw, Plus, Trash2 } from 'lucide-react'
import { stockTransferService, type StockTransferRecord } from '../features/catalog/stockTransferService'
import { inventoryService, type StoreStockBalance } from '../features/catalog/inventoryService'
import type { ProductRecord } from '../features/catalog/productService'
import type { Store } from '../types/database'
import './stock-transfers.css'

type DraftLine = { id: string; productId: string; quantity: string }

export function StockTransferPanel({
  organizationId,
  sourceStoreId,
  stores,
  products,
  canManage,
  onTransferred,
}: {
  organizationId: string
  sourceStoreId: string
  stores: Store[]
  products: ProductRecord[]
  canManage: boolean
  onTransferred?: () => void
}) {
  const [destinationStoreId, setDestinationStoreId] = useState('')
  const [reason, setReason] = useState('Branch replenishment')
  const [lines, setLines] = useState<DraftLine[]>([{ id: crypto.randomUUID(), productId: '', quantity: '1' }])
  const [balances, setBalances] = useState<StoreStockBalance[]>([])
  const [history, setHistory] = useState<StockTransferRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  // Keep the same key after an uncertain failure so a retry cannot post twice.
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID())

  const otherStores = useMemo(
    () => stores.filter(store => store.is_active && store.id !== sourceStoreId),
    [stores, sourceStoreId],
  )
  const storeNames = useMemo(() => new Map(stores.map(store => [store.id, store.name])), [stores])
  const balanceByProduct = useMemo(() => new Map(balances.map(row => [row.product_id, row])), [balances])

  useEffect(() => {
    let active = true
    if (!organizationId || !sourceStoreId) {
      setLoading(false)
      return () => { active = false }
    }
    setLoading(true)
    Promise.all([
      inventoryService.listForStore(organizationId, sourceStoreId),
      stockTransferService.listForStore(organizationId, sourceStoreId),
    ]).then(([stock, transfers]) => {
      if (!active) return
      setBalances(stock)
      setHistory(transfers)
      setError('')
    }).catch(cause => {
      if (active) setError(cause instanceof Error ? cause.message : 'Stock transfer data could not be loaded.')
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [organizationId, sourceStoreId])

  const refresh = async () => {
    if (!sourceStoreId) return
    const [stock, transfers] = await Promise.all([
      inventoryService.listForStore(organizationId, sourceStoreId),
      stockTransferService.listForStore(organizationId, sourceStoreId),
    ])
    setBalances(stock)
    setHistory(transfers)
  }

  const rotateIdempotencyKey = () => setIdempotencyKey(crypto.randomUUID())

  const updateLine = (index: number, patch: Partial<DraftLine>) => {
    rotateIdempotencyKey()
    setLines(current => current.map((line, i) => i === index ? { ...line, ...patch } : line))
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setNotice('')
    if (!canManage) {
      setError('Only workspace owners and admins can initiate branch transfers.')
      return
    }
    if (!sourceStoreId || !destinationStoreId) {
      setError('Choose a destination branch.')
      return
    }
    const parsedLines = lines.map(line => ({ productId: line.productId, quantity: Number(line.quantity) }))
    for (const line of parsedLines) {
      if (!line.productId || !Number.isSafeInteger(line.quantity) || line.quantity <= 0) {
        setError('Choose a product and enter a positive whole-number quantity for every line.')
        return
      }
    }
    const requestedByProduct = new Map<string, number>()
    for (const line of parsedLines) {
      requestedByProduct.set(line.productId, (requestedByProduct.get(line.productId) ?? 0) + line.quantity)
    }
    for (const [productId, requested] of requestedByProduct) {
      if (!Number.isSafeInteger(requested)) {
        setError('Combined quantity for a product exceeds the safe whole-number limit.')
        return
      }
      const available = Number(balanceByProduct.get(productId)?.quantity_on_hand ?? 0)
      if (requested > available) {
        const productName = products.find(product => product.id === productId)?.name ?? 'Selected product'
        setError(`${productName}: only ${available} available in the source branch.`)
        return
      }
    }
    setSaving(true)
    try {
      const result = await stockTransferService.create({
        organizationId,
        sourceStoreId,
        destinationStoreId,
        idempotencyKey,
        reason,
        lines: parsedLines,
      })
      await refresh()
      setNotice(result.duplicate
        ? 'This transfer was already posted. No duplicate stock movement was created.'
        : 'Stock transfer posted successfully. Both branch balances were updated atomically.')
      setLines([{ id: crypto.randomUUID(), productId: '', quantity: '1' }])
      setReason('Branch replenishment')
      setDestinationStoreId('')
      setIdempotencyKey(crypto.randomUUID())
      onTransferred?.()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Stock transfer could not be posted.')
    } finally {
      setSaving(false)
    }
  }

  return <section className="card stock-transfer" aria-labelledby="stock-transfer-title">
    <header className="stock-transfer-header">
      <div><span className="shop-eyebrow">POSTGRESQL · ATOMIC TRANSFER</span><h3 id="stock-transfer-title">Move stock between branches</h3><p>Transfer quantities from the active branch to another branch in this workspace.</p></div>
      <button type="button" onClick={() => { setLoading(true); void refresh().catch(cause => setError(cause instanceof Error ? cause.message : 'Refresh failed')).finally(() => setLoading(false)) }} disabled={loading || !sourceStoreId}><RotateCw size={15} />Refresh</button>
    </header>
    {!canManage && <p className="stock-transfer-muted">Branch transfers are currently restricted to workspace owners and admins.</p>}
    {error && <p className="stock-transfer-error" role="alert">{error}</p>}
    {notice && <p className="stock-transfer-notice" role="status">{notice}</p>}
    {canManage && <form className="stock-transfer-form" onSubmit={event => void submit(event)}>
      <label>Source branch<input value={stores.find(store => store.id === sourceStoreId)?.name ?? 'Select an active branch'} readOnly /></label>
      <label>Destination branch<select required value={destinationStoreId} onChange={event => { rotateIdempotencyKey(); setDestinationStoreId(event.target.value) }}><option value="">Choose destination</option>{otherStores.map(store => <option key={store.id} value={store.id}>{store.name} ({store.code})</option>)}</select></label>
      <label className="stock-transfer-reason">Reason<input required maxLength={240} value={reason} onChange={event => { rotateIdempotencyKey(); setReason(event.target.value) }} /></label>
      <div className="stock-transfer-lines">
        {lines.map((line, index) => {
          const available = Number(balanceByProduct.get(line.productId)?.quantity_on_hand ?? 0)
          return <div className="stock-transfer-line" key={line.id}>
            <label>Product<select required value={line.productId} onChange={event => updateLine(index, { productId: event.target.value })}><option value="">Choose product</option>{products.map(product => <option key={product.id} value={product.id}>{product.name}{product.variant ? ` · ${product.variant}` : ''} · Available: {Number(balanceByProduct.get(product.id)?.quantity_on_hand ?? 0)}</option>)}</select></label>
            <label>Quantity<input required type="number" min="1" step="1" max={available || undefined} value={line.quantity} onChange={event => updateLine(index, { quantity: event.target.value })} /></label>
            <button type="button" className="stock-transfer-remove" aria-label={`Remove line ${index + 1}`} disabled={lines.length === 1} onClick={() => { rotateIdempotencyKey(); setLines(current => current.filter((_, i) => i !== index)) }}><Trash2 size={15} /></button>
          </div>
        })}
      </div>
      <div className="stock-transfer-actions"><button type="button" onClick={() => { rotateIdempotencyKey(); setLines(current => [...current, { id: crypto.randomUUID(), productId: '', quantity: '1' }]) }}><Plus size={15} />Add product</button><button type="submit" className="primary" disabled={saving || loading || !sourceStoreId || !otherStores.length}>{saving ? 'Posting transfer…' : 'Post stock transfer'}</button></div>
      <p className="stock-transfer-muted">Posting is immediate. Source stock is deducted and destination stock is increased in one database transaction. Both branches must be accessible to your account.</p>
    </form>}
    <div className="stock-transfer-history">
      <div className="stock-transfer-history-heading"><h4>Recent transfers</h4><span>{history.length} records</span></div>
      {loading ? <p className="stock-transfer-muted" role="status">Loading transfers…</p> : history.length ? <div className="stock-transfer-table-wrap"><table><thead><tr><th>DATE</th><th>FROM</th><th>TO</th><th>REASON</th></tr></thead><tbody>{history.map(transfer => <tr key={transfer.id}><td>{new Date(transfer.transferred_at).toLocaleString('en-IN')}</td><td>{storeNames.get(transfer.source_store_id) ?? 'Branch'}</td><td>{storeNames.get(transfer.destination_store_id) ?? 'Branch'}</td><td>{transfer.reason}</td></tr>)}</tbody></table></div> : <p className="stock-transfer-muted">No transfers recorded for this branch yet.</p>}
    </div>
  </section>
}
