import type React from 'react';
import { indianStates } from './mobileShopData';
import { Fragment, lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
const StockIntakePanel = lazy(() => import('./StockIntakePanel'));
import type { IntakeCatalogProduct, StockReceipt } from '../features/stock-intake/stockIntake';
import { calculateInvoiceTax, type TaxBreakupRow } from '../features/billing/tax';
import { serializeCsv } from '../lib/csv';
import { ProductCatalogPanel } from './ProductCatalogPanel';
import { ServerStockBalancesPanel } from './ServerStockBalancesPanel';
import { readTenantJson, scopedStorageKey, writeTenantJson } from '../lib/tenantStorage';
import { productService, type ProductRecord } from '../features/catalog/productService';
import { inventoryService, type StoreMovementWithProduct, type StoreStockBalance } from '../features/catalog/inventoryService';
import { stockIntakeService } from '../features/stock-intake/stockIntakeService';
import { customerService } from '../features/customers/customerService';
import { salesService } from '../features/billing/salesService';
import type {
  CustomerRecord,
  ExpensePaymentMethod,
  ExpenseRecord,
  InventoryUnitRecord,
  OrganizationBusinessSettings,
  SalePaymentMethod,
  SaleRecord,
  SaleReturnRecord,
  SaleRefundPaymentRecord,
  StockReceiptRecord,
  SupplierRecord,
} from '../types/database';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Check,
  CircleAlert,
  FileText,
  Handshake,
  Minus,
  Package,
  Plus,
  Printer,
  RotateCcw,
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

type CartItem = { productId: string; quantity: number; unitIds: string[] };
type PrintableInvoice = {
  id: string;
  createdAt: string;
  customer: string;
  phone: string;
  address: string;
  state: string;
  stateCode: string;
  gstin: string;
  paymentMethod: string;
  lines: {
    model: string;
    variant: string;
    hsn: string;
    quantity: number;
    unitPrice: number;
    taxableValue: number;
    taxAmount: number;
    gstRate: number;
  }[];
  taxableValue: number;
  taxAmount: number;
  total: number;
  interState: boolean;
  shop: ShopBusinessProfile;
  taxBreakup: TaxBreakupRow[];
};
type FinancePartner = { id: string; name: string; type: string; contact: string; status: 'Active' | 'Paused'; notes: string };

const money = (amount: number) => `₹${Number(amount).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

const paymentLabels: Record<SalePaymentMethod, string> = {
  upi: 'UPI',
  cash: 'Cash',
  card: 'Card',
  finance: 'Finance',
  bank_transfer: 'Bank transfer',
  other: 'Other',
};

function useBrowserSaved<T>(key: string, initial: T): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [value, setValue] = useState<T>(initial);
  const [hydratedKey, setHydratedKey] = useState('');
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      setValue(readTenantJson<T>(key, initial));
      setHydratedKey(key);
    });
    return () => { cancelled = true; };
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
  return new Date(`${value.slice(0, 10)}T12:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function exportSalesReport(rows: { id: string; date: string; customer: string; amount: number; units: number; payment: string }[]) {
  const csv = serializeCsv([['Invoice', 'Date', 'Customer', 'Amount', 'Units', 'Payment'], ...rows.map(row => [row.id, row.date, row.customer, row.amount, row.units, row.payment])]);
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  link.download = 'shopos-sales-report.csv';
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

function toPrintableInvoice(sale: SaleRecord, shop: ShopBusinessProfile): PrintableInvoice {
  const interState = Boolean(sale.tax_snapshot?.inter_state);
  const taxEnabled = Boolean(sale.tax_snapshot?.tax_enabled ?? shop.gstin);
  const rateBuckets = new Map<number, TaxBreakupRow>();
  for (const line of sale.lines) {
    const rate = Number(line.tax_rate);
    const taxAmt = Number(line.tax_amount);
    const taxable = Number(line.taxable_value);
    if (rate <= 0 && taxAmt <= 0) continue;
    const bucket = rateBuckets.get(rate) ?? { rate, taxableValue: 0, taxAmount: 0, cgst: 0, sgst: 0, igst: 0 };
    bucket.taxableValue = Math.round((bucket.taxableValue + taxable) * 100) / 100;
    bucket.taxAmount = Math.round((bucket.taxAmount + taxAmt) * 100) / 100;
    if (interState) {
      bucket.igst = Math.round((bucket.igst + taxAmt) * 100) / 100;
    } else {
      const cgstHalf = Math.round((taxAmt / 2) * 100) / 100;
      const sgstHalf = Math.round((taxAmt - cgstHalf) * 100) / 100;
      bucket.cgst = Math.round((bucket.cgst + cgstHalf) * 100) / 100;
      bucket.sgst = Math.round((bucket.sgst + sgstHalf) * 100) / 100;
    }
    rateBuckets.set(rate, bucket);
  }
  const stateName = indianStates.find(([, code]) => code === sale.customer_state_code_snapshot)?.[0] || '';
  return {
    id: sale.invoice_number,
    createdAt: sale.created_at,
    customer: sale.customer_name_snapshot,
    phone: sale.customer_phone_snapshot,
    address: sale.customer_address_snapshot,
    state: stateName,
    stateCode: sale.customer_state_code_snapshot,
    gstin: sale.customer_gstin_snapshot,
    paymentMethod: paymentLabels[sale.payment_method] || sale.payment_method,
    lines: sale.lines.map(line => ({
      model: line.product_name_snapshot,
      variant: line.variant_snapshot,
      hsn: line.hsn_snapshot,
      quantity: Number(line.quantity),
      unitPrice: Number(line.unit_price),
      taxableValue: Number(line.taxable_value),
      taxAmount: Number(line.tax_amount),
      gstRate: taxEnabled ? Number(line.tax_rate) : 0,
    })),
    taxableValue: Number(sale.taxable_subtotal),
    taxAmount: Number(sale.tax_total),
    total: Number(sale.total),
    interState,
    shop: {
      ...shop,
      gstin: sale.tax_snapshot?.seller_gstin ?? shop.gstin,
      stateCode: sale.tax_snapshot?.seller_state_code ?? shop.stateCode,
    },
    taxBreakup: [...rateBuckets.values()].sort((a, b) => a.rate - b.rate),
  };
}

export default function MobileShopSection({
  section,
  onNavigate,
  organizationId,
  storeId,
  searchText = '',
  onSearchChange = () => {},
  shopProfile,
  serverSettings = null,
  dashboardWidgetIds = [],
  enabledModuleIds = [],
  canManageProducts = false,
}: {
  section: string;
  onNavigate: (name: string) => void;
  organizationId: string;
  storeId: string;
  searchText?: string;
  onSearchChange?: (value: string) => void;
  shopProfile: ShopBusinessProfile;
  serverSettings?: OrganizationBusinessSettings | null;
  dashboardWidgetIds?: string[];
  enabledModuleIds?: string[];
  canManageProducts?: boolean;
}) {
  const dashboardWidgets = new Set(dashboardWidgetIds);
  const enabledModules = new Set(enabledModuleIds);
  const canNavigateTo = (moduleId: string) => enabledModules.has(moduleId);

  const effectiveShop: ShopBusinessProfile = useMemo(() => {
    const stateCode = serverSettings?.state_code || shopProfile.stateCode;
    return {
      shopName: serverSettings?.shop_name || shopProfile.shopName,
      legalName: serverSettings?.legal_name || shopProfile.legalName,
      gstin: serverSettings?.gstin || shopProfile.gstin,
      address: serverSettings?.address || shopProfile.address,
      phone: serverSettings?.phone || shopProfile.phone,
      email: serverSettings?.email || shopProfile.email,
      stateCode,
      state: indianStates.find(([, code]) => code === stateCode)?.[0] || shopProfile.state,
      invoicePrefix: serverSettings?.invoice_prefix || shopProfile.invoicePrefix || 'INV',
      logoUrl: shopProfile.logoUrl,
    };
  }, [serverSettings, shopProfile]);

  // Finance partner list remains local configuration in Phase 4 (lender integrations belong to Phase 6/8).
  const [partners, setPartners] = useBrowserSaved<FinancePartner[]>(scopedStorageKey('shopos-finance-partners-v1', organizationId), []);
  const [partnerDraft, setPartnerDraft] = useState({ name: '', type: 'Consumer durable loan', contact: '', notes: '' });

  const [serverProducts, setServerProducts] = useState<ProductRecord[]>([]);
  const [serverBalances, setServerBalances] = useState<StoreStockBalance[]>([]);
  const [serverUnits, setServerUnits] = useState<InventoryUnitRecord[]>([]);
  const [serverMovements, setServerMovements] = useState<StoreMovementWithProduct[]>([]);
  const [serverSuppliers, setServerSuppliers] = useState<SupplierRecord[]>([]);
  const [serverReceipts, setServerReceipts] = useState<StockReceiptRecord[]>([]);
  const [serverCustomers, setServerCustomers] = useState<CustomerRecord[]>([]);
  const [serverSales, setServerSales] = useState<SaleRecord[]>([]);
  const [serverReturns, setServerReturns] = useState<SaleReturnRecord[]>([]);
  const [serverRefundPayments, setServerRefundPayments] = useState<SaleRefundPaymentRecord[]>([]);
  const [serverExpenses, setServerExpenses] = useState<ExpenseRecord[]>([]);
  const [reloadTick, setReloadTick] = useState(0);
  const [loadedScope, setLoadedScope] = useState('');
  const [serverError, setServerError] = useState('');

  const scopeKey = `${organizationId}:${storeId}`;
  const triggerRefresh = useCallback(() => setReloadTick(value => value + 1), []);

  useEffect(() => {
    let active = true;
    if (!organizationId) return () => { active = false; };

    const load = async () => {
      const [products, suppliers, balances, units, movements, receipts, customers, sales, expenses] = await Promise.all([
        productService.listForOrganization(organizationId),
        stockIntakeService.listSuppliers(organizationId),
        storeId ? inventoryService.listForStore(organizationId, storeId) : Promise.resolve([]),
        storeId ? inventoryService.listInStockUnits(organizationId, storeId) : Promise.resolve([]),
        storeId ? inventoryService.listMovements(organizationId, storeId) : Promise.resolve([]),
        storeId ? stockIntakeService.listReceipts(organizationId, storeId) : Promise.resolve([]),
        storeId ? customerService.listForStore(organizationId, storeId) : Promise.resolve([]),
        storeId ? salesService.listSales(organizationId, storeId) : Promise.resolve([]),
        storeId ? salesService.listExpenses(organizationId, storeId) : Promise.resolve([]),
      ]);
      const returns = storeId ? await salesService.listSaleReturns(organizationId, storeId) : [];
      const refundPayments = storeId
        ? await salesService.listSaleRefundPayments(organizationId, storeId, returns.map(item => item.id))
        : [];
      if (!active) return;
      setServerProducts(products);
      setServerSuppliers(suppliers);
      setServerBalances(balances);
      setServerUnits(units);
      setServerMovements(movements);
      setServerReceipts(receipts);
      setServerCustomers(customers);
      setServerSales(sales);
      setServerReturns(returns as SaleReturnRecord[]);
      setServerRefundPayments(refundPayments as SaleRefundPaymentRecord[]);
      setServerExpenses(expenses);
      setLoadedScope(scopeKey);
      setServerError('');
    };

    void load().catch(cause => {
      if (!active) return;
      setLoadedScope(scopeKey);
      setServerError(cause instanceof Error ? cause.message : 'Workspace records could not be loaded.');
    });

    return () => { active = false; };
  }, [organizationId, storeId, scopeKey, reloadTick]);

  // Billing state
  const [cart, setCart] = useState<CartItem[]>([]);
  const [category, setCategory] = useState('All');
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [customerDraft, setCustomerDraft] = useState({ name: '', phone: '', address: '', state: '', stateCode: '', gstin: '', payment: 'upi' as SalePaymentMethod });
  const [saveCustomerToBranch, setSaveCustomerToBranch] = useState(false);
  const [saleIdempotencyKey, setSaleIdempotencyKey] = useState(() => crypto.randomUUID());
  const [billingBusy, setBillingBusy] = useState(false);
  const [billError, setBillError] = useState('');
  const [billNotice, setBillNotice] = useState('');
  const [activeInvoice, setActiveInvoice] = useState<PrintableInvoice | null>(null);

  // Return modal/inline state
  const [returningSale, setReturningSale] = useState<SaleRecord | null>(null);
  const [returnReason, setReturnReason] = useState('');
  const [returnBusy, setReturnBusy] = useState(false);
  const [returnNotice, setReturnNotice] = useState('');
  const [returnError, setReturnError] = useState('');
  const [returnIdempotencyKey, setReturnIdempotencyKey] = useState(() => crypto.randomUUID());
  const [returnQuantities, setReturnQuantities] = useState<Record<string, number>>({});
  const [returnMaxQuantities, setReturnMaxQuantities] = useState<Record<string, number>>({});
  const [returnableUnits, setReturnableUnits] = useState<{
    id: string; sale_line_id: string; product_id: string; imei: string | null; serial_number: string | null
  }[]>([]);
  const [returnUnitSelections, setReturnUnitSelections] = useState<Record<string, string[]>>({});
  const [refundDrafts, setRefundDrafts] = useState<Record<string, {
    amount: string; method: SalePaymentMethod; reference: string; idempotencyKey: string
  }>>({});
  const [refundBusyId, setRefundBusyId] = useState('');
  const [refundError, setRefundError] = useState('');
  const [refundNotice, setRefundNotice] = useState('');

  // Supplier creation state
  const [supplierForm, setSupplierForm] = useState({ name: '', phone: '', email: '', address: '', gstin: '' });
  const [supplierBusy, setSupplierBusy] = useState(false);
  const [supplierMsg, setSupplierMsg] = useState('');
  const [supplierErr, setSupplierErr] = useState('');

  // Customer directory form state
  const [customerForm, setCustomerForm] = useState({ id: '', name: '', phone: '', email: '', address: '', stateCode: '', gstin: '' });
  const [customerBusy, setCustomerBusy] = useState(false);
  const [customerMsg, setCustomerMsg] = useState('');
  const [customerErr, setCustomerErr] = useState('');

  // Expense form & reporting state
  const [reportNow] = useState(() => new Date());
  const [todayLabel] = useState(() => new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }));
  const [reportPeriod, setReportPeriod] = useState('Monthly');
  const [reportStart, setReportStart] = useState(() => toIsoDate(new Date(new Date().getFullYear(), new Date().getMonth(), 1)));
  const [reportEnd, setReportEnd] = useState(() => toIsoDate(new Date()));
  const [expenseForm, setExpenseForm] = useState({ category: '', description: '', amount: '', paymentMethod: 'cash' as ExpensePaymentMethod, expenseDate: toIsoDate(new Date()), reference: '' });
  const [expenseBusy, setExpenseBusy] = useState(false);
  const [expenseErr, setExpenseErr] = useState('');
  const [expenseMsg, setExpenseMsg] = useState('');

  const availableBalances = useMemo(
    () => serverBalances.filter(item => item.is_available && Number(item.quantity_on_hand) > 0),
    [serverBalances],
  );
  const filteredBillable = useMemo(
    () => availableBalances.filter(item => (category === 'All' || (item.product.brand || 'General') === category)
      && `${item.product.name} ${item.product.brand} ${item.product.model} ${item.product.variant} ${item.product.sku || ''}`.toLowerCase().includes(searchText.toLowerCase())),
    [availableBalances, category, searchText],
  );

  const salesRecorded = serverSales.reduce((sum, sale) => sum + Number(sale.total), 0);
  const stockOnHand = serverBalances.reduce((sum, item) => sum + Number(item.quantity_on_hand), 0);
  const lowStockBalances = serverBalances.filter(item => item.is_available && Number(item.quantity_on_hand) <= Number(item.reorder_level));

  const cartLines = useMemo(() => cart.map(item => ({
    item,
    balance: serverBalances.find(balance => balance.product_id === item.productId),
  })).filter((entry): entry is { item: CartItem; balance: StoreStockBalance } => Boolean(entry.balance)), [cart, serverBalances]);

  const taxEnabled = Boolean(effectiveShop.gstin);
  const priceTaxMode = serverSettings?.price_tax_mode ?? null;
  const gstPricingMissing = taxEnabled && !priceTaxMode;
  const interState = Boolean(taxEnabled && customerDraft.stateCode && effectiveShop.stateCode && customerDraft.stateCode !== effectiveShop.stateCode);

  const taxSummary = useMemo(() => calculateInvoiceTax(
    cartLines.map(({ item, balance }) => ({
      quantity: item.quantity,
      unitPrice: Number(balance.selling_price),
      gstRate: Number(balance.product.gst_rate ?? 0),
      isTaxable: balance.product.is_taxable ?? true,
    })),
    { taxEnabled, interState, priceTaxMode: priceTaxMode ?? 'exclusive' },
  ), [cartLines, taxEnabled, interState, priceTaxMode]);

  const customerStats = useMemo(() => {
    const byCustomer = new Map<string, { bills: number; spent: number; lastDate: string }>();
    for (const sale of serverSales) {
      const key = sale.customer_id || `phone:${sale.customer_phone_snapshot}`;
      const existing = byCustomer.get(key);
      const dateStr = sale.created_at.slice(0, 10);
      if (existing) {
        existing.bills += 1;
        existing.spent += Number(sale.total);
        if (dateStr > existing.lastDate) existing.lastDate = dateStr;
      } else {
        byCustomer.set(key, { bills: 1, spent: Number(sale.total), lastDate: dateStr });
      }
    }
    return byCustomer;
  }, [serverSales]);

  const filteredCustomers = useMemo(
    () => serverCustomers.filter(customer => `${customer.name} ${customer.phone} ${customer.email}`.toLowerCase().includes(searchText.toLowerCase())),
    [serverCustomers, searchText],
  );

  const intakeProducts: IntakeCatalogProduct[] = useMemo(() => {
    const stockByProduct = new Map(serverBalances.map(balance => [balance.product_id, Number(balance.quantity_on_hand)]));
    return serverProducts.map(product => ({
      id: product.id,
      name: product.name,
      model: product.model || product.name,
      brand: product.brand,
      variant: product.variant,
      stock: stockByProduct.get(product.id) ?? 0,
      tracksImei: product.tracks_imei,
      tracksSerial: product.tracks_serial,
    }));
  }, [serverProducts, serverBalances]);

  const mappedReceipts: StockReceipt[] = useMemo(() => serverReceipts.map(receipt => ({
    id: receipt.id,
    supplier: receipt.supplier_name,
    supplierId: receipt.supplier_id,
    invoiceNumber: receipt.invoice_number,
    invoiceDate: receipt.invoice_date,
    method: receipt.intake_method,
    postedAt: receipt.posted_at,
    lines: receipt.lines.map(line => ({
      id: line.id,
      productId: line.product_id,
      model: line.product_name_snapshot,
      variant: line.variant_snapshot,
      quantity: line.quantity,
      unitCost: Number(line.unit_cost),
      serialNumbers: [''],
      imeis: [''],
    })),
  })), [serverReceipts]);

  const { reportStartDate, reportEndDate } = useMemo(() => {
    const today = toIsoDate(reportNow);
    const monthStart = toIsoDate(new Date(reportNow.getFullYear(), reportNow.getMonth(), 1));
    const subtractDays = (days: number) => { const d = new Date(reportNow); d.setDate(d.getDate() - days); return toIsoDate(d); };
    const start = reportPeriod === 'Daily' ? today : reportPeriod === 'Monthly' ? monthStart : reportPeriod === '7 days' ? subtractDays(6) : reportPeriod === '30 days' ? subtractDays(29) : reportPeriod === 'Custom' ? reportStart : subtractDays(89);
    const end = reportPeriod === 'Custom' ? reportEnd : today;
    return { reportStartDate: start, reportEndDate: end };
  }, [reportPeriod, reportStart, reportEnd, reportNow]);

  const reportRows = useMemo(() => serverSales
    .map(sale => ({
      id: sale.invoice_number,
      customer: sale.customer_name_snapshot,
      date: sale.created_at.slice(0, 10),
      amount: Number(sale.total),
      units: sale.lines.reduce((sum, line) => sum + Number(line.quantity), 0),
      payment: paymentLabels[sale.payment_method] || sale.payment_method,
    }))
    .filter(row => row.date >= reportStartDate && row.date <= reportEndDate)
    .sort((a, b) => b.date.localeCompare(a.date)), [serverSales, reportStartDate, reportEndDate]);

  const reportExpenses = useMemo(
    () => serverExpenses.filter(expense => expense.status === 'posted' && expense.expense_date >= reportStartDate && expense.expense_date <= reportEndDate),
    [serverExpenses, reportStartDate, reportEndDate],
  );

  const reportTotal = reportRows.reduce((sum, row) => sum + row.amount, 0);
  const reportUnits = reportRows.reduce((sum, row) => sum + row.units, 0);
  const reportExpenseTotal = reportExpenses.reduce((sum, item) => sum + Number(item.amount), 0);
  const reportAverage = reportRows.length ? Math.round(reportTotal / reportRows.length) : 0;
  const reportPayments = ['UPI', 'Card', 'Cash', 'Finance', 'Bank transfer'].map(method => ({
    method,
    amount: reportRows.filter(row => row.payment === method).reduce((sum, row) => sum + row.amount, 0),
  }));

  useEffect(() => {
    if (!activeInvoice) return;
    const afterPrint = () => setActiveInvoice(null);
    window.addEventListener('afterprint', afterPrint);
    const timer = window.setTimeout(() => window.print(), 150);
    return () => { window.clearTimeout(timer); window.removeEventListener('afterprint', afterPrint); };
  }, [activeInvoice]);

  const resetSaleIdempotency = () => setSaleIdempotencyKey(crypto.randomUUID());

  const addProductToCart = (balance: StoreStockBalance) => {
    setBillError('');
    setBillNotice('');
    resetSaleIdempotency();
    setCart(items => {
      const existing = items.find(item => item.productId === balance.product_id);
      if (existing) {
        if (existing.quantity >= Number(balance.quantity_on_hand)) return items;
        return items.map(item => item.productId === balance.product_id ? { ...item, quantity: item.quantity + 1 } : item);
      }
      return [...items, { productId: balance.product_id, quantity: 1, unitIds: [] }];
    });
  };

  const toggleCartUnit = (productId: string, unitId: string, maxUnits: number) => {
    resetSaleIdempotency();
    setCart(items => items.map(item => {
      if (item.productId !== productId) return item;
      const selected = item.unitIds.includes(unitId)
        ? item.unitIds.filter(id => id !== unitId)
        : item.unitIds.length < maxUnits ? [...item.unitIds, unitId] : item.unitIds;
      return { ...item, unitIds: selected };
    }));
  };

  const completeSale = async () => {
    setBillError('');
    setBillNotice('');
    if (!storeId) { setBillError('Select an active branch first.'); return; }
    if (!cartLines.length) return;
    if (gstPricingMissing) {
      setBillError('Choose inclusive or exclusive GST pricing in Settings → Shop details before completing a GST invoice.');
      return;
    }
    if (!customerDraft.name.trim() || !customerDraft.phone.trim()) {
      setBillError('Enter the customer name and phone number to complete the bill.');
      return;
    }
    if (effectiveShop.gstin && (!effectiveShop.shopName.trim() || !effectiveShop.legalName.trim() || !effectiveShop.address.trim() || !effectiveShop.stateCode.trim())) {
      setBillError('Complete your shop name, legal name, registered address, and state in Settings → Shop details before issuing a GST tax invoice.');
      return;
    }
    if (customerDraft.gstin && (!customerDraft.address.trim() || !customerDraft.stateCode)) {
      setBillError('For a GST-registered customer, enter their billing address and state.');
      return;
    }
    if (taxSummary.taxableSubtotal >= 50000 && !customerDraft.gstin && (!customerDraft.address.trim() || !customerDraft.stateCode)) {
      setBillError('For an unregistered customer and taxable value of ₹50,000 or more, enter their address and state.');
      return;
    }

    for (const { item, balance } of cartLines) {
      if (balance.product.tracks_imei || balance.product.tracks_serial) {
        if (item.unitIds.length !== item.quantity) {
          setBillError(`Select ${item.quantity} IMEI/serial unit(s) for ${balance.product.name}.`);
          return;
        }
      }
    }

    setBillingBusy(true);
    try {
      let customerId: string | null = selectedCustomerId || null;
      if (!customerId && saveCustomerToBranch) {
        const createdCustomer = await customerService.createForStore({
          organizationId,
          storeId,
          name: customerDraft.name,
          phone: customerDraft.phone,
          email: '',
          address: customerDraft.address,
          stateCode: customerDraft.stateCode,
          gstin: customerDraft.gstin,
        });
        customerId = createdCustomer.id;
      }

      const result = await salesService.createSale({
        organizationId,
        storeId,
        customerId,
        customerName: customerDraft.name,
        customerPhone: customerDraft.phone,
        customerAddress: customerDraft.address,
        customerStateCode: customerDraft.stateCode,
        customerGstin: customerDraft.gstin,
        paymentMethod: customerDraft.payment,
        idempotencyKey: saleIdempotencyKey,
        lines: cartLines.map(({ item, balance }) => ({
          product_id: item.productId,
          quantity: item.quantity,
          ...((balance.product.tracks_imei || balance.product.tracks_serial) ? { unit_ids: item.unitIds } : {}),
        })),
      });

      const refreshedSales = await salesService.listSales(organizationId, storeId);
      setServerSales(refreshedSales);
      const createdSale = refreshedSales.find(sale => sale.id === result.sale_id);
      if (createdSale) setActiveInvoice(toPrintableInvoice(createdSale, effectiveShop));

      setCart([]);
      setSelectedCustomerId('');
      setSaveCustomerToBranch(false);
      setCustomerDraft({ name: '', phone: '', address: '', state: '', stateCode: '', gstin: '', payment: 'upi' });
      resetSaleIdempotency();
      setBillNotice(`Invoice ${result.invoice_number} saved to PostgreSQL.`);
      triggerRefresh();
    } catch (cause) {
      setBillError(cause instanceof Error ? cause.message : 'Could not complete sale.');
    } finally {
      setBillingBusy(false);
    }
  };

  const handlePostReceipt = async (receipt: StockReceipt): Promise<boolean> => {
    if (!storeId) throw new Error('Select a branch before posting a stock receipt.');
    const grouped = new Map<string, { product_id: string; quantity: number; unit_cost: number; units: { imei?: string; serial_number?: string }[] }>();
    for (const line of receipt.lines) {
      const productId = line.productId
        || serverProducts.find(product => (product.model || product.name) === line.model && product.variant === line.variant)?.id;
      if (!productId) throw new Error(`Product "${line.model}" was not found in the workspace catalog.`);
      const product = serverProducts.find(item => item.id === productId);
      const isTracked = Boolean(product?.tracks_imei || product?.tracks_serial);
      const unitEntry = isTracked
        ? { ...(line.imeis[0]?.trim() ? { imei: line.imeis[0].trim() } : {}), ...(line.serialNumbers[0]?.trim() ? { serial_number: line.serialNumbers[0].trim() } : {}) }
        : null;
      const existing = grouped.get(productId);
      if (existing) {
        existing.quantity += line.quantity;
        existing.unit_cost = Number(line.unitCost);
        if (unitEntry) existing.units.push(unitEntry);
      } else {
        grouped.set(productId, {
          product_id: productId,
          quantity: line.quantity,
          unit_cost: Number(line.unitCost),
          units: unitEntry ? [unitEntry] : [],
        });
      }
    }

    await stockIntakeService.postReceipt({
      organizationId,
      storeId,
      supplierName: receipt.supplier,
      supplierId: receipt.supplierId ?? null,
      invoiceNumber: receipt.invoiceNumber,
      invoiceDate: receipt.invoiceDate,
      intakeMethod: receipt.method,
      idempotencyKey: receipt.id,
      lines: [...grouped.values()].map(item => ({
        product_id: item.product_id,
        quantity: item.quantity,
        unit_cost: item.unit_cost,
        ...(item.units.length ? { units: item.units } : {}),
      })),
    });
    triggerRefresh();
    return true;
  };

  const handleCreateSupplier = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSupplierBusy(true);
    setSupplierErr('');
    setSupplierMsg('');
    try {
      await stockIntakeService.createSupplier({ organizationId, ...supplierForm });
      setSupplierForm({ name: '', phone: '', email: '', address: '', gstin: '' });
      setSupplierMsg('Supplier saved to PostgreSQL.');
      triggerRefresh();
    } catch (cause) {
      setSupplierErr(cause instanceof Error ? cause.message : 'Could not save supplier.');
    } finally {
      setSupplierBusy(false);
    }
  };

  const handleSaveCustomer = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!storeId) { setCustomerErr('Select a branch first.'); return; }
    setCustomerBusy(true);
    setCustomerErr('');
    setCustomerMsg('');
    try {
      if (customerForm.id) {
        await customerService.updateForStore(customerForm.id, { organizationId, storeId, ...customerForm });
        setCustomerMsg('Customer updated in branch directory.');
      } else {
        await customerService.createForStore({ organizationId, storeId, ...customerForm });
        setCustomerMsg('Customer added to branch directory.');
      }
      setCustomerForm({ id: '', name: '', phone: '', email: '', address: '', stateCode: '', gstin: '' });
      triggerRefresh();
    } catch (cause) {
      setCustomerErr(cause instanceof Error ? cause.message : 'Could not save customer.');
    } finally {
      setCustomerBusy(false);
    }
  };

  const openSaleReturn = async (sale: SaleRecord) => {
    if (!storeId) return;
    setReturnError('');
    setReturnNotice('');
    try {
      const [returnedLines, units] = await Promise.all([
        salesService.listReturnedSaleLines(organizationId, storeId, sale.id),
        salesService.listReturnableUnits(organizationId, storeId, sale.id),
      ]);
      const returnedByLine = new Map<string, number>();
      for (const row of returnedLines) returnedByLine.set(row.sale_line_id, (returnedByLine.get(row.sale_line_id) ?? 0) + Number(row.quantity));
      const quantities: Record<string, number> = {};
      const maximums: Record<string, number> = {};
      const selections: Record<string, string[]> = {};
      for (const line of sale.lines) {
        const remaining = Math.max(0, Number(line.quantity) - (returnedByLine.get(line.id) ?? 0));
        const product = serverProducts.find(item => item.id === line.product_id);
        const tracked = Boolean(product?.tracks_imei || product?.tracks_serial);
        const lineUnits = units.filter(unit => unit.sale_line_id === line.id);
        maximums[line.id] = tracked ? Math.min(remaining, lineUnits.length) : remaining;
        // Require an explicit quantity choice; never preselect a full return.
        quantities[line.id] = 0;
        selections[line.id] = [];
      }
      setReturnableUnits(units);
      setReturnQuantities(quantities);
      setReturnMaxQuantities(maximums);
      setReturnUnitSelections(selections);
      setReturnIdempotencyKey(crypto.randomUUID());
      setReturnReason('');
      setReturningSale(sale);
    } catch (cause) {
      setReturnError(cause instanceof Error ? cause.message : 'Could not load returnable quantities.');
    }
  };

  const handleReturnSale = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!returningSale || !storeId) return;
    setReturnBusy(true);
    setReturnError('');
    setReturnNotice('');
    try {
      const lines = returningSale.lines.flatMap(line => {
        const quantity = Number(returnQuantities[line.id] ?? 0);
        if (quantity <= 0) return [];
        const product = serverProducts.find(item => item.id === line.product_id);
        const tracked = Boolean(product?.tracks_imei || product?.tracks_serial);
        const unitIds = (returnUnitSelections[line.id] ?? []).slice(0, quantity);
        if (tracked && unitIds.length !== quantity) {
          throw new Error(`Select exactly ${quantity} IMEI/serial unit(s) for ${line.product_name_snapshot}.`);
        }
        return [{
          sale_line_id: line.id,
          quantity,
          ...(tracked ? { unit_ids: unitIds } : {}),
        }];
      });
      if (!lines.length) throw new Error('Choose at least one quantity to return.');
      const result = await salesService.createSaleReturn({
        organizationId,
        storeId,
        saleId: returningSale.id,
        reason: returnReason,
        idempotencyKey: returnIdempotencyKey,
        lines,
      });
      setReturnNotice(`Recorded ${result.returned_units} returned unit(s) for ${returningSale.invoice_number}. Refund liability: ${money(Number(result.refund_amount))} (${result.refund_status.replaceAll('_', ' ')}).`);
      setReturningSale(null);
      setReturnReason('');
      setReturnQuantities({});
      setReturnMaxQuantities({});
      setReturnUnitSelections({});
      setReturnableUnits([]);
      setReturnIdempotencyKey(crypto.randomUUID());
      triggerRefresh();
    } catch (cause) {
      setReturnError(cause instanceof Error ? cause.message : 'Sale return could not be processed.');
    } finally {
      setReturnBusy(false);
    }
  };

  const handleRecordRefundPayment = async (event: React.FormEvent<HTMLFormElement>, returnRecord: SaleReturnRecord) => {
    event.preventDefault();
    if (!storeId) return;
    const draft = refundDrafts[returnRecord.id];
    const amount = Number(draft?.amount);
    if (!draft || !Number.isFinite(amount) || amount <= 0) {
      setRefundError('Enter a refund payment amount greater than zero.');
      return;
    }
    setRefundBusyId(returnRecord.id);
    setRefundError('');
    setRefundNotice('');
    try {
      const result = await salesService.recordRefundPayment({
        organizationId,
        storeId,
        saleReturnId: returnRecord.id,
        idempotencyKey: draft.idempotencyKey,
        paymentMethod: draft.method,
        amount,
        externalReference: draft.reference,
      });
      setRefundNotice(`Refund payment ${result.status} for return ${returnRecord.id.slice(0, 8)}. Confirm it only after the money has actually been paid.`);
      setRefundDrafts(current => {
        const next = { ...current };
        delete next[returnRecord.id];
        return next;
      });
      triggerRefresh();
    } catch (cause) {
      setRefundError(cause instanceof Error ? cause.message : 'Refund payment could not be recorded.');
    } finally {
      setRefundBusyId('');
    }
  };

  const handleVoidRefundPayment = async (payment: SaleRefundPaymentRecord) => {
    if (!storeId) return;
    const reason = window.prompt('Why are you voiding this pending refund payment?');
    if (!reason?.trim()) return;
    setRefundBusyId(payment.id);
    setRefundError('');
    setRefundNotice('');
    try {
      await salesService.voidRefundPayment(organizationId, storeId, payment.id, reason);
      setRefundNotice('Pending refund payment voided. The return liability remains open.');
      triggerRefresh();
    } catch (cause) {
      setRefundError(cause instanceof Error ? cause.message : 'Pending refund payment could not be voided.');
    } finally {
      setRefundBusyId('');
    }
  };

  const handleConfirmRefundPayment = async (payment: SaleRefundPaymentRecord) => {
    if (!storeId) return;
    setRefundBusyId(payment.id);
    setRefundError('');
    setRefundNotice('');
    try {
      const result = await salesService.confirmRefundPayment(organizationId, storeId, payment.id);
      setRefundNotice(`Refund payment confirmed. Return status: ${result.return_refund_status.replaceAll('_', ' ')}.`);
      triggerRefresh();
    } catch (cause) {
      setRefundError(cause instanceof Error ? cause.message : 'Refund payment could not be confirmed.');
    } finally {
      setRefundBusyId('');
    }
  };

  const handleRecordExpense = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!storeId) { setExpenseErr('Select a branch first.'); return; }
    const amount = Number(expenseForm.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setExpenseErr('Enter an expense amount greater than zero.');
      return;
    }
    setExpenseBusy(true);
    setExpenseErr('');
    setExpenseMsg('');
    try {
      await salesService.recordExpense({
        organizationId,
        storeId,
        category: expenseForm.category,
        description: expenseForm.description,
        amount,
        paymentMethod: expenseForm.paymentMethod,
        expenseDate: expenseForm.expenseDate,
        reference: expenseForm.reference,
      });
      setExpenseForm({ category: '', description: '', amount: '', paymentMethod: 'cash', expenseDate: toIsoDate(new Date()), reference: '' });
      setExpenseMsg('Branch expense recorded in PostgreSQL.');
      triggerRefresh();
    } catch (cause) {
      setExpenseErr(cause instanceof Error ? cause.message : 'Could not record expense.');
    } finally {
      setExpenseBusy(false);
    }
  };

  if (!(['Dashboard', 'Inventory', 'Stock In', 'Stock Out', 'Billing', 'Invoices', 'Customers', 'Reports', 'Finance Partners'] as string[]).includes(section)) return null;

  return <>
  <div className="shop-section">
    {loadedScope === scopeKey && serverError && <p className="shop-callout card" role="alert"><CircleAlert size={18} /><span><strong>Server sync notice:</strong> {serverError}</span></p>}

    {section === 'Dashboard' && <>
      <PageTitle eyebrow={todayLabel} title="Today" description="Your shop at a glance · PostgreSQL branch sales, stock and customer activity." action={<>{canNavigateTo('mobile_shop.stock_receiving_demo') && <button className="outline" onClick={() => onNavigate('Stock In')}><ArrowDownToLine size={17} />Receive stock</button>}{canNavigateTo('mobile_shop.billing_demo') && <button className="primary" onClick={() => onNavigate('Billing')}><Plus size={17} />New bill</button>}</>} />
      <section className="shop-today-summary" aria-label="Today's shop summary"><div className="shop-metrics">{dashboardWidgets.has('mobile_shop.sales_summary') && <Metric label="Sales recorded" value={money(salesRecorded)} note={`${serverSales.length} branch invoices`} icon={ShoppingBag} />}{dashboardWidgets.has('mobile_shop.inventory_summary') && <Metric label="Units in stock" value={String(stockOnHand)} note={`${serverProducts.length} shared catalog items`} icon={Package} tone="mint" />}{dashboardWidgets.has('mobile_shop.low_stock') && <Metric label="Low stock alerts" value={String(lowStockBalances.length)} note="At or below reorder level" icon={CircleAlert} tone="amber" />}{dashboardWidgets.has('mobile_shop.recent_invoices') && <Metric label="Branch customers" value={String(serverCustomers.length)} note="Scoped to this branch" icon={UsersRound} tone="lilac" />}</div></section>
      <div className="shop-overview-grid">{dashboardWidgets.has('mobile_shop.recent_invoices') && <article className="card shop-recent-invoices"><div className="card-heading"><div><h2>Recent invoices</h2><p className="shop-muted">Latest customer bills</p></div>{canNavigateTo('mobile_shop.invoices_demo') && <button className="shop-table-action" onClick={() => onNavigate('Invoices')}>All invoices <FileText size={15} /></button>}</div><div className="shop-invoice-list" aria-label="Latest customer bills">
        {serverSales.slice(0, 3).map(sale => <div className="shop-invoice-row" key={sale.id}><span className="shop-invoice-icon"><FileText size={18} /></span><span className="shop-invoice-details"><strong>{sale.customer_name_snapshot}</strong><small className="shop-mono">{sale.invoice_number}</small></span><span className="shop-invoice-total"><strong>{money(Number(sale.total))}</strong><small>{paymentLabels[sale.payment_method] || sale.payment_method}</small></span></div>)}
      </div>{!serverSales.length && <p className="shop-empty">No invoices yet. Completed bills will appear here.</p>}</article>}{dashboardWidgets.has('mobile_shop.low_stock') && <article className="card shop-low-stock"><div className="card-heading"><div><h2>Reorder soon</h2><p className="shop-muted">Items at or below reorder threshold</p></div><CircleAlert size={18} className="shop-alert-icon" /></div>{lowStockBalances.map(item => <div className="shop-low-stock-row" key={item.product_id}><span className="shop-product-glyph"><Smartphone size={19} /></span><span><strong>{item.product.name}</strong><small>{item.product.variant || item.product.brand}</small></span><b>{item.quantity_on_hand} left</b></div>)}{!lowStockBalances.length && <p className="shop-empty">No low-stock items.</p>}{canNavigateTo('mobile_shop.inventory_demo') && <button className="outline shop-wide-action" onClick={() => onNavigate('Inventory')}>Open inventory</button>}</article>}</div>
    </>}

    {section === 'Inventory' && <>
      <PageTitle eyebrow="CATALOG & STOCK" title="Phone inventory" description="Shared workspace catalog and PostgreSQL branch stock balances." />
      <ProductCatalogPanel key={organizationId} organizationId={organizationId} canManage={canManageProducts} onProductsChanged={triggerRefresh} />
      <ServerStockBalancesPanel key={`${organizationId}:${storeId}:${reloadTick}`} organizationId={organizationId} storeId={storeId} canManage={canManageProducts} products={serverProducts} onStockChanged={triggerRefresh} />
    </>}

    {section === 'Stock In' && <>
      <PageTitle eyebrow="PURCHASES & SUPPLIERS" title="Stock received" description="Log supplier deliveries into PostgreSQL branch stock with append-only movements." />
      <div className="shop-metrics"><Metric label="Received today" value={`${serverReceipts.filter(receipt => receipt.posted_at.slice(0, 10) === toIsoDate(reportNow)).reduce((sum, receipt) => sum + receipt.lines.reduce((lineSum, line) => lineSum + line.quantity, 0), 0)} units`} note="Posted supplier receipts" icon={ArrowDownToLine} /><Metric label="Units in stock" value={String(stockOnHand)} note="Authoritative branch balance" icon={Package} tone="mint" /><Metric label="Supplier receipts" value={String(serverReceipts.length)} note="Stored in PostgreSQL" icon={ShoppingBag} tone="lilac" /></div>

      <article className="card shop-inline-panel">
        <div className="card-heading"><div><h2>Suppliers ({serverSuppliers.length})</h2><p className="shop-muted">Organization supplier directory used on stock receipts.</p></div></div>
        {supplierMsg && <p className="shop-footnote" role="status">{supplierMsg}</p>}
        {supplierErr && <p className="shop-form-error" role="alert">{supplierErr}</p>}
        {canManageProducts && <form className="shop-inline-form" onSubmit={event => void handleCreateSupplier(event)}>
          <input required value={supplierForm.name} onChange={event => setSupplierForm({ ...supplierForm, name: event.target.value })} placeholder="Supplier name" />
          <input value={supplierForm.phone} onChange={event => setSupplierForm({ ...supplierForm, phone: event.target.value })} placeholder="Phone" />
          <input value={supplierForm.gstin} maxLength={15} onChange={event => setSupplierForm({ ...supplierForm, gstin: event.target.value.toUpperCase() })} placeholder="GSTIN (optional)" />
          <button type="submit" className="outline" disabled={supplierBusy}><Plus size={15} />Add supplier</button>
        </form>}
        {serverSuppliers.length > 0 && <div className="shop-supplier-chips">{serverSuppliers.map(supplier => <span className="shop-status neutral" key={supplier.id}>{supplier.name}{supplier.gstin ? ` · ${supplier.gstin}` : ''}{canManageProducts && <button type="button" aria-label={`Archive ${supplier.name}`} onClick={() => void stockIntakeService.archiveSupplier(organizationId, supplier.id).then(triggerRefresh).catch(err => setSupplierErr(err instanceof Error ? err.message : 'Archive failed'))}>×</button>}</span>)}</div>}
      </article>

      <Suspense fallback={<div className="card shop-loading">Loading stock intake…</div>}><StockIntakePanel products={intakeProducts} receipts={mappedReceipts} suppliers={serverSuppliers} serverMode onPostReceipt={handlePostReceipt} /></Suspense>
    </>}

    {section === 'Stock Out' && <>
      <PageTitle eyebrow="STOCK MOVEMENTS" title="Stock out & audit trail" description="Append-only PostgreSQL stock movements for sales, receipts, adjustments, and returns." />
      <div className="shop-metrics"><Metric label="Units sold" value={String(serverMovements.filter(item => item.movement_type === 'sale').reduce((sum, item) => sum + Math.abs(item.quantity_delta), 0))} note="From PostgreSQL movements" icon={ShoppingBag} /><Metric label="Adjustments" value={String(serverMovements.filter(item => item.movement_type === 'adjustment').length)} note="Audited stock corrections" icon={ArrowUpFromLine} tone="mint" /><Metric label="Returns" value={String(serverMovements.filter(item => item.movement_type === 'return').reduce((sum, item) => sum + item.quantity_delta, 0))} note="Returned units" icon={RotateCcw} tone="amber" /></div>
      <Table headers={['TYPE', 'PRODUCT', 'REASON / SOURCE', 'DELTA', 'DATE']}>
        {serverMovements.map(row => <tr key={row.id}><td><span className={`shop-status ${row.quantity_delta > 0 ? 'success' : 'neutral'}`}>{row.movement_type}</span></td><td><strong>{row.product_name}</strong><small>{row.product_variant}</small></td><td>{row.reason || row.source_type}</td><td className="shop-mono">{row.quantity_delta > 0 ? `+${row.quantity_delta}` : row.quantity_delta}</td><td>{dateLabel(row.created_at)}</td></tr>)}
      </Table>{!serverMovements.length && <p className="shop-empty">No stock movements recorded for this branch yet.</p>}
    </>}

    {section === 'Billing' && <>
      <PageTitle eyebrow="POINT OF SALE" title="Create a bill" description="Build a transactional PostgreSQL invoice with branch stock locking and GST calculation." />
      {gstPricingMissing && <p className="shop-callout card" role="alert"><CircleAlert size={18} /><span><strong>GST pricing basis required:</strong> Your GSTIN is configured, but inclusive vs. exclusive pricing is not set. Ask an owner or admin to set it in Settings → Shop details before completing a GST bill.</span></p>}
      <div className="shop-billing-layout"><article className="card shop-bill-builder">
        <div className="card-heading"><div><h2>Choose in-stock products</h2><p className="shop-muted">Prices and stock come from branch inventory in PostgreSQL.</p></div><span className="shop-muted">{availableBalances.length} in stock</span></div>
        <label className="shop-search shop-billing-search"><Search size={17}/><input value={searchText} onChange={event => onSearchChange(event.target.value)} placeholder="Search product name, brand or SKU" aria-label="Search products to bill"/></label>
        <div className="shop-category-filters" aria-label="Filter products by brand">{['All', ...new Set(availableBalances.map(item => item.product.brand || 'General'))].map(item => <button key={item} className={category === item ? 'selected' : ''} onClick={() => setCategory(item)}>{item}</button>)}</div>
        <div className="shop-product-picker">{filteredBillable.length ? filteredBillable.map(balance => <button key={balance.product_id} disabled={Number(balance.quantity_on_hand) < 1} onClick={() => addProductToCart(balance)}><span className="shop-product-glyph"><Smartphone size={20} /></span><span><strong>{balance.product.name}</strong><small>{[balance.product.brand, balance.product.variant].filter(Boolean).join(' · ')} · {balance.quantity_on_hand} left</small></span><b>{money(Number(balance.selling_price))}</b><Plus size={17} /></button>) : <p className="shop-empty">No stocked products match this search and category.</p>}</div>
      </article><article className="card shop-cart">
        <div className="card-heading"><h2>Current bill</h2><span className="shop-status neutral">{priceTaxMode ? `GST ${priceTaxMode}` : 'Draft'}</span></div>
        <div className="shop-customer-fields">
          {serverCustomers.length > 0 && <label className="shop-field">Saved branch customer<select value={selectedCustomerId} onChange={event => {
            const match = serverCustomers.find(item => item.id === event.target.value);
            setSelectedCustomerId(event.target.value);
            if (match) {
              setCustomerDraft(current => ({
                ...current,
                name: match.name,
                phone: match.phone,
                address: match.address,
                stateCode: match.state_code,
                state: indianStates.find(([, code]) => code === match.state_code)?.[0] || '',
                gstin: match.gstin,
              }));
              setSaveCustomerToBranch(false);
            }
          }}><option value="">Walk-in / enter details</option>{serverCustomers.map(customer => <option key={customer.id} value={customer.id}>{customer.name} ({customer.phone || 'no phone'})</option>)}</select></label>}
          <label className="shop-field">Customer name<input value={customerDraft.name} onChange={event => { setSelectedCustomerId(''); setCustomerDraft(value => ({ ...value, name: event.target.value })); }} placeholder="Customer name" required /></label>
          <label className="shop-field">Mobile number<input type="tel" value={customerDraft.phone} onChange={event => setCustomerDraft(value => ({ ...value, phone: event.target.value }))} placeholder="+91 mobile number" required /></label>
          <label className="shop-field">Customer GSTIN (optional)<input value={customerDraft.gstin} onChange={event => setCustomerDraft(value => ({ ...value, gstin: event.target.value.toUpperCase() }))} placeholder="GSTIN / UIN" maxLength={15} /></label>
          {(taxSummary.taxableSubtotal >= 50000 || customerDraft.address || customerDraft.gstin) && <><label className="shop-field">Customer address<input value={customerDraft.address} onChange={event => setCustomerDraft(value => ({ ...value, address: event.target.value }))} placeholder="Billing / delivery address" /></label><label className="shop-field">Place of supply<select value={customerDraft.stateCode} onChange={event => { const option = event.target.selectedOptions[0]; setCustomerDraft(value => ({ ...value, stateCode: event.target.value, state: option?.textContent || '' })); }}><option value="">Choose state</option>{indianStates.map(([name, code]) => <option key={code} value={code}>{name}</option>)}</select></label></>}
          {!selectedCustomerId && <label className="shop-checkbox-field"><input type="checkbox" checked={saveCustomerToBranch} onChange={event => setSaveCustomerToBranch(event.target.checked)} /> Save customer to this branch directory</label>}
          <label className="shop-field">Payment method<select value={customerDraft.payment} onChange={event => setCustomerDraft(value => ({ ...value, payment: event.target.value as SalePaymentMethod }))}><option value="upi">UPI</option><option value="cash">Cash</option><option value="card">Card</option><option value="finance">Finance</option><option value="bank_transfer">Bank transfer</option></select></label>
        </div>
        <div className="shop-cart-lines">{cartLines.length ? cartLines.map(({ item, balance }) => {
          const isTracked = Boolean(balance.product.tracks_imei || balance.product.tracks_serial);
          const availableUnits = isTracked ? serverUnits.filter(unit => unit.product_id === balance.product_id) : [];
          return <div key={item.productId} className="shop-cart-line-wrap">
            <div className="shop-cart-line">
              <span><strong>{balance.product.name}</strong><small>{balance.product.variant}</small></span>
              <div className="shop-quantity-control">
                <button type="button" aria-label={`Decrease ${balance.product.name} quantity`} disabled={item.quantity <= 1} onClick={() => { resetSaleIdempotency(); setCart(items => items.map(entry => entry.productId === item.productId ? { ...entry, quantity: entry.quantity - 1, unitIds: entry.unitIds.slice(0, entry.quantity - 1) } : entry)); }}><Minus size={13}/></button>
                <b>{item.quantity}</b>
                <button type="button" aria-label={`Increase ${balance.product.name} quantity`} disabled={item.quantity >= Number(balance.quantity_on_hand)} onClick={() => addProductToCart(balance)}><Plus size={13}/></button>
              </div>
              <b>{money(Number(balance.selling_price) * item.quantity)}</b>
              <button type="button" className="shop-remove-line" aria-label={`Remove ${balance.product.name}`} onClick={() => { resetSaleIdempotency(); setCart(items => items.filter(entry => entry.productId !== item.productId)); }}><Trash2 size={15}/></button>
            </div>
            {isTracked && <div className="shop-unit-picker"><small>Select {item.quantity} in-stock IMEI/serial ({item.unitIds.length}/{item.quantity} chosen):</small><div className="shop-unit-options">{availableUnits.map(unit => <label key={unit.id}><input type="checkbox" checked={item.unitIds.includes(unit.id)} disabled={!item.unitIds.includes(unit.id) && item.unitIds.length >= item.quantity} onChange={() => toggleCartUnit(item.productId, unit.id, item.quantity)} /><span>{unit.imei || unit.serial_number}</span></label>)}{!availableUnits.length && <span>No tracked units in stock</span>}</div></div>}
          </div>;
        }) : <p className="shop-empty">Choose a stocked product to add it to this bill.</p>}</div>
        <div className="shop-total-line"><span>Taxable value</span><b>{money(taxSummary.taxableSubtotal)}</b></div>
        {taxEnabled ? (taxSummary.breakdown.length ? taxSummary.breakdown.map(row => row.igst > 0
          ? <div className="shop-total-line" key={`igst-${row.rate}`}><span>IGST ({row.rate}%)</span><b>{money(row.igst)}</b></div>
          : <Fragment key={`gst-${row.rate}`}><div className="shop-total-line"><span>CGST ({row.rate / 2}%)</span><b>{money(row.cgst)}</b></div><div className="shop-total-line"><span>SGST ({row.rate / 2}%)</span><b>{money(row.sgst)}</b></div></Fragment>
        ) : <p className="shop-footnote">No GST is due on these items.</p>) : <p className="shop-footnote">GST is not added until your shop GSTIN is configured.</p>}
        <div className="shop-total-line shop-grand-total"><span>Total payable</span><b>{money(taxSummary.total)}</b></div>
        {billNotice && <p className="shop-footnote" role="status">{billNotice}</p>}
        {billError && <p className="shop-form-error" role="alert">{billError}</p>}
        <button className="primary shop-complete" disabled={!cartLines.length || billingBusy || gstPricingMissing} onClick={() => void completeSale()}><Printer size={17}/>{billingBusy ? 'Posting sale…' : 'Complete sale & print invoice'}</button>
        <small className="shop-demo-note">Authoritative totals, GST snapshots, and stock deductions are committed in PostgreSQL.</small>
      </article></div>
    </>}

    {section === 'Invoices' && <>
      <PageTitle eyebrow="SALES RECORDS" title="Invoices" description="Posted PostgreSQL customer invoices for this branch." action={<button className="primary" onClick={() => onNavigate('Billing')}><Plus size={17} />New invoice</button>} />
      <div className="shop-metrics"><Metric label="Saved invoices" value={String(serverSales.length)} note="Stored in PostgreSQL" icon={FileText} /><Metric label="Sales recorded" value={money(salesRecorded)} note="Server invoice totals" icon={Check} tone="mint" /></div>
      {returnNotice && <p className="shop-footnote" role="status">{returnNotice}</p>}
      {returnError && <p className="shop-form-error" role="alert">{returnError}</p>}
      {returningSale && <form className="card shop-inline-panel shop-inline-form" onSubmit={event => void handleReturnSale(event)}>
        <strong>Return items from {returningSale.invoice_number}</strong>
        <p className="shop-footnote">Select partial quantities. Tracked devices must be matched to the exact IMEI/serial sold on this invoice. A return creates a pending refund liability; it does not mark money as paid.</p>
        {returningSale.lines.map(line => {
          const product = serverProducts.find(item => item.id === line.product_id);
          const tracked = Boolean(product?.tracks_imei || product?.tracks_serial);
          const lineUnits = returnableUnits.filter(unit => unit.sale_line_id === line.id);
          const selectedUnits = returnUnitSelections[line.id] ?? [];
          const maxQuantity = returnMaxQuantities[line.id] ?? 0;
          return <div key={line.id} className="shop-inline-panel">
            <label><strong>{line.product_name_snapshot}</strong> · sold {line.quantity} · returnable {maxQuantity}</label>
            <input aria-label={`Return quantity for ${line.product_name_snapshot}`} type="number" min="0" max={maxQuantity} step="1" value={returnQuantities[line.id] ?? 0}
              onChange={event => {
                const next = Math.max(0, Math.min(maxQuantity, Math.floor(Number(event.target.value) || 0)));
                setReturnIdempotencyKey(crypto.randomUUID());
                setReturnQuantities(current => ({ ...current, [line.id]: next }));
                setReturnUnitSelections(current => ({ ...current, [line.id]: (current[line.id] ?? []).slice(0, next) }));
              }} />
            {tracked && <div className="shop-unit-options">
              {lineUnits.map(unit => {
                const unitLabel = unit.imei || unit.serial_number || unit.id;
                const checked = selectedUnits.includes(unit.id);
                return <label key={unit.id}>
                  <input type="checkbox" checked={checked} disabled={!checked && selectedUnits.length >= Number(returnQuantities[line.id] ?? 0)}
                    onChange={() => {
                      setReturnIdempotencyKey(crypto.randomUUID());
                      setReturnUnitSelections(current => ({
                      ...current,
                      [line.id]: checked
                        ? (current[line.id] ?? []).filter(id => id !== unit.id)
                        : [...(current[line.id] ?? []), unit.id],
                    }));
                    }} />
                  <span>{unitLabel}</span>
                </label>;
              })}
              {!lineUnits.length && <small>No sale-linked IMEI/serial units remain returnable. Legacy sales may require manual review.</small>}
              <small>{selectedUnits.length} of {Number(returnQuantities[line.id] ?? 0)} unit(s) selected</small>
            </div>}
          </div>;
        })}
        <input required value={returnReason} onChange={event => { setReturnIdempotencyKey(crypto.randomUUID()); setReturnReason(event.target.value); }} placeholder="Return reason (e.g. Defective / customer return)" />
        <button type="submit" className="primary" disabled={returnBusy || !Object.values(returnQuantities).some(quantity => quantity > 0)}>{returnBusy ? 'Processing…' : 'Confirm return'}</button>
        <button type="button" className="outline" onClick={() => setReturningSale(null)}>Cancel</button>
      </form>}
      {serverReturns.length > 0 && <section className="card shop-inline-panel">
        <div className="card-heading"><h2>Returns & refund liabilities</h2></div>
        <p className="shop-footnote">Returns restore stock and create a refund liability. A refund becomes paid only after an authorized owner/admin confirms the actual payment.</p>
        {refundNotice && <p className="shop-footnote" role="status">{refundNotice}</p>}
        {refundError && <p className="shop-form-error" role="alert">{refundError}</p>}
        {serverReturns.map(returnRecord => {
          const sale = serverSales.find(item => item.id === returnRecord.sale_id);
          const payments = serverRefundPayments.filter(item => item.sale_return_id === returnRecord.id);
          const allocated = payments.filter(item => item.status === 'pending' || item.status === 'confirmed')
            .reduce((sum, item) => sum + Number(item.amount), 0);
          const confirmed = payments.filter(item => item.status === 'confirmed')
            .reduce((sum, item) => sum + Number(item.amount), 0);
          const available = Math.max(0, Number(returnRecord.refund_amount) - allocated);
          const draft = refundDrafts[returnRecord.id];
          return <div key={returnRecord.id} className="shop-inline-panel">
            <div className="shop-total-line">
              <strong>{sale?.invoice_number ?? returnRecord.sale_id.slice(0, 8)} · {returnRecord.returned_units} unit(s)</strong>
              <span className="shop-status neutral">{returnRecord.refund_status.replaceAll('_', ' ')}</span>
            </div>
            <p className="shop-footnote">{returnRecord.reason} · Liability {money(Number(returnRecord.refund_amount))} · Confirmed {money(confirmed)} · Pending {money(Math.max(0, allocated - confirmed))}</p>
            {payments.map(payment => <div key={payment.id} className="shop-total-line">
              <span>{payment.payment_method.toUpperCase()} · {money(Number(payment.amount))} · {payment.status}{payment.external_reference ? ` · ${payment.external_reference}` : ''}</span>
              {canManageProducts && payment.status === 'pending' && <div className="shop-table-actions">
                <button type="button" className="shop-table-action" disabled={refundBusyId === payment.id} onClick={() => void handleConfirmRefundPayment(payment)}>{refundBusyId === payment.id ? 'Working…' : 'Confirm paid'}</button>
                <button type="button" className="shop-table-action" disabled={refundBusyId === payment.id} onClick={() => void handleVoidRefundPayment(payment)}>Void pending</button>
              </div>}
            </div>)}
            {canManageProducts && available > 0 && !draft && <button type="button" className="outline" onClick={() => setRefundDrafts(current => ({
              ...current,
              [returnRecord.id]: {
                amount: available.toFixed(2), method: 'upi', reference: '', idempotencyKey: crypto.randomUUID(),
              },
            }))}>Record refund payment</button>}
            {canManageProducts && draft && <form className="shop-inline-form" onSubmit={event => void handleRecordRefundPayment(event, returnRecord)}>
              <input aria-label="Refund amount" type="number" min="0.01" max={available} step="0.01" required value={draft.amount}
                onChange={event => setRefundDrafts(current => ({
                  ...current,
                  [returnRecord.id]: { ...draft, amount: event.target.value, idempotencyKey: crypto.randomUUID() },
                }))} />
              <select aria-label="Refund payment method" value={draft.method} onChange={event => setRefundDrafts(current => ({
                ...current,
                [returnRecord.id]: { ...draft, method: event.target.value as SalePaymentMethod, idempotencyKey: crypto.randomUUID() },
              }))}>
                <option value="upi">UPI</option><option value="cash">Cash</option><option value="card">Card</option>
                <option value="bank_transfer">Bank transfer</option><option value="other">Other</option>
              </select>
              <input aria-label="Refund reference" value={draft.reference} placeholder="Payment reference (optional)"
                onChange={event => setRefundDrafts(current => ({
                  ...current,
                  [returnRecord.id]: { ...draft, reference: event.target.value, idempotencyKey: crypto.randomUUID() },
                }))} />
              <button type="submit" className="primary" disabled={refundBusyId === returnRecord.id}>{refundBusyId === returnRecord.id ? 'Recording…' : 'Record pending payment'}</button>
              <button type="button" className="outline" onClick={() => setRefundDrafts(current => {
                const next = { ...current }; delete next[returnRecord.id]; return next;
              })}>Cancel</button>
            </form>}
          </div>;
        })}
      </section>}
      <Table headers={['INVOICE', 'CUSTOMER', 'DATE', 'AMOUNT', 'PAYMENT', 'ACTION']}>
        {serverSales.map(sale => <tr key={sale.id}><td><strong className="shop-mono">{sale.invoice_number}</strong></td><td>{sale.customer_name_snapshot}</td><td>{dateLabel(sale.created_at)}</td><td><strong>{money(Number(sale.total))}</strong></td><td><span className="shop-status neutral">{paymentLabels[sale.payment_method] || sale.payment_method} · {sale.payment_status.replaceAll('_', ' ')}</span></td><td><div className="shop-table-actions"><button className="shop-table-action" onClick={() => setActiveInvoice(toPrintableInvoice(sale, effectiveShop))}><Printer size={15}/>Print</button>{canManageProducts && <button className="shop-table-action" onClick={() => void openSaleReturn(sale)}><RotateCcw size={14}/>Return</button>}</div></td></tr>)}
      </Table>{!serverSales.length && <p className="shop-empty">No invoices posted for this branch yet.</p>}
    </>}

    {section === 'Customers' && <>
      <PageTitle eyebrow="BRANCH CUSTOMER BOOK" title="Customers" description="Branch-scoped PostgreSQL customer directory with purchase totals." />
      <div className="shop-metrics"><Metric label="Branch customers" value={String(serverCustomers.length)} note="Scoped to this store via RLS" icon={UsersRound} /><Metric label="Sales linked" value={String(serverSales.length)} note="Posted branch invoices" icon={Smartphone} tone="amber" /><Metric label="Repeat buyers" value={String([...customerStats.values()].filter(stat => stat.bills > 1).length)} note="More than one invoice" icon={ShoppingBag} tone="mint" /></div>
      <form className="card shop-inline-panel" onSubmit={event => void handleSaveCustomer(event)}>
        <div className="card-heading"><h2>{customerForm.id ? 'Edit customer' : 'Add branch customer'}</h2></div>
        {customerMsg && <p className="shop-footnote" role="status">{customerMsg}</p>}
        {customerErr && <p className="shop-form-error" role="alert">{customerErr}</p>}
        <div className="shop-inline-form">
          <input required value={customerForm.name} onChange={event => setCustomerForm({ ...customerForm, name: event.target.value })} placeholder="Customer name" />
          <input value={customerForm.phone} onChange={event => setCustomerForm({ ...customerForm, phone: event.target.value })} placeholder="Phone" />
          <input value={customerForm.email} type="email" onChange={event => setCustomerForm({ ...customerForm, email: event.target.value })} placeholder="Email (optional)" />
          <select value={customerForm.stateCode} onChange={event => setCustomerForm({ ...customerForm, stateCode: event.target.value })}><option value="">State (optional)</option>{indianStates.map(([name, code]) => <option key={code} value={code}>{name}</option>)}</select>
          <input value={customerForm.gstin} maxLength={15} onChange={event => setCustomerForm({ ...customerForm, gstin: event.target.value.toUpperCase() })} placeholder="GSTIN (optional)" />
          <button type="submit" className="primary" disabled={customerBusy}>{customerBusy ? 'Saving…' : customerForm.id ? 'Save customer' : 'Add customer'}</button>
          {customerForm.id && <button type="button" className="outline" onClick={() => setCustomerForm({ id: '', name: '', phone: '', email: '', address: '', stateCode: '', gstin: '' })}>Cancel</button>}
        </div>
      </form>
      <div className="shop-toolbar"><label className="shop-search"><Search size={17} /><input value={searchText} onChange={event => onSearchChange(event.target.value)} placeholder="Search customer name, phone or email" /></label><span>{filteredCustomers.length} customers shown</span></div>
      <Table headers={['CUSTOMER', 'PHONE', 'STATE / GSTIN', 'BILLS', 'LIFETIME SPEND', 'ACTION']}>
        {filteredCustomers.map(customer => {
          const stats = customerStats.get(customer.id);
          return <tr key={customer.id}><td><strong>{customer.name}</strong><small>{customer.email || customer.address || '—'}</small></td><td>{customer.phone || '—'}</td><td>{customer.state_code || '—'}<small>{customer.gstin || 'Unregistered'}</small></td><td>{stats?.bills ?? 0}</td><td><strong>{money(stats?.spent ?? 0)}</strong></td><td><button type="button" className="shop-table-action" onClick={() => setCustomerForm({ id: customer.id, name: customer.name, phone: customer.phone, email: customer.email, address: customer.address, stateCode: customer.state_code, gstin: customer.gstin })}>Edit</button></td></tr>;
        })}
      </Table>{!filteredCustomers.length && <p className="shop-empty">No customer records for this branch yet.</p>}
    </>}

    {section === 'Reports' && <>
      <PageTitle eyebrow="SHOP PERFORMANCE" title="Sales, expenses & stock reports" description="Reconciled PostgreSQL reports across sales, operating expenses, and branch inventory." action={<button className="outline" disabled={!reportRows.length} onClick={() => exportSalesReport(reportRows)}><FileText size={17} />Export CSV</button>} />
      <div className="shop-report-periods" role="group" aria-label="Report date range">{['Daily', 'Monthly', '7 days', '30 days', '90 days', 'Custom'].map(period => <button key={period} className={reportPeriod === period ? 'selected' : ''} onClick={() => setReportPeriod(period)}>{period}</button>)}</div>
      {reportPeriod === 'Custom' && <div className="shop-custom-dates"><label>From<input type="date" value={reportStart} max={reportEnd} onChange={event => setReportStart(event.target.value)} /></label><label>To<input type="date" value={reportEnd} min={reportStart} max={toIsoDate(reportNow)} onChange={event => setReportEnd(event.target.value)} /></label></div>}
      <div className="shop-metrics"><Metric label="Sales in period" value={money(reportTotal)} note={`${reportRows.length} invoices in selected range`} icon={ShoppingBag} /><Metric label="Units sold" value={String(reportUnits)} note="From PostgreSQL invoices" icon={Smartphone} tone="mint" /><Metric label="Operating expenses" value={money(reportExpenseTotal)} note={`${reportExpenses.length} expense entries`} icon={FileText} tone="lilac" /><Metric label="Average bill" value={money(reportAverage)} note={`${lowStockBalances.length} low-stock item(s)`} icon={CircleAlert} tone="amber" /></div>
      <div className="shop-report-grid"><article className="card"><div className="card-heading"><div><h2>Sales by date</h2><p className="shop-muted">Gross invoice totals in selected period</p></div><span className="shop-muted">{reportRows.length} bills</span></div>{Object.entries(reportRows.reduce<Record<string, number>>((daily, row) => { daily[row.date] = (daily[row.date] || 0) + row.amount; return daily; }, {})).sort(([a], [b]) => b.localeCompare(a)).map(([date, amount]) => <div className="shop-report-row" key={date}><span><strong>{dateLabel(date)}</strong><small>{reportRows.filter(row => row.date === date).length} invoices</small></span><div><i style={{ width: `${Math.max(4, amount / Math.max(1, ...Object.values(reportRows.reduce<Record<string, number>>((daily, row) => { daily[row.date] = (daily[row.date] || 0) + row.amount; return daily; }, {}))) * 100)}%` }} /></div><b>{money(amount)}</b></div>)}{!reportRows.length && <p className="shop-empty">No invoices in this date range yet.</p>}</article><article className="card shop-payment-mix"><h2>Payment methods</h2><p className="shop-muted">Invoice value by method</p><div className="shop-payment-total">{money(reportTotal)}</div>{reportPayments.map(({ method, amount }) => <div className="shop-payment-row" key={method}><span><i />{method}</span><strong>{reportTotal ? `${Math.round(amount / reportTotal * 100)}%` : '0%'}</strong><small>{money(amount)}</small></div>)}</article></div>

      <article className="card shop-inline-panel">
        <div className="card-heading"><div><h2>Branch expenses</h2><p className="shop-muted">Track rent, utilities, courier, and other operating outflows (separate from COGS).</p></div><span>Total: {money(reportExpenseTotal)}</span></div>
        {expenseMsg && <p className="shop-footnote" role="status">{expenseMsg}</p>}
        {expenseErr && <p className="shop-form-error" role="alert">{expenseErr}</p>}
        <form className="shop-inline-form" onSubmit={event => void handleRecordExpense(event)}>
          <input required value={expenseForm.category} onChange={event => setExpenseForm({ ...expenseForm, category: event.target.value })} placeholder="Category (e.g. Rent, Courier)" />
          <input value={expenseForm.description} onChange={event => setExpenseForm({ ...expenseForm, description: event.target.value })} placeholder="Description" />
          <input required type="number" min="0.01" step="0.01" value={expenseForm.amount} onChange={event => setExpenseForm({ ...expenseForm, amount: event.target.value })} placeholder="Amount (₹)" />
          <select value={expenseForm.paymentMethod} onChange={event => setExpenseForm({ ...expenseForm, paymentMethod: event.target.value as ExpensePaymentMethod })}><option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option><option value="bank_transfer">Bank transfer</option><option value="other">Other</option></select>
          <input required type="date" value={expenseForm.expenseDate} onChange={event => setExpenseForm({ ...expenseForm, expenseDate: event.target.value })} />
          <button type="submit" className="primary" disabled={expenseBusy}>{expenseBusy ? 'Saving…' : 'Record expense'}</button>
        </form>
        {reportExpenses.length > 0 && <Table headers={['DATE', 'CATEGORY', 'DESCRIPTION', 'METHOD', 'AMOUNT', ...(canManageProducts ? ['ACTION'] : [])]}>
          {reportExpenses.map(expense => <tr key={expense.id}><td>{dateLabel(expense.expense_date)}</td><td><strong>{expense.category}</strong></td><td>{expense.description || '—'}</td><td>{expense.payment_method}</td><td><strong>{money(Number(expense.amount))}</strong></td>{canManageProducts && <td><button type="button" className="shop-table-action" onClick={() => { const reason = window.prompt('Why is this expense being voided?'); if (reason?.trim()) void salesService.voidExpense(organizationId, storeId, expense.id, reason).then(triggerRefresh).catch(err => setExpenseErr(err instanceof Error ? err.message : 'Void failed')); }}>Void</button></td>}</tr>)}
        </Table>}
      </article>

      <article className="card shop-report-stock"><div className="card-heading"><div><h2>Stock status</h2><p className="shop-muted">Current PostgreSQL branch snapshot</p></div><button className="shop-table-action" onClick={() => onNavigate('Inventory')}>Open inventory <Package size={15}/></button></div><Table headers={['PRODUCT', 'BRAND', 'ON HAND', 'STATUS']}>{serverBalances.map(item => <tr key={item.product_id}><td><strong>{item.product.name}</strong><small>{item.product.variant}</small></td><td>{item.product.brand || '—'}</td><td>{item.quantity_on_hand}</td><td><span className={`shop-status ${Number(item.quantity_on_hand) <= Number(item.reorder_level) ? 'warning' : 'success'}`}>{Number(item.quantity_on_hand) <= Number(item.reorder_level) ? 'Reorder soon' : 'In stock'}</span></td></tr>)}</Table>{!serverBalances.length && <p className="shop-empty">No branch inventory records yet.</p>}</article>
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
    <header className="shop-invoice-header"><div>{activeInvoice.shop.logoUrl && <img className="shop-invoice-logo" src={activeInvoice.shop.logoUrl} alt="Shop logo" />}<h1>{activeInvoice.shop.legalName || activeInvoice.shop.shopName}</h1><p>{activeInvoice.shop.address}</p>{activeInvoice.shop.phone && <p>Phone: {activeInvoice.shop.phone}</p>}{activeInvoice.shop.email && <p>Email: {activeInvoice.shop.email}</p>}{activeInvoice.shop.gstin && <p><strong>GSTIN:</strong> {activeInvoice.shop.gstin}</p>}</div><div className="shop-invoice-heading"><h2>{activeInvoice.shop.gstin ? 'TAX INVOICE' : 'SALES RECEIPT'}</h2><strong>{activeInvoice.id}</strong><span>Issued: {dateLabel(activeInvoice.createdAt)}</span></div></header>
    <div className="shop-invoice-parties"><div><h3>Bill to</h3><strong>{activeInvoice.customer}</strong><span>{activeInvoice.phone}</span>{activeInvoice.address && <span>{activeInvoice.address}</span>}{activeInvoice.gstin && <span>GSTIN / UIN: {activeInvoice.gstin}</span>}</div><div><h3>Supply details</h3><span>Place of supply: {activeInvoice.state || activeInvoice.shop.state || 'Not provided'}{activeInvoice.stateCode ? ` (${activeInvoice.stateCode})` : ''}</span><span>Delivery address: {activeInvoice.address || 'Same as billing address'}</span><span>Reverse charge: No</span><span>Payment method selected: {activeInvoice.paymentMethod}</span></div></div>
    <table className="shop-invoice-table"><thead><tr><th>#</th><th>HSN</th><th>Description</th><th>Qty / UQC</th><th>Unit rate</th><th>Taxable value</th><th>GST rate</th><th>Tax amount</th></tr></thead><tbody>{activeInvoice.lines.map((line, index) => <tr key={`${line.model}-${index}`}><td>{index + 1}</td><td>{line.hsn}</td><td><strong>{line.model}</strong><small>{line.variant}</small></td><td>{line.quantity} / pcs</td><td>{money(line.unitPrice)}</td><td>{money(line.taxableValue)}</td><td>{activeInvoice.shop.gstin ? `${line.gstRate}%` : '—'}</td><td>{money(line.taxAmount)}</td></tr>)}</tbody></table>
    <div className="shop-invoice-totals"><div><span>Taxable value</span><strong>{money(activeInvoice.taxableValue)}</strong></div>{activeInvoice.taxAmount > 0 && activeInvoice.taxBreakup.map(row => row.igst > 0
      ? <div key={`igst-${row.rate}`}><span>IGST ({row.rate}%)</span><strong>{money(row.igst)}</strong></div>
      : <Fragment key={`gst-${row.rate}`}><div><span>CGST ({row.rate / 2}%)</span><strong>{money(row.cgst)}</strong></div><div><span>SGST / UTGST ({row.rate / 2}%)</span><strong>{money(row.sgst)}</strong></div></Fragment>)}<div className="shop-invoice-grand"><span>Total payable</span><strong>{money(activeInvoice.total)}</strong></div><div><span>Payment status</span><strong>Recorded</strong></div></div>
    <footer className="shop-invoice-footer"><p>Thank you for shopping with us.</p><span>{activeInvoice.shop.legalName || activeInvoice.shop.shopName}</span><div className="shop-signature-line">Authorized signature</div><small>Verify business details and payment confirmation before tax filing.</small></footer>
  </section>}
  </>;
}
