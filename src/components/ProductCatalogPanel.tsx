import { useEffect, useState, type FormEvent } from 'react'
import { Archive, LoaderCircle, Pencil, Plus, RotateCw, Search } from 'lucide-react'
import { productService, type CreateProductInput, type ProductRecord } from '../features/catalog/productService'
import './product-catalog.css'

const blankDraft = {
  name: '', sku: '', barcode: '', brand: '', model: '', variant: '', unit: 'piece', hsn: '',
  taxTreatment: '', gstRate: '', tracksImei: false, tracksSerial: false, sellingPrice: '',
}

const money = (value: number) => `₹${value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export function ProductCatalogPanel({ organizationId, canManage, onProductsChanged }: { organizationId: string; canManage: boolean; onProductsChanged?: () => void }) {
  const [products, setProducts] = useState<ProductRecord[]>([])
  const [productsOrganizationId, setProductsOrganizationId] = useState('')
  const [loading, setLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)
  const [saving, setSaving] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState(blankDraft)

  useEffect(() => {
    let active = true
    void productService.listForOrganization(organizationId)
      .then(rows => {
        if (!active) return
        setProducts(rows)
        setProductsOrganizationId(organizationId)
        setError('')
      })
      .catch(cause => {
        if (active) setError(cause instanceof Error ? cause.message : 'The shared catalog could not be loaded.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [organizationId, reloadKey])

  const refresh = () => {
    setLoading(true)
    setError('')
    setReloadKey(value => value + 1)
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setNotice('')
    const sellingPrice = Number(draft.sellingPrice)
    const gstRate = draft.gstRate === '' ? null : Number(draft.gstRate)
    if (!Number.isFinite(sellingPrice) || sellingPrice < 0) {
      setError('Enter a valid selling price of zero or more.')
      return
    }
    if (draft.taxTreatment === 'taxable' && (gstRate === null || !Number.isFinite(gstRate) || gstRate < 0 || gstRate > 100)) {
      setError('Enter the GST rate configured for this product (0 to 100).')
      return
    }
    if (!draft.taxTreatment) {
      setError('Choose the tax treatment configured for this product.')
      return
    }

    const input: CreateProductInput = {
      organizationId,
      name: draft.name,
      sku: draft.sku,
      barcode: draft.barcode,
      brand: draft.brand,
      model: draft.model,
      variant: draft.variant,
      unit: draft.unit,
      hsn: draft.hsn,
      isTaxable: draft.taxTreatment === 'taxable',
      gstRate: draft.taxTreatment === 'taxable' ? gstRate : null,
      tracksImei: draft.tracksImei,
      tracksSerial: draft.tracksSerial,
      sellingPrice,
    }

    setSaving(true)
    try {
      const saved = editingId
        ? await productService.update(editingId, input)
        : await productService.create(input)
      setProducts(current => [...current.filter(item => item.id !== saved.id), saved].sort((a, b) => a.name.localeCompare(b.name)))
      setDraft(blankDraft)
      setShowForm(false)
      setEditingId(null)
      setNotice(editingId ? 'Product changes saved.' : 'Product saved to the shared workspace catalog.')
      onProductsChanged?.()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The product could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  const archive = async (product: ProductRecord) => {
    setError('')
    setNotice('')
    try {
      await productService.archive(organizationId, product.id)
      setProducts(current => current.filter(item => item.id !== product.id))
      setNotice(`${product.name} was archived. Existing business history is preserved.`)
      onProductsChanged?.()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The product could not be archived.')
    }
  }

  const edit = (product: ProductRecord) => {
    setDraft({
      name: product.name,
      sku: product.sku || '',
      barcode: product.barcode || '',
      brand: product.brand,
      model: product.model,
      variant: product.variant,
      unit: product.unit,
      hsn: product.hsn,
      taxTreatment: product.is_taxable ? 'taxable' : 'not-taxable',
      gstRate: product.gst_rate === null ? '' : String(product.gst_rate),
      tracksImei: product.tracks_imei,
      tracksSerial: product.tracks_serial,
      sellingPrice: String(product.default_selling_price),
    })
    setEditingId(product.id)
    setShowForm(true)
    setError('')
    setNotice('')
  }

  const visibleProducts = products.filter(product =>
    `${product.name} ${product.brand} ${product.model} ${product.variant} ${product.sku || ''} ${product.barcode || ''}`
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  )

  return <section className="card product-catalog" aria-labelledby="shared-catalog-title">
    <header className="product-catalog-header">
      <div><span className="shop-eyebrow">SHARED WORKSPACE DATA</span><h3 id="shared-catalog-title">Product catalog</h3><p>Products here are saved in PostgreSQL and shared with authorized members of this workspace.</p></div>
      <div className="product-catalog-actions">
      <button type="button" className="outline" onClick={refresh} disabled={loading}><RotateCw size={15} />Refresh</button>
        {canManage && <button type="button" className="primary" onClick={() => { setShowForm(value => !value); setEditingId(null); setDraft(blankDraft); setError(''); setNotice('') }}><Plus size={16} />{showForm && !editingId ? 'Close form' : 'Add product'}</button>}
      </div>
    </header>

    <p className="product-catalog-note">Catalog records are server-backed and connected to branch stock receipts, adjustments, and billing.</p>
    {error && <p className="product-catalog-message error" role="alert">{error}</p>}
    {notice && <p className="product-catalog-message success" role="status">{notice}</p>}

    {showForm && canManage && <form className="product-catalog-form" onSubmit={event => void submit(event)}>
      <h4 className="product-catalog-form-title">{editingId ? 'Edit product details' : 'Add a product'}</h4>
      <div className="product-catalog-fields">
        <label>Product name<input required maxLength={160} value={draft.name} onChange={event => setDraft({ ...draft, name: event.target.value })} /></label>
        <label>Brand<input maxLength={100} value={draft.brand} onChange={event => setDraft({ ...draft, brand: event.target.value })} /></label>
        <label>Model<input maxLength={100} value={draft.model} onChange={event => setDraft({ ...draft, model: event.target.value })} /></label>
        <label>Variant<input maxLength={120} value={draft.variant} onChange={event => setDraft({ ...draft, variant: event.target.value })} placeholder="Storage / color / size" /></label>
        <label>SKU<input maxLength={80} value={draft.sku} onChange={event => setDraft({ ...draft, sku: event.target.value })} /></label>
        <label>Barcode<input maxLength={120} value={draft.barcode} onChange={event => setDraft({ ...draft, barcode: event.target.value })} /></label>
        <label>Unit<input required maxLength={30} value={draft.unit} onChange={event => setDraft({ ...draft, unit: event.target.value })} /></label>
        <label>HSN / SAC<input maxLength={30} value={draft.hsn} onChange={event => setDraft({ ...draft, hsn: event.target.value })} /></label>
        <label>Default selling price (₹)<input required type="number" min="0" step="0.01" inputMode="decimal" value={draft.sellingPrice} onChange={event => setDraft({ ...draft, sellingPrice: event.target.value })} /></label>
        <label>Product tax treatment<select required value={draft.taxTreatment} onChange={event => setDraft({ ...draft, taxTreatment: event.target.value, gstRate: event.target.value === 'taxable' ? draft.gstRate : '' })}><option value="">Choose configured treatment</option><option value="taxable">Taxable</option><option value="not-taxable">Not taxable</option></select></label>
        {draft.taxTreatment === 'taxable' && <label>Configured GST rate (%)<input required type="number" min="0" max="100" step="0.01" inputMode="decimal" value={draft.gstRate} onChange={event => setDraft({ ...draft, gstRate: event.target.value })} /><small>Enter your approved rate; ShopOS does not suggest tax rates.</small></label>}
      </div>
      <div className="product-catalog-checks">
        <label><input type="checkbox" checked={draft.tracksImei} onChange={event => setDraft({ ...draft, tracksImei: event.target.checked })} />Track IMEI</label>
        <label><input type="checkbox" checked={draft.tracksSerial} onChange={event => setDraft({ ...draft, tracksSerial: event.target.checked })} />Track serial number</label>
      </div>
      <div className="product-catalog-form-actions"><button type="button" className="product-catalog-cancel" onClick={() => { setShowForm(false); setEditingId(null); setDraft(blankDraft) }}>Cancel</button><button type="submit" className="primary" disabled={saving}>{saving ? <><LoaderCircle size={15} className="product-catalog-spin" />Saving…</> : editingId ? 'Save changes' : 'Save product'}</button></div>
    </form>}

    {!loading && !error && productsOrganizationId === organizationId && products.length > 0 && <label className="product-catalog-search"><Search size={15} /><input aria-label="Search shared products" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search name, model, SKU or barcode" /><span>{visibleProducts.length} of {products.length}</span></label>}
    {loading || (productsOrganizationId !== organizationId && !error) ? <p className="product-catalog-empty" role="status">Loading shared products…</p> : error ? null : visibleProducts.length ? <div className="product-catalog-table-wrap">
      <table className="product-catalog-table"><thead><tr><th>PRODUCT</th><th>SKU / BARCODE</th><th>TAX TREATMENT</th><th>SELLING PRICE</th>{canManage && <th><span className="sr-only">Actions</span></th>}</tr></thead>
        <tbody>{visibleProducts.map(product => <tr key={product.id}><td><strong>{product.name}</strong><small>{[product.brand, product.model, product.variant].filter(Boolean).join(' · ') || product.unit}</small></td><td>{product.sku || '—'}<small>{product.barcode || 'No barcode'}</small></td><td>{product.is_taxable ? `Taxable · ${product.gst_rate ?? 'rate unset'}%` : 'Not taxable'}<small>{product.hsn ? `HSN ${product.hsn}` : 'HSN not set'}</small></td><td>{money(Number(product.default_selling_price))}</td>{canManage && <td><div className="product-catalog-row-actions"><button type="button" className="product-catalog-edit" onClick={() => edit(product)} aria-label={`Edit ${product.name}`}><Pencil size={14} />Edit</button><button type="button" className="product-catalog-archive" onClick={() => void archive(product)} aria-label={`Archive ${product.name}`}><Archive size={15} />Archive</button></div></td>}</tr>)}</tbody>
      </table>
    </div> : products.length && !visibleProducts.length ? <p className="product-catalog-empty">No products match “{query}”.</p> : <p className="product-catalog-empty">No shared products yet. Add a product to create your workspace catalog.</p>}
    {!canManage && <p className="product-catalog-permission">Only workspace owners and admins can add or archive products.</p>}
  </section>
}
