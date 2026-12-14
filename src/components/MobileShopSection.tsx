import type React from 'react';
import { indianStates, createCurrentDate } from './mobileShopData';

import { Fragment, lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
const StockIntakePanel = lazy(() => import('./StockIntakePanel'));
import { validateIntakeDraft, type StockReceipt } from '../features/stock-intake/stockIntake';
import { calculateInvoiceTax, type TaxBreakupRow } from '../features/billing/tax';
import { serializeCsv } from '../lib/csv';
import { ProductCatalogPanel } from './ProductCatalogPanel';
import { ServerStockBalancesPanel } from './ServerStockBalancesPanel';
import { readTenantJson, scopedStorageKey, writeTenantJson } from '../lib/tenantStorage';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Barcode,
  Check,
  CircleAlert,
  FileText,
  Handshake,
  Package,
  Printer,
  Plus,
  Minus,
  Search,
  ShoppingBag,
  Smartphone,
  Trash2,
  UsersRound,
} from 'lucide-react';

export type ShopBusinessProfile = {
  shopName: string;
  legalName: string;
  gstin: string;
  address: string;
  phone: string;
  email: string;
  state: string;
  stateCode: string;
  invoicePrefix: string;
  logoUrl?: string;
};

type Product = { model: string; brand: string; variant: string; imei: string; stock: number; price: number; status: string; hsn: string; gstRate: number };
type CartItem = { model: string; quantity: number };
type InvoiceLine = { model: string; variant: string; hsn: string; quantity: number; unitPrice: number; gstRate: number; taxableValue: number; taxAmount: number };
type SaleInvoice = { id: string; createdAt: string; customer: string; phone: string; address: string; state: string; stateCode: string; gstin: string; paymentMethod: string; financePartner: string; lines: InvoiceLine[]; taxableValue: number; taxAmount: number; total: number; interState: boolean; shop: ShopBusinessProfile; taxBreakup?: TaxBreakupRow[] };
type FinancePartner = { id: string; name: string; type: string; contact: string; status: 'Active' | 'Paused'; notes: string };

const money = (amount: number) => `₹${amount.toLocaleString('en-IN')}`;

function useBrowserSaved<T>(key: string, initial: T): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [value, setValue] = useState<T>(initial);
  const [hydratedKey, setHydratedKey] = useState('');
  useEffect(() => {
    let cancelled = false;
    // Reset hydration first so a workspace switch cannot write the previous tenant's
    // value into the new tenant's key before its own value is read.
    setHydratedKey('');
    queueMicrotask(() => {
      if (cancelled) return;
      setValue(readTenantJson<T>(key, initial));
      setHydratedKey(key);
    });
    return () => { cancelled = true; };
    // `initial` is intentionally excluded: it is a fresh literal on each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => {
    if (hydratedKey !== key) return;
    writeTenantJson(key, value);
  }, [key, hydratedKey, value]);
  const update = useCallback<React.Dispatch<React.SetStateAction<T>>>(action => {
    setValue(action);
  }, []);
  return [value, update];
}

function toIsoDate(value: string | Date) {
  const date = value instanceof Date ? value : new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function dateLabel(value: string) {
  return new Date(`${value}T12:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function exportSalesReport(rows: { id: string; date: string; customer: string; amount: number; units: number; payment: string }[]) {
  const csv = serializeCsv([['Invoice', 'Date', 'Customer', 'Amount', 'Units', 'Payment'], ...rows.map(row => [row.id, row.date, row.customer, row.amount, row.units, row.payment])]);
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  link.download = 'mobile-shop-sales.csv';
  link.click();
  URL.revokeObjectURL(link.href);
}

function PageTitle({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: React.ReactNode }) {
  return <div className="shop-page-title"><div><span className="shop-eyebrow">{eyebrow}</span><h2>{title}</h2><p>{description}</p></div>{action}</div>;
}

function Metric({ label, value, note, icon: Icon, tone = '' }: { label: string; value: string; note: string; icon: React.ElementType; tone?: string }) {
  return <article className="card shop-metric"><span className={`shop-metric-icon ${tone}`}><Icon size={19} /></span><span className="shop-metric-label">{label}</span><strong>{value}</strong><small>{note}</small></article>;
}

function Table({ headers, children }: { headers: string[]; children: React.ReactNode }) {
  return <div className="card shop-table-card"><div className="shop-table-scroll"><table className="shop-table"><thead><tr>{headers.map(header => <th key={header}>{header}</th>)}</tr></thead><tbody>{children}</tbody></table></div></div>;
}

export default function MobileShopSection({ section, onNavigate, organizationId, storeId, searchText = '', onSearchChange = () => {}, shopProfile, dashboardWidgetIds = [], enabledModuleIds = [], canManageProducts = false }: { section: string; onNavigate: (name: string) => void; organizationId: string; storeId: string; searchText?: string; onSearchChange?: (value: string) => void; shopProfile: ShopBusinessProfile; dashboardWidgetIds?: string[]; enabledModuleIds?: string[]; canManageProducts?: boolean }) {
  const dashboardWidgets = new Set(dashboardWidgetIds);
  const enabledModules = new Set(enabledModuleIds);
  const canNavigateTo = (moduleId: string) => enabledModules.has(moduleId);
  const [inventory, setInventory] = useBrowserSaved<Product[]>(scopedStorageKey('shopos-inventory-v1', organizationId), []);
  const [stockReceipts, setStockReceipts] = useBrowserSaved<StockReceipt[]>(scopedStorageKey('shopos-stock-receipts-v1', organizationId), []);
  const [sales, setSales] = useBrowserSaved<SaleInvoice[]>(scopedStorageKey('shopos-sales-v1', organizationId), []);
  const [partners, setPartners] = useBrowserSaved<FinancePartner[]>(scopedStorageKey('shopos-finance-partners-v1', organizationId), []);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [category, setCategory] = useState('All');
  const [customer, setCustomer] = useState({ name: '', phone: '', address: '', state: '', stateCode: '', gstin: '', payment: 'UPI', financePartner: '' });
  const [billError, setBillError] = useState('');
  const [activeInvoice, setActiveInvoice] = useState<SaleInvoice | null>(null);
  const [partnerDraft, setPartnerDraft] = useState({ name: '', type: 'Consumer durable loan', contact: '', notes: '' });
  const [reportPeriod, setReportPeriod] = useState('Monthly');
  const [reportNow] = useState(() => new Date());
  const [todayLabel] = useState(() => new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }));
  const [reportStart, setReportStart] = useState(() => toIsoDate(new Date(new Date().getFullYear(), new Date().getMonth(), 1)));
  const [reportEnd, setReportEnd] = useState(() => toIsoDate(new Date()));
  const filteredProducts = useMemo(() => inventory.filter(product => (category === 'All' || product.brand === category) && `${product.model} ${product.brand} ${product.variant} ${product.imei}`.toLowerCase().includes(searchText.toLowerCase())), [inventory, category, searchText]);
  const salesRecorded = sales.reduce((sum, sale) => sum + sale.total, 0);
  const stockOnHand = inventory.reduce((sum, product) => sum + product.stock, 0);
  const stockValue = inventory.reduce((sum, product) => sum + product.stock * product.price, 0);
  const lowStockProducts = inventory.filter(product => product.stock <= 2);
  const customerRows = useMemo(() => {
    const byPhone = new Map<string, { name: string; phone: string; last: string; purchases: number; spent: number }>();
    for (const sale of sales) {
      const existing = byPhone.get(sale.phone);
      const saleDate = sale.createdAt.slice(0, 10);
      if (existing) {
        existing.purchases += 1;
        existing.spent += sale.total;
        if (saleDate > existing.last) existing.last = saleDate;
      } else {
        byPhone.set(sale.phone, { name: sale.customer, phone: sale.phone, last: saleDate, purchases: 1, spent: sale.total });
      }
    }
    return [...byPhone.values()];
  }, [sales]);
  const filteredCustomers = customerRows.filter(customer => `${customer.name} ${customer.phone}`.toLowerCase().includes(searchText.toLowerCase()));
  const stockOutRows = sales.flatMap(sale => sale.lines.map((line, index) => ({ ref: `${sale.id}-${index}`, device: line.model, details: line.variant, reason: `Sale · ${sale.id}`, units: line.quantity, date: dateLabel(sale.createdAt.slice(0, 10)) })));
  const cartProducts = cart.map(item => ({ product: inventory.find(product => product.model === item.model), quantity: item.quantity })).filter((item): item is { product: Product; quantity: number } => Boolean(item.product));
  const interState = Boolean(customer.stateCode && shopProfile.stateCode && customer.stateCode !== shopProfile.stateCode);
  const taxSummary = calculateInvoiceTax(
    cartProducts.map(({ product, quantity }) => ({ quantity, unitPrice: product.price, gstRate: product.gstRate })),
    { taxEnabled: Boolean(shopProfile.gstin), interState },
  );
  const subtotal = taxSummary.taxableSubtotal;
  const tax = taxSummary.taxTotal;
  const reportRows = useMemo(() => {
    const saved = sales.map(row => ({ id: row.id, customer: row.customer, date: row.createdAt.slice(0, 10), amount: row.total, status: 'Paid', units: row.lines.reduce((sum, line) => sum + line.quantity, 0), payment: row.paymentMethod }));
    const all = saved;
    const today = toIsoDate(reportNow);
    const monthStart = toIsoDate(new Date(reportNow.getFullYear(), reportNow.getMonth(), 1));
    const subtractDays = (days: number) => { const date = new Date(reportNow); date.setDate(date.getDate() - days); return toIsoDate(date); };
    const start = reportPeriod === 'Daily' ? today : reportPeriod === 'Monthly' ? monthStart : reportPeriod === '7 days' ? subtractDays(6) : reportPeriod === '30 days' ? subtractDays(29) : reportPeriod === 'Custom' ? reportStart : subtractDays(89);
    const end = reportPeriod === 'Custom' ? reportEnd : today;
    return all.filter(row => row.date >= start && row.date <= end).sort((a, b) => b.date.localeCompare(a.date));
  }, [sales, reportPeriod, reportStart, reportEnd, reportNow]);
  const reportTotal = reportRows.reduce((sum, row) => sum + row.amount, 0);
  const reportUnits = reportRows.reduce((sum, row) => sum + row.units, 0);
  const reportAverage = reportRows.length ? Math.round(reportTotal / reportRows.length) : 0;
  const reportPayments = ['UPI', 'Card', 'Cash', 'Finance'].map(method => ({ method, amount: reportRows.filter(row => row.payment === method).reduce((sum, row) => sum + row.amount, 0) }));

  useEffect(() => {
    if (!activeInvoice) return;
    const afterPrint = () => setActiveInvoice(null);
    window.addEventListener('afterprint', afterPrint);
    const timer = window.setTimeout(() => window.print(), 150);
    return () => { window.clearTimeout(timer); window.removeEventListener('afterprint', afterPrint); };
  }, [activeInvoice]);

  const addProduct = (product: Product) => {
    setBillError('');
    setCart(items => {
      const current = items.find(item => item.model === product.model)?.quantity ?? 0;
      if (current >= product.stock) return items;
      return current ? items.map(item => item.model === product.model ? { ...item, quantity: item.quantity + 1 } : item) : [...items, { model: product.model, quantity: 1 }];
    });
  };

  const completeSale = () => {
    setBillError('');
    if (!cartProducts.length) return;
    const total = taxSummary.total;
    if (!customer.name.trim() || !customer.phone.trim()) { setBillError('Enter the customer name and phone number to complete the bill.'); return; }
    if (shopProfile.gstin && (!shopProfile.shopName.trim() || !shopProfile.legalName.trim() || !shopProfile.address.trim() || !shopProfile.stateCode.trim())) { setBillError('Complete your shop name, legal name, registered address and state in Settings → Shop details before issuing a GST tax invoice.'); return; }
    if (customer.gstin && (!customer.address.trim() || !customer.stateCode)) { setBillError('For a registered customer, enter their GSTIN, billing address and state.'); return; }
    if (subtotal >= 50000 && !customer.gstin && (!customer.address.trim() || !customer.stateCode)) { setBillError('For an unregistered customer and taxable value of ₹50,000 or more, enter their address and state.'); return; }
    if (customer.payment === 'Finance' && !customer.financePartner) { setBillError('Choose an active finance partner for this bill.'); return; }
    const now = createCurrentDate();
    const financialYear = now.getMonth() >= 3 ? `${String(now.getFullYear()).slice(-2)}-${String(now.getFullYear() + 1).slice(-2)}` : `${String(now.getFullYear() - 1).slice(-2)}-${String(now.getFullYear()).slice(-2)}`;
    // Use the highest existing sequence so deleting a draft cannot create a duplicate invoice number.
    const nextSequence = sales.reduce((highest, sale) => {
      const match = /(\d+)$/.exec(sale.id);
      return match ? Math.max(highest, Number(match[1])) : highest;
    }, 0) + 1;
    const sequence = String(nextSequence).padStart(4, '0');
    const invoice: SaleInvoice = {
      id: `${shopProfile.invoicePrefix || 'MS'}/${financialYear}/${sequence}`,
      createdAt: now.toISOString(), customer: customer.name.trim(), phone: customer.phone.trim(), address: customer.address.trim(), state: customer.state, stateCode: customer.stateCode, gstin: customer.gstin.trim().toUpperCase(), paymentMethod: customer.payment, financePartner: customer.financePartner,
      lines: cartProducts.map(({ product, quantity }, index) => ({
        model: product.model,
        variant: product.variant,
        hsn: product.hsn,
        quantity,
        unitPrice: product.price,
        gstRate: taxSummary.lines[index]?.taxRate ?? 0,
        taxableValue: taxSummary.lines[index]?.taxableValue ?? 0,
        taxAmount: taxSummary.lines[index]?.taxAmount ?? 0,
      })),
      taxableValue: subtotal,
      taxAmount: tax,
      total,
      interState,
      taxBreakup: taxSummary.breakdown,
      shop: shopProfile,
    };
    setInventory(items => items.map(product => { const sold = cart.find(item => item.model === product.model)?.quantity ?? 0; const stock = Math.max(0, product.stock - sold); return { ...product, stock, status: stock <= 2 ? 'Low stock' : 'In stock' }; }));
    setSales(items => [...items, invoice]);
    setCart([]);
    setCustomer({ name: '', phone: '', address: '', state: '', stateCode: '', gstin: '', payment: 'UPI', financePartner: '' });
    setActiveInvoice(invoice);
  };

  const postStockReceipt = (receipt: StockReceipt) => {
    if (validateIntakeDraft(receipt, stockReceipts, inventory).length) return false;
    setInventory(items => items.map(product => {
      const received = receipt.lines.filter(line => line.model === product.model && line.variant === product.variant).length;
      if (!received) return product;
      const stock = product.stock + received;
      return { ...product, stock, status: stock <= 2 ? 'Low stock' : 'In stock' };
    }));
    setStockReceipts(items => [...items, receipt]);
    return true;
  };

  const invoiceBreakup = activeInvoice
    ? activeInvoice.taxBreakup ?? calculateInvoiceTax(
        activeInvoice.lines.map(line => ({ quantity: line.quantity, unitPrice: line.unitPrice, gstRate: line.gstRate })),
        { taxEnabled: Boolean(activeInvoice.shop.gstin), interState: activeInvoice.interState },
      ).breakdown
    : [];

  if (!(['Dashboard', 'Inventory', 'Stock In', 'Stock Out', 'Billing', 'Invoices', 'Customers', 'Reports', 'Finance Partners'] as string[]).includes(section)) return null;

  return <>
  <div className="shop-section">
    {section === 'Dashboard' && <>
      <PageTitle eyebrow={todayLabel} title="Today" description="Your shop at a glance · sales, handset stock and customer activity." action={<>{canNavigateTo('mobile_shop.stock_receiving_demo') && <button className="outline" onClick={() => onNavigate('Stock In')}><ArrowDownToLine size={17} />Receive stock</button>}{canNavigateTo('mobile_shop.billing_demo') && <button className="primary" onClick={() => onNavigate('Billing')}><Plus size={17} />New bill</button>}</>} />
      <section className="shop-today-summary" aria-label="Today's shop summary"><div className="shop-metrics">{dashboardWidgets.has('mobile_shop.sales_summary') && <Metric label="Sales recorded" value={money(salesRecorded)} note={`${sales.length} invoices in this browser`} icon={ShoppingBag} />}{dashboardWidgets.has('mobile_shop.inventory_summary') && <Metric label="Phones in stock" value={String(stockOnHand)} note={`${inventory.length} catalog models`} icon={Package} tone="mint" />}{dashboardWidgets.has('mobile_shop.low_stock') && <Metric label="Low stock alerts" value={String(lowStockProducts.length)} note="Based on catalog stock" icon={CircleAlert} tone="amber" />}{dashboardWidgets.has('mobile_shop.recent_invoices') && <Metric label="Customer records" value={String(customerRows.length)} note="From invoices saved here" icon={UsersRound} tone="lilac" />}</div></section>
      <div className="shop-overview-grid">{dashboardWidgets.has('mobile_shop.recent_invoices') && <article className="card shop-recent-invoices"><div className="card-heading"><div><h2>Recent invoices</h2><p className="shop-muted">Latest customer bills</p></div>{canNavigateTo('mobile_shop.invoices_demo') && <button className="shop-table-action" onClick={() => onNavigate('Invoices')}>All invoices <FileText size={15} /></button>}</div><div className="shop-invoice-list" aria-label="Latest customer bills">
        {sales.slice(-3).reverse().map(invoice => <div className="shop-invoice-row" key={invoice.id}><span className="shop-invoice-icon"><FileText size={18} /></span><span className="shop-invoice-details"><strong>{invoice.customer}</strong><small className="shop-mono">{invoice.id}</small></span><span className="shop-invoice-total"><strong>{money(invoice.total)}</strong><small>Recorded · not processed</small></span></div>)}
      </div>{!sales.length && <p className="shop-empty">No invoices yet. Completed bills will appear here.</p>}</article>}{dashboardWidgets.has('mobile_shop.low_stock') && <article className="card shop-low-stock"><div className="card-heading"><div><h2>Reorder soon</h2><p className="shop-muted">Handsets with 2 or fewer on hand</p></div><CircleAlert size={18} className="shop-alert-icon" /></div>{lowStockProducts.map(product => <div className="shop-low-stock-row" key={product.model}><span className="shop-product-glyph"><Smartphone size={19} /></span><span><strong>{product.model}</strong><small>{product.variant}</small></span><b>{product.stock} left</b></div>)}{!lowStockProducts.length && <p className="shop-empty">No low-stock handsets.</p>}{canNavigateTo('mobile_shop.inventory_demo') && <button className="outline shop-wide-action" onClick={() => onNavigate('Inventory')}>Open inventory</button>}</article>}</div>
    </>}
    {section === 'Inventory' && <>
      <PageTitle eyebrow="CATALOG & STOCK" title="Phone inventory" description="Track each handset by model, storage, color and IMEI." />
      <ProductCatalogPanel key={organizationId} organizationId={organizationId} canManage={canManageProducts} />
      <ServerStockBalancesPanel key={`${organizationId}:${storeId}`} organizationId={organizationId} storeId={storeId} />
      <p className="shop-footnote">The inventory list below is existing browser-local demo data. It has not been imported into the shared catalog or connected to server stock.</p>
      <div className="shop-metrics"><Metric label="Models in catalog" value={String(inventory.length)} note="Entered in this workspace" icon={Smartphone} /><Metric label="Handsets in stock" value={String(stockOnHand)} note="Across this store catalog" icon={Package} tone="mint" /><Metric label="Low stock" value={String(lowStockProducts.length)} note="Based on catalog stock" icon={CircleAlert} tone="amber" /><Metric label="Stock value" value={money(stockValue)} note="At listed selling prices" icon={Barcode} tone="lilac" /></div>
      <div className="shop-toolbar"><label className="shop-search"><Search size={17} /><input value={searchText} onChange={event => onSearchChange(event.target.value)} placeholder="Search model, variant or IMEI" /></label><span>{filteredProducts.length} products shown</span></div>
      <Table headers={['PHONE / VARIANT', 'IMEI', 'SELLING PRICE', 'ON HAND', 'STATUS']}>
        {filteredProducts.map(product => <tr key={product.model}><td><strong>{product.model}</strong><small>{product.variant}</small></td><td className="shop-mono">{product.imei}</td><td>{money(product.price)}</td><td>{product.stock} units</td><td><span className={`shop-status ${product.status === 'Low stock' ? 'warning' : 'success'}`}>{product.status}</span></td></tr>)}
      </Table>
      {!inventory.length && <p className="shop-empty">Your inventory is empty.</p>}
    </>}

    {section === 'Stock In' && <>
      <PageTitle eyebrow="PURCHASES" title="Stock received" description="Log supplier deliveries and add each device to available stock." />
      <div className="shop-metrics"><Metric label="Received today" value={`${stockReceipts.filter(receipt => receipt.postedAt.slice(0, 10) === toIsoDate(reportNow)).reduce((sum, receipt) => sum + receipt.lines.length, 0)} units`} note="Posted supplier receipts" icon={ArrowDownToLine} /><Metric label="Handsets in stock" value={String(inventory.reduce((sum, product) => sum + product.stock, 0))} note="Current browser inventory" icon={Package} tone="mint" /><Metric label="Supplier receipts" value={String(stockReceipts.length)} note="Saved in this browser" icon={ShoppingBag} tone="lilac" /></div>
      <Suspense fallback={<div className="card shop-loading">Loading stock intake…</div>}><StockIntakePanel products={inventory} receipts={stockReceipts} onPostReceipt={postStockReceipt} /></Suspense>
    </>}

    {section === 'Stock Out' && <>
      <PageTitle eyebrow="STOCK MOVEMENTS" title="Stock out" description="See phones sold, transferred, returned or written off." />
      <div className="shop-metrics"><Metric label="Units sold" value={String(stockOutRows.reduce((sum, row) => sum + row.units, 0))} note="From invoices saved here" icon={ShoppingBag} /><Metric label="Transfers" value="0" note="No transfer records" icon={ArrowUpFromLine} tone="mint" /><Metric label="Returns / service" value="0" note="No return records" icon={CircleAlert} tone="amber" /></div>
      <Table headers={['MOVEMENT', 'DEVICE / IMEI', 'REASON', 'QTY', 'DATE']}>
        {stockOutRows.map(row => <tr key={row.ref}><td><strong className="shop-mono">{row.ref}</strong></td><td><strong>{row.device}</strong><small>{row.details}</small></td><td>{row.reason}</td><td>{row.units}</td><td>{row.date}</td></tr>)}
      </Table>{!stockOutRows.length && <p className="shop-empty">No stock movements recorded.</p>}
    </>}

    {section === 'Billing' && <>
      <PageTitle eyebrow="POINT OF SALE" title="Create a bill" description="Add phones and accessories, then capture payment and customer details." />
      <div className="shop-billing-layout"><article className="card shop-bill-builder">
        <div className="card-heading"><div><h2>Choose products</h2><p className="shop-muted">Search your catalog, then add items to the bill.</p></div><span className="shop-muted">{inventory.length} products</span></div>
        <label className="shop-search shop-billing-search"><Search size={17}/><input value={searchText} onChange={event => onSearchChange(event.target.value)} placeholder="Search product name, brand or IMEI" aria-label="Search products to bill"/></label>
        <div className="shop-category-filters" aria-label="Filter products by brand">{['All', ...new Set(inventory.map(product => product.brand))].map(item => <button key={item} className={category === item ? 'selected' : ''} onClick={() => setCategory(item)}>{item}</button>)}</div>
        <div className="shop-product-picker">{filteredProducts.length ? filteredProducts.map(product => <button key={product.model} disabled={product.stock < 1} onClick={() => addProduct(product)}><span className="shop-product-glyph"><Smartphone size={20} /></span><span><strong>{product.model}</strong><small>{product.brand} · {product.variant} · {product.stock} left</small></span><b>{money(product.price)}</b><Plus size={17} /></button>) : <p className="shop-empty">No products match this search and category.</p>}</div>
      </article><article className="card shop-cart">
        <div className="card-heading"><h2>Current bill</h2><span className="shop-status neutral">Draft</span></div>
        <div className="shop-customer-fields">
          <label className="shop-field">Customer name<input value={customer.name} onChange={event => setCustomer(value => ({ ...value, name: event.target.value }))} placeholder="Customer name" required /></label>
          <label className="shop-field">Mobile number<input type="tel" value={customer.phone} onChange={event => setCustomer(value => ({ ...value, phone: event.target.value }))} placeholder="+91 mobile number" required /></label>
          <label className="shop-field">Customer GSTIN (optional)<input value={customer.gstin} onChange={event => setCustomer(value => ({ ...value, gstin: event.target.value.toUpperCase() }))} placeholder="GSTIN / UIN" maxLength={15} /></label>
          {(subtotal >= 50000 || customer.address || customer.gstin) && <><label className="shop-field">Customer address<input value={customer.address} onChange={event => setCustomer(value => ({ ...value, address: event.target.value }))} placeholder="Billing / delivery address" /></label><label className="shop-field">Place of supply<select value={customer.stateCode} onChange={event => { const option = event.target.selectedOptions[0]; setCustomer(value => ({ ...value, stateCode: event.target.value, state: option?.textContent || '' })); }}><option value="">Choose state</option>{indianStates.map(([name, code]) => <option key={code} value={code}>{name}</option>)}</select></label></>}
          <label className="shop-field">Payment method<select value={customer.payment} onChange={event => setCustomer(value => ({ ...value, payment: event.target.value, financePartner: '' }))}><option>UPI</option><option>Cash</option><option>Card</option><option>Finance</option><option>Bank transfer</option></select></label>
          {customer.payment === 'Finance' && <label className="shop-field">Finance partner<select required value={customer.financePartner} onChange={event => setCustomer(value => ({ ...value, financePartner: event.target.value }))}><option value="">Choose active partner</option>{partners.filter(partner => partner.status === 'Active').map(partner => <option key={partner.id} value={partner.name}>{partner.name}</option>)}</select></label>}
        </div>
        <div className="shop-cart-lines">{cartProducts.length ? cartProducts.map(({ product, quantity }) => <div key={product.model} className="shop-cart-line"><span><strong>{product.model}</strong><small>{product.variant}</small></span><div className="shop-quantity-control"><button type="button" aria-label={`Decrease ${product.model} quantity`} disabled={quantity <= 1} onClick={() => setCart(items => items.map(item => item.model === product.model ? { ...item, quantity: item.quantity - 1 } : item))}><Minus size={13}/></button><b>{quantity}</b><button type="button" aria-label={`Increase ${product.model} quantity`} disabled={quantity >= product.stock} onClick={() => addProduct(product)}><Plus size={13}/></button></div><b>{money(product.price * quantity)}</b><button type="button" className="shop-remove-line" aria-label={`Remove ${product.model}`} onClick={() => setCart(items => items.filter(item => item.model !== product.model))}><Trash2 size={15}/></button></div>) : <p className="shop-empty">Choose a product to add it to this bill.</p>}</div>
        <div className="shop-total-line"><span>Taxable value</span><b>{money(subtotal)}</b></div>
        {shopProfile.gstin ? (taxSummary.breakdown.length ? taxSummary.breakdown.map(row => row.igst > 0
          ? <div className="shop-total-line" key={`igst-${row.rate}`}><span>IGST ({row.rate}%)</span><b>{money(row.igst)}</b></div>
          : <Fragment key={`gst-${row.rate}`}><div className="shop-total-line"><span>CGST ({row.rate / 2}%)</span><b>{money(row.cgst)}</b></div><div className="shop-total-line"><span>SGST ({row.rate / 2}%)</span><b>{money(row.sgst)}</b></div></Fragment>
        ) : <p className="shop-footnote">No GST is due on these items.</p>) : <p className="shop-footnote">GST is not added until your shop GSTIN is configured.</p>}
        <div className="shop-total-line shop-grand-total"><span>Total payable</span><b>{money(taxSummary.total)}</b></div>
        {billError && <p className="shop-form-error" role="alert">{billError}</p>}
        <button className="primary shop-complete" disabled={!cartProducts.length} onClick={completeSale}><Printer size={17}/>Complete sale &amp; print invoice</button>
        <small className="shop-demo-note">Payment is not processed here. Verify your tax details before issuing an invoice.</small>
      </article></div>
    </>}

    {section === 'Invoices' && <>
      <PageTitle eyebrow="SALES RECORDS" title="Invoices" description="Review payment status, balances and recent customer bills." action={<button className="primary" onClick={() => onNavigate('Billing')}><Plus size={17} />New invoice</button>} />
      <div className="shop-metrics"><Metric label="Saved invoices" value={String(sales.length)} note="Bills saved in this browser" icon={FileText} /><Metric label="Sales recorded" value={money(salesRecorded)} note="Payment is not processed" icon={Check} tone="mint" /></div>
      <Table headers={['INVOICE', 'CUSTOMER', 'DATE', 'AMOUNT', 'PAYMENT', 'ACTION']}>
        {sales.map(invoice => <tr key={invoice.id}><td><strong className="shop-mono">{invoice.id}</strong></td><td>{invoice.customer}</td><td>{dateLabel(invoice.createdAt.slice(0, 10))}</td><td><strong>{money(invoice.total)}</strong></td><td><span className="shop-status neutral">{invoice.paymentMethod} · not processed</span></td><td><button className="shop-table-action" onClick={() => setActiveInvoice(invoice)}><Printer size={15}/>Print</button></td></tr>)}
      </Table>{!sales.length && <p className="shop-empty">No invoices yet.</p>}
      <p className="shop-footnote">Invoices created here are stored in this browser only.</p>
    </>}

    {section === 'Customers' && <>
      <PageTitle eyebrow="CUSTOMER BOOK" title="Customers" description="Keep purchase history and contact details together for service and warranty follow-up." />
      <div className="shop-metrics"><Metric label="Customers" value={String(customerRows.length)} note="From invoices saved here" icon={UsersRound} /><Metric label="Sales linked to customers" value={String(sales.length)} note="Invoices recorded here" icon={Smartphone} tone="amber" /><Metric label="Repeat customers" value={String(customerRows.filter(customer => customer.purchases > 1).length)} note="More than one saved invoice" icon={ShoppingBag} tone="mint" /></div>
      <div className="shop-toolbar"><label className="shop-search"><Search size={17} /><input value={searchText} onChange={event => onSearchChange(event.target.value)} placeholder="Search customer name or phone" /></label><span>{filteredCustomers.length} customers shown</span></div>
      <Table headers={['CUSTOMER', 'PHONE', 'LAST PURCHASE', 'BILLS', 'LIFETIME SPEND']}>
        {filteredCustomers.map(customer => <tr key={customer.phone}><td><strong>{customer.name}</strong></td><td>{customer.phone}</td><td>{dateLabel(customer.last)}</td><td>{customer.purchases}</td><td><strong>{money(customer.spent)}</strong></td></tr>)}
      </Table>{!filteredCustomers.length && <p className="shop-empty">No customer records yet.</p>}
    </>}

    {section === 'Reports' && <>
      <PageTitle eyebrow="SHOP PERFORMANCE" title="Sales & stock reports" description="Daily, monthly or custom date-range performance for sales, payments and stock." action={<button className="outline" disabled={!reportRows.length} onClick={() => exportSalesReport(reportRows)}><FileText size={17} />Export CSV</button>} />
      <div className="shop-report-periods" role="group" aria-label="Report date range">{['Daily', 'Monthly', '7 days', '30 days', '90 days', 'Custom'].map(period => <button key={period} className={reportPeriod === period ? 'selected' : ''} onClick={() => setReportPeriod(period)}>{period}</button>)}</div>
      {reportPeriod === 'Custom' && <div className="shop-custom-dates"><label>From<input type="date" value={reportStart} max={reportEnd} onChange={event => setReportStart(event.target.value)} /></label><label>To<input type="date" value={reportEnd} min={reportStart} max={toIsoDate(reportNow)} onChange={event => setReportEnd(event.target.value)} /></label></div>}
      <div className="shop-metrics"><Metric label="Sales in period" value={money(reportTotal)} note={`${reportRows.length} invoices in selected range`} icon={ShoppingBag} /><Metric label="Units sold" value={String(reportUnits)} note="From invoices in this period" icon={Smartphone} tone="mint" /><Metric label="Average bill" value={money(reportAverage)} note="Sales divided by invoice count" icon={FileText} tone="lilac" /><Metric label="Low-stock products" value={String(inventory.filter(product => product.stock <= 2).length)} note="2 or fewer units on hand" icon={CircleAlert} tone="amber" /></div>
      <div className="shop-report-grid"><article className="card"><div className="card-heading"><div><h2>Sales by date</h2><p className="shop-muted">Revenue from invoices in the selected period</p></div><span className="shop-muted">{reportRows.length} bills</span></div>{Object.entries(reportRows.reduce<Record<string, number>>((daily, row) => { daily[row.date] = (daily[row.date] || 0) + row.amount; return daily; }, {})).sort(([a], [b]) => b.localeCompare(a)).map(([date, amount]) => <div className="shop-report-row" key={date}><span><strong>{dateLabel(date)}</strong><small>{reportRows.filter(row => row.date === date).length} invoices</small></span><div><i style={{ width: `${Math.max(4, amount / Math.max(1, ...Object.values(reportRows.reduce<Record<string, number>>((daily, row) => { daily[row.date] = (daily[row.date] || 0) + row.amount; return daily; }, {}))) * 100)}%` }} /></div><b>{money(amount)}</b></div>)}{!reportRows.length && <p className="shop-empty">No invoices in this date range yet.</p>}</article><article className="card shop-payment-mix"><h2>Payment methods</h2><p className="shop-muted">Invoice value by method</p><div className="shop-payment-total">{money(reportTotal)}</div>{reportPayments.map(({ method, amount }) => <div className="shop-payment-row" key={method}><span><i />{method}</span><strong>{reportTotal ? `${Math.round(amount / reportTotal * 100)}%` : '0%'}</strong><small>{money(amount)}</small></div>)}</article></div>
      <article className="card shop-report-stock"><div className="card-heading"><div><h2>Stock status</h2><p className="shop-muted">Current stock snapshot</p></div><button className="shop-table-action" onClick={() => onNavigate('Inventory')}>Open inventory <Package size={15}/></button></div><Table headers={['PRODUCT', 'BRAND', 'ON HAND', 'STATUS']}>{inventory.map(product => <tr key={product.model}><td><strong>{product.model}</strong><small>{product.variant}</small></td><td>{product.brand}</td><td>{product.stock}</td><td><span className={`shop-status ${product.stock <= 2 ? 'warning' : 'success'}`}>{product.stock <= 2 ? 'Reorder soon' : 'In stock'}</span></td></tr>)}</Table>{!inventory.length && <p className="shop-empty">No inventory records yet.</p>}</article>
    </>}

    {section === 'Finance Partners' && <>
      <PageTitle eyebrow="PAYMENT OPTIONS" title="Finance partners" description="Configure the lenders your shop works with for customer phone financing." />
      <form className="card shop-partner-form" onSubmit={event => { event.preventDefault(); if (!partnerDraft.name.trim()) return; setPartners(items => [...items, { ...partnerDraft, id: crypto.randomUUID(), status: 'Active' }]); setPartnerDraft({ name: '', type: 'Consumer durable loan', contact: '', notes: '' }); }}>
        <h2>Add a finance partner</h2><div className="shop-partner-fields"><label className="shop-field">Provider name<input value={partnerDraft.name} onChange={event => setPartnerDraft(draft => ({ ...draft, name: event.target.value }))} placeholder="e.g. Bajaj Finance" required/></label><label className="shop-field">Finance type<select value={partnerDraft.type} onChange={event => setPartnerDraft(draft => ({ ...draft, type: event.target.value }))}><option>Consumer durable loan</option><option>No-cost EMI</option><option>Credit card EMI</option><option>BNPL</option><option>Other</option></select></label><label className="shop-field">Partner contact<input value={partnerDraft.contact} onChange={event => setPartnerDraft(draft => ({ ...draft, contact: event.target.value }))} placeholder="Representative / phone / email"/></label><label className="shop-field">Shop notes<input value={partnerDraft.notes} onChange={event => setPartnerDraft(draft => ({ ...draft, notes: event.target.value }))} placeholder="Settlement terms or scheme notes"/></label></div><button className="primary"><Plus size={16}/>Add partner</button></form>
      <div className="shop-partner-grid">{partners.map(partner => <article className="card shop-partner-card" key={partner.id}><div className="shop-partner-icon"><Handshake size={21}/></div><div className="shop-partner-title"><span><h2>{partner.name}</h2><small>{partner.type}</small></span><span className={`shop-status ${partner.status === 'Active' ? 'success' : 'neutral'}`}>{partner.status}</span></div><label className="shop-field">Partner contact<input value={partner.contact} onChange={event => setPartners(items => items.map(item => item.id === partner.id ? { ...item, contact: event.target.value } : item))} placeholder="Representative / phone / email"/></label><label className="shop-field">Notes<textarea value={partner.notes} onChange={event => setPartners(items => items.map(item => item.id === partner.id ? { ...item, notes: event.target.value } : item))} rows={3}/></label><div className="shop-partner-actions"><button className="outline" onClick={() => setPartners(items => items.map(item => item.id === partner.id ? { ...item, status: item.status === 'Active' ? 'Paused' : 'Active' } : item))}>{partner.status === 'Active' ? 'Pause partner' : 'Activate partner'}</button><button className="text-button" onClick={() => setPartners(items => items.filter(item => item.id !== partner.id))}>Remove</button></div></article>)}</div>
      <p className="shop-footnote">This is a local configuration list only. It does not connect to lender systems or submit finance applications.</p>
    </>}
  </div>
  {activeInvoice && <section id="shop-invoice-print" className="shop-invoice-print" aria-label="Invoice print preview">
    <header className="shop-invoice-header"><div>{activeInvoice.shop.logoUrl && <img className="shop-invoice-logo" src={activeInvoice.shop.logoUrl} alt="Shop logo" />}<h1>{activeInvoice.shop.legalName || activeInvoice.shop.shopName}</h1><p>{activeInvoice.shop.address}</p>{activeInvoice.shop.phone && <p>Phone: {activeInvoice.shop.phone}</p>}{activeInvoice.shop.email && <p>Email: {activeInvoice.shop.email}</p>}{activeInvoice.shop.gstin && <p><strong>GSTIN:</strong> {activeInvoice.shop.gstin}</p>}</div><div className="shop-invoice-heading"><h2>{activeInvoice.shop.gstin ? 'TAX INVOICE' : 'SALES RECEIPT'}</h2><strong>{activeInvoice.id}</strong><span>Issued: {dateLabel(activeInvoice.createdAt.slice(0, 10))}</span></div></header>
    <div className="shop-invoice-parties"><div><h3>Bill to</h3><strong>{activeInvoice.customer}</strong><span>{activeInvoice.phone}</span>{activeInvoice.address && <span>{activeInvoice.address}</span>}{activeInvoice.gstin && <span>GSTIN / UIN: {activeInvoice.gstin}</span>}</div><div><h3>Supply details</h3><span>Place of supply: {activeInvoice.state || activeInvoice.shop.state || 'Not provided'}{activeInvoice.stateCode ? ` (${activeInvoice.stateCode})` : ''}</span><span>Delivery address: {activeInvoice.address || 'Same as billing address'}</span><span>Reverse charge: No</span><span>Payment method selected: {activeInvoice.paymentMethod}{activeInvoice.financePartner ? ` · ${activeInvoice.financePartner}` : ''} (not processed)</span></div></div>
    <table className="shop-invoice-table"><thead><tr><th>#</th><th>HSN</th><th>Description</th><th>Qty / UQC</th><th>Unit rate</th><th>Taxable value</th><th>GST rate</th><th>Tax amount</th></tr></thead><tbody>{activeInvoice.lines.map((line, index) => <tr key={`${line.model}-${index}`}><td>{index + 1}</td><td>{line.hsn}</td><td><strong>{line.model}</strong><small>{line.variant}</small></td><td>{line.quantity} / pcs</td><td>{money(line.unitPrice)}</td><td>{money(line.taxableValue)}</td><td>{activeInvoice.shop.gstin ? `${line.gstRate}%` : '—'}</td><td>{money(line.taxAmount)}</td></tr>)}</tbody></table>
    <div className="shop-invoice-totals"><div><span>Taxable value</span><strong>{money(activeInvoice.taxableValue)}</strong></div>{activeInvoice.taxAmount > 0 && invoiceBreakup.map(row => row.igst > 0
      ? <div key={`igst-${row.rate}`}><span>IGST ({row.rate}%)</span><strong>{money(row.igst)}</strong></div>
      : <Fragment key={`gst-${row.rate}`}><div><span>CGST ({row.rate / 2}%)</span><strong>{money(row.cgst)}</strong></div><div><span>SGST / UTGST ({row.rate / 2}%)</span><strong>{money(row.sgst)}</strong></div></Fragment>)}<div className="shop-invoice-grand"><span>Total payable</span><strong>{money(activeInvoice.total)}</strong></div><div><span>Payment status</span><strong>Not processed</strong></div></div>
    <footer className="shop-invoice-footer"><p>Thank you for shopping with us.</p><span>{activeInvoice.shop.legalName || activeInvoice.shop.shopName}</span><div className="shop-signature-line">Authorized signature</div><small>Invoice calculations and payment records require verification before use for accounting or tax filing.</small></footer>
  </section>}
  </>;
}
