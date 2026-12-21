import type React from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { CalendarDays, ChefHat, CircleAlert, Clock3, Plus, RefreshCw, ShoppingBasket, Stethoscope, Utensils, Users } from 'lucide-react'
import { industryService, type ClinicAppointment, type ClinicPatient, type ClinicPrescription, type GroceryStockRow, type GroceryStockBatch, type GrocerySupplier, type GroceryPurchaseOrder, type GroceryPriceTier, type GrocerySupplierLedgerEntry, type GrocerySupplierBalance, type RestaurantMenuItem, type RestaurantRecipe, type RestaurantOrder, type RestaurantTable, type RestaurantReservation, type RestaurantKitchenTicket } from '../features/industry/industryService'
import { inventoryService, type InventoryValuationRow, type StockMovementSummaryRow, type LowStockReportRow } from '../features/catalog/inventoryService'
import { productService } from '../features/catalog/productService'
import type { OrgRole, SalePaymentMethod, ExpensePaymentMethod, SaleRecord, CustomerLedgerEntry } from '../types/database'
import { salesService, cashSessionService, financialReportService, type CashSessionRecord, type OpenCashSessionInput, type CloseCashSessionInput } from '../features/billing/salesService'
import { customerService } from '../features/customers/customerService'
import './industry-workspace.css'

type Props = { organizationId: string; storeId: string; role: OrgRole }
const money = (value: number) => '₹' + Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })
const dateTime = (value: string) => new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
const today = new Date().toISOString().slice(0, 10)
const canManage = (role: OrgRole) => role === 'owner' || role === 'admin'

function useLoad<T>(load: () => Promise<T>, deps: unknown[]) {
  const loadRef = useRef(load)
  loadRef.current = load
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const refresh = useCallback(async () => {
    setLoading(true); setError('')
    try { setData(await loadRef.current()) } catch (e) { setError(e instanceof Error ? e.message : 'Could not load records.') }
    finally { setLoading(false) }
  // The caller controls refresh when its stable identifiers change.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  useEffect(() => { void refresh() }, [refresh])
  return { data, loading, error, refresh }
}

function Notice({ error, message }: { error?: string; message?: string }) {
  if (!error && !message) return null
  return <p className={error ? 'industry-alert error' : 'industry-alert success'} role={error ? 'alert' : 'status'}>{error || message}</p>
}

function PageHeader({ icon: Icon, eyebrow, title, description, action }: { icon: typeof ShoppingBasket; eyebrow: string; title: string; description: string; action?: React.ReactNode }) {
  return <header className="industry-header"><div className="industry-heading-icon"><Icon size={22} /></div><div className="industry-heading-copy"><span>{eyebrow}</span><h2>{title}</h2><p>{description}</p></div>{action}</header>
}

function GroceryWorkspace({ organizationId, storeId, role }: Props) {
  const stock = useLoad<GroceryStockRow[]>(() => inventoryService.listForStore(organizationId, storeId), [organizationId, storeId])
  const batches = useLoad<GroceryStockBatch[]>(() => industryService.grocery.listBatches(organizationId, storeId), [organizationId, storeId])
  const products = useLoad(() => productService.listForOrganization(organizationId), [organizationId])
  const sales = useLoad<SaleRecord[]>(() => salesService.listSales(organizationId, storeId), [organizationId, storeId])
  const refunds = useLoad(() => salesService.listSaleRefunds(organizationId, storeId), [organizationId, storeId])
  const suppliers = useLoad<GrocerySupplier[]>(() => industryService.grocery.listSuppliers(organizationId), [organizationId])
  const supplierLedger = useLoad<GrocerySupplierLedgerEntry[]>(() => industryService.grocery.listSupplierLedger(organizationId, storeId), [organizationId, storeId])
  const supplierBalances = useLoad<GrocerySupplierBalance[]>(() => industryService.grocery.listSupplierBalances(organizationId,storeId),[organizationId,storeId])
  const purchaseOrders = useLoad<GroceryPurchaseOrder[]>(() => industryService.grocery.listPurchaseOrders(organizationId, storeId), [organizationId, storeId])
  const priceTiers = useLoad<GroceryPriceTier[]>(() => industryService.grocery.listPriceTiers(organizationId, storeId), [organizationId, storeId])
  const customers = useLoad(() => customerService.listForStore(organizationId, storeId), [organizationId, storeId])
  const customerLedger = useLoad<CustomerLedgerEntry[]>(() => customerService.listCustomerLedger(organizationId, storeId, selectedCustomer), [organizationId, storeId, selectedCustomer])
  const expenses = useLoad(() => salesService.listExpenses(organizationId, storeId), [organizationId, storeId])
  const cashSessions = useLoad<CashSessionRecord[]>(() => cashSessionService.listCashSessions(organizationId, storeId), [organizationId, storeId])
  const financialSummary = useLoad(() => financialReportService.getFinancialSummary(organizationId, storeId), [organizationId, storeId])
  const inventoryValuation = useLoad<InventoryValuationRow[]>(() => inventoryReportService.getInventoryValuation(organizationId, storeId), [organizationId, storeId])
  const lowStockReport = useLoad<LowStockReportRow[]>(() => inventoryReportService.getLowStockReport(organizationId, storeId), [organizationId, storeId])
  const [mode, setMode] = useState<'stock' | 'products' | 'receive' | 'billing' | 'returns' | 'refunds' | 'batches' | 'suppliers' | 'purchase' | 'pricing' | 'customers' | 'expenses' | 'cash' | 'reports'>('stock')
  const [billingForm, setBillingForm] = useState({ productId: '', barcode: '', quantity: '1', customer: '', phone: '', paymentMethod: 'cash' as SalePaymentMethod, customerTier: 'retail' as 'retail'|'wholesale' })
  const [deferPayment, setDeferPayment] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [productForm, setProductForm] = useState({ name: '', sku: '', barcode: '', unit: 'kg', sellingPrice: '0' })
  const [receiptForm, setReceiptForm] = useState({ productId: '', quantity: '1', unitCost: '0', supplier: '', supplierId: '', invoice: '', batchCode: '', supplierLot: '', manufacturedOn: '', expiresOn: '' })
  const [returnForm, setReturnForm] = useState({ saleId: '', productId: '', quantity: '1', reason: '' })
  const [releaseForm, setReleaseForm] = useState({ batchId: '', batchCode: '', manufacturedOn: '', expiresOn: '' })
  const [wastageForm, setWastageForm] = useState(() => ({ batchId: '', quantity: '', reason: '', idempotencyKey: crypto.randomUUID() }))
  const [paymentForm, setPaymentForm] = useState({ saleId: '', amount: '', method: 'cash' as SalePaymentMethod, reference: '' })
  const [refundForm, setRefundForm] = useState({ saleId: '', paymentId: '', amount: '', method: 'upi' as 'cash'|'upi'|'card'|'bank_transfer'|'other', reference: '', reason: '', idempotencyKey: crypto.randomUUID() })
  const [supplierForm,setSupplierForm]=useState({name:'',phone:'',email:'',address:'',gstin:''})
  const [editingSupplierId,setEditingSupplierId]=useState<string|null>(null)
  const [supplierPaymentForm,setSupplierPaymentForm]=useState({supplierId:'',amount:'',reference:'',idempotencyKey:crypto.randomUUID()})
  const [purchaseForm,setPurchaseForm]=useState({supplierId:'',orderNumber:'',expectedOn:'',notes:'',lines:[{productId:'',quantity:'1',unitCost:'0'}]})
  const [receiveOrderForm,setReceiveOrderForm]=useState({orderId:'',productId:'',quantity:'',invoiceNumber:'',batchCode:'',supplierLot:'',manufacturedOn:'',expiresOn:'',idempotencyKey:crypto.randomUUID()})
  const [priceForm,setPriceForm]=useState({productId:'',tierCode:'wholesale' as 'retail'|'wholesale',minimumQuantity:'10',unitPrice:'0'})
  const [customerForm,setCustomerForm]=useState({name:'',phone:'',email:'',address:'',stateCode:'',gstin:''})
  const [selectedCustomer,setSelectedCustomer]=useState<string|null>(null)
  const [expenseForm,setExpenseForm]=useState({category:'',description:'',amount:'',paymentMethod:'cash' as ExpensePaymentMethod,expenseDate:today,reference:''})
  const [cashSessionForm,setCashSessionForm]=useState({openingCash:'',notes:''})
  const [closeCashForm,setCloseCashForm]=useState({sessionId:'',closingCash:'',expectedCash:'',notes:''})

  const admin = canManage(role)
  const sellableQuantity = (productId: string) => (batches.data || []).filter(batch => batch.product_id === productId && batch.is_sellable && (!batch.expires_on || batch.expires_on >= today)).reduce((sum, batch) => sum + Number(batch.remaining_quantity), 0)

  const createProduct = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError(''); setMessage('')
    try {
      await industryService.grocery.createProduct({
        organizationId, name: productForm.name, sku: productForm.sku, barcode: productForm.barcode,
        brand: '', model: '', variant: '', unit: productForm.unit, hsn: '',
        isTaxable: false, gstRate: null, tracksImei: false, tracksSerial: false,
        sellingPrice: Number(productForm.sellingPrice),
      })
      setProductForm({ name: '', sku: '', barcode: '', unit: 'kg', sellingPrice: '0' })
      setMessage('Product added to your shared catalogue.')
      await products.refresh()
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not create product.') }
    finally { setBusy(false) }
  }
  const saveSupplier = async (event:React.FormEvent) => {
    event.preventDefault();setBusy(true);setError('');setMessage('')
    try{
      if(!supplierForm.name.trim()) throw new Error('Supplier name is required.')
      if(editingSupplierId) await industryService.grocery.updateSupplier({organizationId,supplierId:editingSupplierId,...supplierForm})
      else await industryService.grocery.createSupplier({organizationId,...supplierForm})
      setSupplierForm({name:'',phone:'',email:'',address:'',gstin:''})
      setEditingSupplierId(null)
      setMessage(editingSupplierId?'Supplier details updated.':'Supplier saved to this organization.')
      await suppliers.refresh()
    }catch(e){setError(e instanceof Error?e.message:'Could not save supplier.')}finally{setBusy(false)}
  }
  const recordSupplierPayment = async (event:React.FormEvent) => {
    event.preventDefault();setBusy(true);setError('');setMessage('')
    try{
      const amount=Number(supplierPaymentForm.amount)
      if(!supplierPaymentForm.supplierId||!Number.isFinite(amount)||amount<=0) throw new Error('Choose a supplier and enter a positive payment amount.')
      await industryService.grocery.recordSupplierPayment({organizationId,storeId,supplierId:supplierPaymentForm.supplierId,amount,reference:supplierPaymentForm.reference,idempotencyKey:supplierPaymentForm.idempotencyKey})
      setMessage('Supplier payment recorded in the supplier ledger.')
      setSupplierPaymentForm({supplierId:'',amount:'',reference:'',idempotencyKey:crypto.randomUUID()})
      await Promise.all([supplierLedger.refresh(),supplierBalances.refresh()])
    }catch(e){setError(e instanceof Error?e.message:'Could not record supplier payment.')}finally{setBusy(false)}
  }
  const createPurchaseOrder = async (event:React.FormEvent) => {
    event.preventDefault();setBusy(true);setError('');setMessage('')
    try{
      const lines=purchaseForm.lines.filter(line=>line.productId).map(line=>({product_id:line.productId,quantity:Number(line.quantity),unit_cost:Number(line.unitCost)}))
      if(!purchaseForm.supplierId||!purchaseForm.orderNumber.trim()||!lines.length||lines.some(line=>!Number.isFinite(line.quantity)||line.quantity<=0||!Number.isFinite(line.unit_cost)||line.unit_cost<=0)) throw new Error('Complete supplier, order number and valid product quantities and costs.')
      if(new Set(lines.map(line=>line.product_id)).size!==lines.length) throw new Error('A product can appear only once per purchase order; combine its quantity.')
      await industryService.grocery.createPurchaseOrder({organizationId,storeId,supplierId:purchaseForm.supplierId,orderNumber:purchaseForm.orderNumber,expectedOn:purchaseForm.expectedOn,notes:purchaseForm.notes,lines})
      setPurchaseForm({supplierId:'',orderNumber:'',expectedOn:'',notes:'',lines:[{productId:'',quantity:'1',unitCost:'0'}]})
      setMessage('Purchase order created as draft. Approve it before receiving stock.')
      await purchaseOrders.refresh()
    }catch(e){setError(e instanceof Error?e.message:'Could not create purchase order.')}finally{setBusy(false)}
  }
  const approvePurchaseOrder = async (orderId:string) => {
    setBusy(true);setError('');setMessage('')
    try{await industryService.grocery.approvePurchaseOrder(organizationId,storeId,orderId);setMessage('Purchase order approved. It can now be received.');await purchaseOrders.refresh()}
    catch(e){setError(e instanceof Error?e.message:'Could not approve purchase order.')}finally{setBusy(false)}
  }
  const cancelPurchaseOrder = async (orderId:string,reason:string) => {
    setBusy(true);setError('');setMessage('')
    try{await industryService.grocery.cancelPurchaseOrder(organizationId,storeId,orderId,reason);setMessage('Purchase order cancelled. Any stock already received remains in inventory.');await purchaseOrders.refresh()}
    catch(e){setError(e instanceof Error?e.message:'Could not cancel purchase order.')}finally{setBusy(false)}
  }
  const receivePurchaseOrder = async (event:React.FormEvent) => {
    event.preventDefault();setBusy(true);setError('');setMessage('')
    try{
      const order=purchaseOrders.data?.find(item=>item.id===receiveOrderForm.orderId)
      const line=order?.lines.find(item=>item.product_id===receiveOrderForm.productId)
      const quantity=Number(receiveOrderForm.quantity)
      if(!order||!line||!receiveOrderForm.invoiceNumber.trim()||quantity<=0||quantity>line.quantity_ordered-line.quantity_received) throw new Error('Select an open order line and enter a valid received quantity.')
      const result=await industryService.grocery.receivePurchaseOrder({organizationId,storeId,orderId:order.id,invoiceNumber:receiveOrderForm.invoiceNumber,invoiceDate:today,idempotencyKey:receiveOrderForm.idempotencyKey,lines:[{product_id:line.product_id,quantity,unit_cost:line.unit_cost,batch_code:receiveOrderForm.batchCode,supplier_lot:receiveOrderForm.supplierLot,manufactured_on:receiveOrderForm.manufacturedOn||undefined,expires_on:receiveOrderForm.expiresOn||undefined}]})
      setMessage('Purchase received into inventory · '+result.status+'.')
      setReceiveOrderForm({orderId:'',productId:'',quantity:'',invoiceNumber:'',batchCode:'',supplierLot:'',manufacturedOn:'',expiresOn:'',idempotencyKey:crypto.randomUUID()})
      await Promise.all([purchaseOrders.refresh(),stock.refresh(),batches.refresh(),supplierLedger.refresh()])
    }catch(e){setError(e instanceof Error?e.message:'Could not receive purchase order.')}finally{setBusy(false)}
  }
  const savePriceTier = async (event:React.FormEvent) => {
    event.preventDefault();setBusy(true);setError('');setMessage('')
    try{
      const minimumQuantity=Number(priceForm.minimumQuantity),unitPrice=Number(priceForm.unitPrice)
      if(!priceForm.productId||minimumQuantity<=0||unitPrice<0) throw new Error('Choose a product and enter valid quantity and price.')
      await industryService.grocery.savePriceTier({organizationId,storeId,productId:priceForm.productId,tierCode:priceForm.tierCode,minimumQuantity,unitPrice})
      setMessage('Price tier saved. The sales engine will apply it when this tier is selected at billing.')
      await priceTiers.refresh()
    }catch(e){setError(e instanceof Error?e.message:'Could not save price tier.')}finally{setBusy(false)}
  }

  const createCustomer = async (event:React.FormEvent) => {
    event.preventDefault();setBusy(true);setError('');setMessage('')
    try{
      if(!customerForm.name.trim()) throw new Error('Customer name is required.')
      await customerService.createForStore({organizationId,storeId,name:customerForm.name,phone:customerForm.phone,email:customerForm.email,address:customerForm.address,stateCode:customerForm.stateCode,gstin:customerForm.gstin})
      setCustomerForm({name:'',phone:'',email:'',address:'',stateCode:'',gstin:''})
      setMessage('Customer saved.')
      await customers.refresh()
    }catch(e){setError(e instanceof Error?e.message:'Could not save customer.')}finally{setBusy(false)}
  }

  const recordCustomerLedger = async (event:React.FormEvent) => {
    event.preventDefault();setBusy(true);setError('');setMessage('')
    try{
      if(!selectedCustomer) throw new Error('Choose a customer first.')
      const amount=Number((event.target as any).elements.namedItem('amount')?.value || 0)
      const entryType=(event.target as any).elements.namedItem('entryType')?.value || 'sale'
      if(!Number.isFinite(amount)||amount<=0) throw new Error('Enter a positive amount.')
      await customerService.recordCustomerLedgerEntry({organizationId,storeId,customerId:selectedCustomer,entryType:entryType as any,sourceType:'manual',sourceId:crypto.randomUUID(),amount,reference:'Manual entry',idempotencyKey:crypto.randomUUID()})
      setMessage('Customer ledger entry recorded.')
      await customerLedger.refresh()
    }catch(e){setError(e instanceof Error?e.message:'Could not record ledger entry.')}finally{setBusy(false)}
  }

  const recordExpense = async (event:React.FormEvent) => {
    event.preventDefault();setBusy(true);setError('');setMessage('')
    try{
      const amount=Number(expenseForm.amount)
      if(!expenseForm.category.trim()||!expenseForm.description.trim()||!Number.isFinite(amount)||amount<=0) throw new Error('Complete category, description and a positive amount.')
      await salesService.recordExpense({organizationId,storeId,category:expenseForm.category,description:expenseForm.description,amount,paymentMethod:expenseForm.paymentMethod,expenseDate:expenseForm.expenseDate,reference:expenseForm.reference})
      setExpenseForm({category:'',description:'',amount:'',paymentMethod:'cash',expenseDate:today,reference:''})
      setMessage('Expense posted.')
      await expenses.refresh()
    }catch(e){setError(e instanceof Error?e.message:'Could not record expense.')}finally{setBusy(false)}
  }

  const voidExpense = async (expenseId:string,reason:string) => {
    setBusy(true);setError('');setMessage('')
    try{
      if(!reason.trim()||reason.trim().length<3) throw new Error('Enter a void reason of at least 3 characters.')
      await salesService.voidExpense({organizationId,storeId,expenseId,reason:reason.trim()})
      setMessage('Expense voided.')
      await expenses.refresh()
    }catch(e){setError(e instanceof Error?e.message:'Could not void expense.')}finally{setBusy(false)}
  }

  const openCashSessionHandler = async (event:React.FormEvent) => {
    event.preventDefault();setBusy(true);setError('');setMessage('')
    try{
      const openingCash=Number(cashSessionForm.openingCash)
      if(!Number.isFinite(openingCash)||openingCash<0) throw new Error('Enter a valid opening cash amount.')
      await cashSessionService.openCashSession({organizationId,storeId,openingCash,notes:cashSessionForm.notes})
      setCashSessionForm({openingCash:'',notes:''})
      setMessage('Cash session opened.')
      await cashSessions.refresh()
    }catch(e){setError(e instanceof Error?e.message:'Could not open cash session.')}finally{setBusy(false)}
  }

  const closeCashSessionHandler = async (event:React.FormEvent) => {
    event.preventDefault();setBusy(true);setError('');setMessage('')
    try{
      const closingCash=Number(closeCashForm.closingCash),expectedCash=Number(closeCashForm.expectedCash)
      if(!closeCashForm.sessionId||!Number.isFinite(closingCash)||closingCash<0||!Number.isFinite(expectedCash)||expectedCash<0) throw new Error('Choose a session and enter valid amounts.')
      await cashSessionService.closeCashSession({organizationId,storeId,sessionId:closeCashForm.sessionId,closingCash,expectedCash,notes:closeCashForm.notes})
      setCloseCashForm({sessionId:'',closingCash:'',expectedCash:'',notes:''})
      setMessage('Cash session closed.')
      await cashSessions.refresh()
    }catch(e){setError(e instanceof Error?e.message:'Could not close cash session.')}finally{setBusy(false)}
  }

  const matchGroceryBarcode = (rawValue: string) => {
    const barcode = rawValue.trim()
    if (!barcode) return
    const product = (products.data || []).find(item => item.barcode?.trim() === barcode)
    const available = product ? sellableQuantity(product.id) : 0
    if (!product || available <= 0) {
      setError(product ? 'This barcode product has no unexpired, released stock in this branch.' : 'No product matches barcode ' + barcode + '.')
      return
    }
    setError('')
    setBillingForm(current => ({ ...current, productId: product.id, barcode: '' }))
  }

  const receive = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError(''); setMessage('')
    try {
      const product = products.data?.find(item => item.id === receiptForm.productId)
      if (!product) throw new Error('Choose a product first.')
      await industryService.grocery.receiveStock({
        organizationId, storeId, supplierName: suppliers.data?.find(item=>item.id===receiptForm.supplierId)?.name || receiptForm.supplier || 'Walk-in supplier',
        supplierId: receiptForm.supplierId || null,
        invoiceNumber: receiptForm.invoice || 'MANUAL-' + Date.now(), invoiceDate: today,
        intakeMethod: 'manual', idempotencyKey: crypto.randomUUID(),
        lines: [{ product_id: product.id, quantity: Number(receiptForm.quantity), unit_cost: Number(receiptForm.unitCost) }],
        batchDetails: [{ product_id: product.id, batch_code: receiptForm.batchCode, supplier_lot: receiptForm.supplierLot, manufactured_on: receiptForm.manufacturedOn || undefined, expires_on: receiptForm.expiresOn || undefined }],
      })
      setMessage('Stock receipt posted and inventory updated.')
      await Promise.all([stock.refresh(), batches.refresh(), supplierLedger.refresh(), supplierBalances.refresh()])
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not post stock receipt.') }
    finally { setBusy(false) }
  }

  const releaseQuarantinedBatch = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError(''); setMessage('')
    try {
      if (!admin || !releaseForm.batchId) throw new Error('Select a quarantined batch to release.')
      await industryService.grocery.releaseBatch({
        organizationId, storeId, batchId: releaseForm.batchId,
        batchCode: releaseForm.batchCode, manufacturedOn: releaseForm.manufacturedOn,
        expiresOn: releaseForm.expiresOn,
      })
      setMessage('Batch released after manager inspection. It is now eligible for FEFO sales if it is not expired.')
      setReleaseForm({ batchId: '', batchCode: '', manufacturedOn: '', expiresOn: '' })
      await batches.refresh()
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not release batch.') }
    finally { setBusy(false) }
  }

  const writeOffWastage = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError(''); setMessage('')
    try {
      if (!admin) throw new Error('Only an owner or admin can record wastage.')
      const quantity = Number(wastageForm.quantity)
      if (!wastageForm.batchId || !Number.isFinite(quantity) || quantity <= 0) throw new Error('Choose a batch and enter a positive wastage quantity.')
      if (wastageForm.reason.trim().length < 3) throw new Error('Enter a wastage reason.')
      await industryService.grocery.writeOffBatch({
        organizationId, storeId, batchId: wastageForm.batchId,
        quantity, reason: wastageForm.reason.trim(), idempotencyKey: wastageForm.idempotencyKey,
      })
      setMessage('Wastage recorded. Batch quantities and inventory ledger updated.')
      setWastageForm({ batchId: '', quantity: '', reason: '', idempotencyKey: crypto.randomUUID() })
      await Promise.all([stock.refresh(), batches.refresh()])
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not record wastage.') }
    finally { setBusy(false) }
  }

  const sell = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError(''); setMessage('')
    try {
      const selected = (stock.data || []).find(row => row.product_id === billingForm.productId)
      if (!selected) throw new Error('Choose an in-stock product.')
      const quantity = Number(billingForm.quantity)
      if (!Number.isFinite(quantity) || quantity <= 0) throw new Error('Enter a valid sale quantity.')
      const availableForSale = sellableQuantity(selected.product_id)
      if (quantity > availableForSale) throw new Error('Only ' + availableForSale.toLocaleString('en-IN',{maximumFractionDigits:3}) + ' unexpired, released units are available for sale.')
      const result = await salesService.createSaleQuantity({
        organizationId, storeId, customerName: billingForm.customer.trim() || 'Walk-in customer',
        customerPhone: billingForm.phone.trim(), customerAddress: '', customerStateCode: '',
        customerGstin: '', paymentMethod: billingForm.paymentMethod, customerTier: billingForm.customerTier,
        idempotencyKey: crypto.randomUUID(), payments: deferPayment ? [] : null,
        lines: [{ product_id: selected.product_id, quantity }],
      })
      setMessage('Invoice ' + result.invoice_number + ' created · ' + money(result.total))
      setBillingForm({ productId: '', barcode: '', quantity: '1', customer: '', phone: '', paymentMethod: 'cash', customerTier: 'retail' })
      setDeferPayment(false)
      await Promise.all([stock.refresh(), sales.refresh(), batches.refresh()])
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not complete sale.') }
    finally { setBusy(false) }
  }

  const processReturn = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError(''); setMessage('')
    try {
      if (!admin) throw new Error('Only an owner or admin can process returns.')
      const result = await salesService.createSaleReturn({
        organizationId, storeId, saleId: returnForm.saleId, reason: returnForm.reason,
        idempotencyKey: crypto.randomUUID(),
        lines: [{ product_id: returnForm.productId, quantity: Number(returnForm.quantity) }],
      })
      setMessage('Returned quantity: ' + result.returned_units + '. Stock ledger updated.')
      setReturnForm({ saleId: '', productId: '', quantity: '1', reason: '' })
      await Promise.all([stock.refresh(), sales.refresh(), batches.refresh()])
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not process return.') }
    finally { setBusy(false) }
  }


  const recordRefund = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError(''); setMessage('')
    try {
      if (!admin) throw new Error('Only an owner or admin can record refunds.')
      const amount = Number(refundForm.amount)
      if (!refundForm.saleId || !refundForm.paymentId || !Number.isFinite(amount) || amount <= 0 || refundForm.reason.trim().length < 3) {
        throw new Error('Choose an invoice and confirmed payment, enter a positive amount and provide a reason.')
      }
      const result = await salesService.recordSaleRefund({
        organizationId, storeId, saleId: refundForm.saleId, paymentId: refundForm.paymentId,
        amount, refundMethod: refundForm.method, externalReference: refundForm.reference,
        reason: refundForm.reason, idempotencyKey: refundForm.idempotencyKey,
      })
      setMessage('Refund recorded: ' + money(result.amount) + ' · remaining refundable on payment: ' + money(result.payment_remaining))
      setRefundForm({ saleId: '', paymentId: '', amount: '', method: 'upi', reference: '', reason: '', idempotencyKey: crypto.randomUUID() })
      await Promise.all([sales.refresh(), refunds.refresh()])
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not record refund.') }
    finally { setBusy(false) }
  }

  const allocatePayment = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError(''); setMessage('')
    try {
      const result = await salesService.allocateSalePayment({
        organizationId, storeId, saleId: paymentForm.saleId, amount: Number(paymentForm.amount),
        paymentMethod: paymentForm.method, externalReference: paymentForm.reference,
        idempotencyKey: crypto.randomUUID(),
      })
      setMessage('Payment recorded: ' + money(result.amount) + ' · remaining unallocated: ' + money(result.remaining_amount))
      setPaymentForm({ saleId: '', amount: '', method: 'cash', reference: '' })
      await sales.refresh()
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not allocate payment.') }
    finally { setBusy(false) }
  }

  return <section className="industry-workspace">
    <PageHeader icon={ShoppingBasket} eyebrow="GROCERY & KIRANA" title="Store operations" description="Manage products, loose quantities, purchases and branch stock." action={<button className="industry-button ghost" onClick={() => { void stock.refresh(); void products.refresh(); void sales.refresh(); void refunds.refresh(); void batches.refresh() }}><RefreshCw size={15}/> Refresh</button>} />
    <div className="industry-tabs" role="tablist" aria-label="Grocery sections">
      {(['stock','products','receive','billing','batches','suppliers','purchase','pricing',...(admin?['returns','refunds','customers','expenses','cash','reports']:[])] as const).map(key => <button key={key} role="tab" aria-selected={mode===key} className={mode===key?'active':''} onClick={() => {setMode(key);setError('');setMessage('')}}>{key==='stock'?'Stock overview':key==='products'?'Products':key==='receive'?'Receive stock':key==='billing'?'Billing':key==='batches'?'Batches & expiry':key==='suppliers'?'Suppliers':key==='purchase'?'Purchase orders':key==='pricing'?'Price tiers':key==='returns'?'Returns':key==='refunds'?'Refunds':key==='customers'?'Customers':key==='expenses'?'Expenses':key==='cash'?'Cash sessions':key==='reports'?'Reports':key}</button>)}
    </div>
    <Notice error={error || stock.error || products.error || sales.error || batches.error || suppliers.error || supplierLedger.error || supplierBalances.error || purchaseOrders.error || priceTiers.error || refunds.error} message={message}/>
    {mode==='stock' && <>
      <div className="industry-stat-grid"><article><span>Products in stock</span><strong>{stock.data?.length ?? '—'}</strong><small>Current branch</small></article><article><span>Units on hand</span><strong>{(stock.data||[]).reduce((sum,row)=>sum+Number(row.quantity_on_hand),0).toLocaleString('en-IN',{maximumFractionDigits:3})}</strong><small>Mixed units; see product rows</small></article><article><span>Inventory value</span><strong>{money((stock.data||[]).reduce((sum,row)=>sum+Number(row.inventory_value||0),0))}</strong><small>At available average cost</small></article></div>
      <div className="industry-card"><div className="industry-card-head"><div><h3>Branch inventory</h3><p>Quantities are stored with decimal precision where the unit allows it.</p></div><button className="industry-button" onClick={()=>setMode('receive')}><Plus size={15}/> Receive stock</button></div>
        {stock.loading?<p className="industry-muted">Loading inventory…</p>:<div className="industry-table-wrap"><table className="industry-table"><thead><tr><th>Product</th><th>SKU</th><th>On hand</th><th>Sellable</th><th>Average cost</th><th>Stock value</th></tr></thead><tbody>{(stock.data||[]).map(row=><tr key={row.product_id}><td><strong>{row.product.name}</strong><small>{row.product.brand} {row.product.model}</small></td><td>{row.product.sku||'—'}</td><td>{Number(row.quantity_on_hand).toLocaleString('en-IN',{maximumFractionDigits:3})} {row.product.unit||'pcs'}</td><td>{sellableQuantity(row.product_id).toLocaleString('en-IN',{maximumFractionDigits:3})} {row.product.unit||'pcs'}</td><td>{money(row.average_cost)}</td><td>{money(row.inventory_value)}</td></tr>)}{!stock.data?.length&&<tr><td colSpan={6} className="industry-empty">No stock recorded for this branch yet.</td></tr>}</tbody></table></div>}
      </div>
    </>}
    {mode==='batches' && <div className="industry-two-col">
      <div className="industry-card">
        <div className="industry-card-head"><div><h3>Batch inventory & expiry</h3><p>Sales automatically consume the earliest-expiring unexpired batch first (FEFO).</p></div><button className="industry-button ghost" onClick={()=>void batches.refresh()}><RefreshCw size={14}/> Refresh</button></div>
        <div className="industry-table-wrap"><table className="industry-table"><thead><tr><th>Product / batch</th><th>Remaining</th><th>Cost</th><th>Manufactured</th><th>Expiry</th><th>Status</th></tr></thead><tbody>{(batches.data||[]).map(batch=>{
          const product=(products.data||[]).find(item=>item.id===batch.product_id)
          const expiry=batch.expires_on ? new Date(batch.expires_on+'T00:00:00') : null
          const days=expiry ? Math.ceil((expiry.getTime()-new Date(today+'T00:00:00').getTime())/86400000) : null
          const status= batch.remaining_quantity<=0 ? 'Depleted' : !batch.is_sellable ? 'Quarantined' : days===null ? 'No expiry' : days<0 ? 'Expired' : days<=30 ? 'Expiring soon' : 'Valid'
          return <tr key={batch.id}><td><strong>{product?.name||'Product'}</strong><small>{batch.batch_code||'Unlabelled'}{batch.supplier_lot?' · Lot '+batch.supplier_lot:''}</small></td><td>{batch.remaining_quantity.toLocaleString('en-IN',{maximumFractionDigits:3})} {product?.unit||''}</td><td>{money(batch.unit_cost)}</td><td>{batch.manufactured_on||'—'}</td><td>{batch.expires_on||'—'}</td><td><span className={'industry-status '+(status==='Expired'?'cancelled':status==='Expiring soon'?'scheduled':status==='Valid'?'served':'')}>{status}</span>{admin&&!batch.is_sellable&&batch.remaining_quantity>0&&<button type="button" className="industry-button small" onClick={()=>setReleaseForm({batchId:batch.id,batchCode:batch.batch_code,manufacturedOn:batch.manufactured_on||'',expiresOn:batch.expires_on||''})}>Inspect & release</button>}</td></tr>
        })}{!batches.data?.length&&<tr><td colSpan={6} className="industry-empty">No batch records yet. New receipts will appear here.</td></tr>}</tbody></table></div>
        {admin&&releaseForm.batchId&&<form className="industry-form" onSubmit={releaseQuarantinedBatch}>
          <h3>Inspect and release batch</h3><p>Confirm the label details before making returned or manually adjusted stock available for sale. Leave expiry blank only when the item genuinely has no expiry.</p>
          <label>Batch number<input value={releaseForm.batchCode} onChange={e=>setReleaseForm({...releaseForm,batchCode:e.target.value})}/></label>
          <label>Manufacturing date<input type="date" max={releaseForm.expiresOn||undefined} value={releaseForm.manufacturedOn} onChange={e=>setReleaseForm({...releaseForm,manufacturedOn:e.target.value})}/></label>
          <label>Expiry / best-before date<input type="date" min={releaseForm.manufacturedOn||undefined} value={releaseForm.expiresOn} onChange={e=>setReleaseForm({...releaseForm,expiresOn:e.target.value})}/></label>
          <div className="industry-inline-form"><button className="industry-button primary" disabled={busy}>{busy?'Releasing…':'Confirm inspection & release'}</button><button type="button" className="industry-button ghost" onClick={()=>setReleaseForm({batchId:'',batchCode:'',manufacturedOn:'',expiresOn:''})}>Cancel</button></div>
        </form>}
      </div>
      {admin && <form className="industry-card industry-form" onSubmit={writeOffWastage}>
        <h3>Record wastage / write-off</h3><p>Write-offs reduce the selected lot and branch inventory together; other batches are not touched.</p>
        <label>Batch<select required value={wastageForm.batchId} onChange={e=>setWastageForm({...wastageForm,batchId:e.target.value})}><option value="">Choose batch</option>{(batches.data||[]).filter(batch=>batch.remaining_quantity>0).map(batch=>{const product=(products.data||[]).find(item=>item.id===batch.product_id);return <option key={batch.id} value={batch.id}>{product?.name||'Product'} · {batch.batch_code||'Unlabelled'} · {batch.remaining_quantity} {product?.unit||''}{batch.expires_on?' · Exp '+batch.expires_on:''}</option>})}</select></label>
        <label>Wasted quantity<input required type="number" min="0.001" step="0.001" value={wastageForm.quantity} onChange={e=>setWastageForm({...wastageForm,quantity:e.target.value})}/></label>
        <label>Reason<input required minLength={3} value={wastageForm.reason} onChange={e=>setWastageForm({...wastageForm,reason:e.target.value})} placeholder="Expired, damaged, spoilage…"/></label>
        <button className="industry-button primary" disabled={busy}>{busy?'Saving…':'Record wastage'}</button>
      </form>}
    </div>}
    {mode==='products' && <div className="industry-two-col"><div className="industry-card"><div className="industry-card-head"><div><h3>Product catalogue</h3><p>Products are shared across your organization's branches.</p></div></div>{products.loading?<p className="industry-muted">Loading products…</p>:<div className="industry-list">{(products.data||[]).map(product=><div className="industry-list-row" key={product.id}><div><strong>{product.name}</strong><small>{product.sku||'No SKU'} · {product.unit}</small></div><b>{money(product.default_selling_price)}</b></div>)}{!products.data?.length&&<p className="industry-empty">No products yet.</p>}</div>}</div>
      {admin&&<form className="industry-card industry-form" onSubmit={createProduct}><h3>Add a product</h3><label>Product name<input required value={productForm.name} onChange={e=>setProductForm({...productForm,name:e.target.value})}/></label><label>SKU / code<input value={productForm.sku} onChange={e=>setProductForm({...productForm,sku:e.target.value})}/></label><label>Barcode<input inputMode="numeric" value={productForm.barcode} onChange={e=>setProductForm({...productForm,barcode:e.target.value})} placeholder="Scan or enter barcode"/></label><label>Measurement unit<select value={productForm.unit} onChange={e=>setProductForm({...productForm,unit:e.target.value})}>{['piece','pack','kg','g','litre','ml','dozen'].map(unit=><option key={unit}>{unit}</option>)}</select></label><label>Selling price (₹)<input type="number" min="0" step="0.01" value={productForm.sellingPrice} onChange={e=>setProductForm({...productForm,sellingPrice:e.target.value})}/></label><button className="industry-button primary" disabled={busy}>{busy?'Saving…':'Add product'}</button></form>}</div>}
    {mode==='billing' && <div className="industry-two-col">
      <form className="industry-card industry-form" onSubmit={sell}>
        <h3><ShoppingBasket size={17}/> New grocery bill</h3>
        <p>Uses the shared invoice, tax, payment and stock ledger with decimal quantity support.</p>
        <label>Scan barcode<input value={billingForm.barcode} onChange={e=>setBillingForm({...billingForm,barcode:e.target.value})} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();matchGroceryBarcode(billingForm.barcode)}}} placeholder="Use USB / Bluetooth barcode scanner"/></label>
        <label>Product<select required value={billingForm.productId} onChange={e=>setBillingForm({...billingForm,productId:e.target.value})}><option value="">Choose in-stock product</option>{(stock.data||[]).filter(row=>sellableQuantity(row.product_id)>0).map(row=><option key={row.product_id} value={row.product_id}>{row.product.name} · {row.product.unit} · {sellableQuantity(row.product_id).toLocaleString('en-IN',{maximumFractionDigits:3})} sellable</option>)}</select></label>
        <label>Quantity<input required type="number" min="0.001" step="0.001" value={billingForm.quantity} onChange={e=>setBillingForm({...billingForm,quantity:e.target.value})}/></label>
        <label>Customer name<input value={billingForm.customer} onChange={e=>setBillingForm({...billingForm,customer:e.target.value})} placeholder="Walk-in customer"/></label>
        <label>Phone number<input type="tel" value={billingForm.phone} onChange={e=>setBillingForm({...billingForm,phone:e.target.value})}/></label>
        <label>Customer price tier<select value={billingForm.customerTier} onChange={e=>setBillingForm({...billingForm,customerTier:e.target.value as 'retail'|'wholesale'})}><option value="retail">Retail</option><option value="wholesale">Wholesale</option></select></label>
        <label>Payment method<select value={billingForm.paymentMethod} onChange={e=>setBillingForm({...billingForm,paymentMethod:e.target.value as SalePaymentMethod})}><option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option><option value="bank_transfer">Bank transfer</option></select></label>
        <label className="industry-check"><input type="checkbox" checked={deferPayment} onChange={e=>setDeferPayment(e.target.checked)}/> Save as unpaid / credit invoice (allocate payment later)</label>
        <button className="industry-button primary" disabled={busy||!(batches.data||[]).some(batch=>batch.is_sellable&&batch.remaining_quantity>0&&(!batch.expires_on||batch.expires_on>=today))}>{busy?'Creating invoice…':'Create invoice & deduct stock'}</button>
      </form>
      <div className="industry-card"><h3>Recent invoices & balances</h3><div className="industry-list">{(sales.data||[]).map(sale=>{const allocated=(sale.payments||[]).filter(p=>p.status!=='refunded').reduce((sum,p)=>sum+Number(p.amount),0);return <div className="industry-list-row" key={sale.id}><div><strong>{sale.invoice_number}</strong><small>{sale.customer_name_snapshot} · {dateTime(sale.created_at)} · {sale.payment_status.replace('_',' ')}</small></div><div><b>{money(sale.total)}</b><small>Payment entries: {money(allocated)}</small></div></div>})}{!sales.data?.length&&<p className="industry-empty">No sales recorded yet.</p>}</div>
        <form className="industry-form" onSubmit={allocatePayment}><h3>Allocate another payment</h3><label>Invoice<select required value={paymentForm.saleId} onChange={e=>setPaymentForm({...paymentForm,saleId:e.target.value})}><option value="">Choose invoice</option>{(sales.data||[]).filter(sale=>sale.payment_status!=='confirmed'&&sale.payment_status!=='refunded'&&sale.payment_status!=='partially_refunded').map(sale=><option key={sale.id} value={sale.id}>{sale.invoice_number} · {money(sale.total)}</option>)}</select></label><label>Amount (₹)<input required type="number" min="0.01" step="0.01" value={paymentForm.amount} onChange={e=>setPaymentForm({...paymentForm,amount:e.target.value})}/></label><label>Method<select value={paymentForm.method} onChange={e=>setPaymentForm({...paymentForm,method:e.target.value as SalePaymentMethod})}><option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option><option value="bank_transfer">Bank transfer</option></select></label><label>Reference<input value={paymentForm.reference} onChange={e=>setPaymentForm({...paymentForm,reference:e.target.value})}/></label><button className="industry-button primary" disabled={busy||!paymentForm.saleId}>Record payment allocation</button><p className="industry-privacy-note">Payment entries are unverified until an owner/admin confirms settlement.</p></form>
      </div>
    </div>}
    {mode==='returns' && admin && <div className="industry-two-col"><form className="industry-card industry-form" onSubmit={processReturn}><h3>Process a fractional return</h3><p>Returns restore stock through the same movement ledger. Only quantities originally sold can be returned.</p><label>Original invoice<select required value={returnForm.saleId} onChange={e=>setReturnForm({...returnForm,saleId:e.target.value,productId:''})}><option value="">Choose invoice</option>{(sales.data||[]).map(sale=><option key={sale.id} value={sale.id}>{sale.invoice_number} · {sale.customer_name_snapshot}</option>)}</select></label><label>Product<select required value={returnForm.productId} onChange={e=>setReturnForm({...returnForm,productId:e.target.value})}><option value="">Choose sold product</option>{(sales.data||[]).find(sale=>sale.id===returnForm.saleId)?.lines.map(line=><option key={line.product_id} value={line.product_id}>{line.product_name_snapshot} · sold {line.quantity}</option>)}</select></label><label>Return quantity<input required type="number" min="0.001" step="0.001" value={returnForm.quantity} onChange={e=>setReturnForm({...returnForm,quantity:e.target.value})}/></label><label>Reason<input required minLength={3} value={returnForm.reason} onChange={e=>setReturnForm({...returnForm,reason:e.target.value})}/></label><button className="industry-button primary" disabled={busy||!returnForm.saleId||!returnForm.productId}>{busy?'Processing…':'Process return & restore stock'}</button></form><div className="industry-card"><h3>Return controls</h3><p className="industry-privacy-note">Return quantity, product precision, tracked-unit rules and remaining sold quantity are validated by PostgreSQL. A repeated request cannot restore stock twice.</p></div></div>}

    {mode==='refunds' && admin && <div className="industry-two-col">
      <form className="industry-card industry-form" onSubmit={recordRefund}>
        <h3>Record customer refund</h3>
        <p>Refunds can only be recorded against confirmed payments. This does not restore stock; use the Returns section separately when goods are physically returned.</p>
        <label>Original invoice<select required value={refundForm.saleId} onChange={e=>setRefundForm({...refundForm,saleId:e.target.value,paymentId:''})}><option value="">Choose invoice</option>{(sales.data||[]).map(sale=><option key={sale.id} value={sale.id}>{sale.invoice_number} · {sale.customer_name_snapshot}</option>)}</select></label>
        <label>Confirmed original payment<select required value={refundForm.paymentId} onChange={e=>setRefundForm({...refundForm,paymentId:e.target.value})}><option value="">Choose confirmed payment</option>{(sales.data||[]).find(sale=>sale.id===refundForm.saleId)?.payments.filter(payment=>payment.status==='confirmed').map(payment=>{const already=(refunds.data||[]).filter(refund=>refund.payment_id===payment.id).reduce((sum,refund)=>sum+refund.amount,0);const remaining=Number(payment.amount)-already;return remaining>0?<option key={payment.id} value={payment.id}>{payment.payment_method.toUpperCase()} · collected {money(Number(payment.amount))} · refundable {money(remaining)}</option>:null})}</select></label>
        <label>Refund amount (₹)<input required type="number" min="0.01" step="0.01" value={refundForm.amount} onChange={e=>setRefundForm({...refundForm,amount:e.target.value})}/></label>
        <label>Refund method<select value={refundForm.method} onChange={e=>setRefundForm({...refundForm,method:e.target.value as typeof refundForm.method})}><option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option><option value="bank_transfer">Bank transfer</option><option value="other">Other</option></select></label>
        <label>Refund reference<input maxLength={160} value={refundForm.reference} onChange={e=>setRefundForm({...refundForm,reference:e.target.value})} placeholder="UPI UTR / transaction reference"/></label>
        <label>Reason<input required minLength={3} maxLength={500} value={refundForm.reason} onChange={e=>setRefundForm({...refundForm,reason:e.target.value})} placeholder="Customer cancellation, price adjustment…"/></label>
        <button className="industry-button primary" disabled={busy||!refundForm.saleId||!refundForm.paymentId}>{busy?'Recording…':'Record refund'}</button>
        <p className="industry-privacy-note">Recording confirms the refund was manually executed outside ShopOS. No bank or payment gateway is called.</p>
      </form>
      <div className="industry-card">
        <div className="industry-card-head"><div><h3>Refund ledger</h3><p>Immutable refund history for this branch.</p></div><button className="industry-button ghost small" onClick={()=>void refunds.refresh()}><RefreshCw size={14}/> Refresh</button></div>
        <div className="industry-list">{(refunds.data||[]).map(refund=><div className="industry-list-row" key={refund.id}><div><strong>{(sales.data||[]).find(sale=>sale.id===refund.sale_id)?.invoice_number||'Invoice'}</strong><small>{refund.refund_method.toUpperCase()} · {dateTime(refund.recorded_at)}</small><small>{refund.reason}{refund.external_reference?' · Ref: '+refund.external_reference:''}</small></div><b>{money(refund.amount)}</b></div>)}{!refunds.data?.length&&<p className="industry-empty">No refunds recorded for this branch.</p>}</div>
      </div>
    </div>}
    {mode==='receive' && <form className="industry-card industry-form industry-form-wide" onSubmit={receive}><h3>Receive purchase stock</h3><p>Receipt, batch metadata, inventory and movement ledger are posted in one database transaction. Leave expiry blank for non-perishable goods.</p><div className="industry-form-grid"><label>Product<select required value={receiptForm.productId} onChange={e=>setReceiptForm({...receiptForm,productId:e.target.value})}><option value="">Select product</option>{(products.data||[]).map(p=><option key={p.id} value={p.id}>{p.name} · {p.unit}</option>)}</select></label><label>Supplier<select value={receiptForm.supplierId} onChange={e=>setReceiptForm({...receiptForm,supplierId:e.target.value})}><option value="">Walk-in / unregistered supplier</option>{(suppliers.data||[]).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label>Supplier<input value={receiptForm.supplier} onChange={e=>setReceiptForm({...receiptForm,supplier:e.target.value})} placeholder="Supplier name"/></label><label>Invoice number<input value={receiptForm.invoice} onChange={e=>setReceiptForm({...receiptForm,invoice:e.target.value})} placeholder="Supplier invoice"/></label><label>Quantity<input required type="number" min="0.001" step="0.001" value={receiptForm.quantity} onChange={e=>setReceiptForm({...receiptForm,quantity:e.target.value})}/></label><label>Unit purchase cost (₹)<input required type="number" min="0.01" step="0.01" value={receiptForm.unitCost} onChange={e=>setReceiptForm({...receiptForm,unitCost:e.target.value})}/></label><label>Batch number<input value={receiptForm.batchCode} onChange={e=>setReceiptForm({...receiptForm,batchCode:e.target.value})} placeholder="Printed batch / lot code"/></label><label>Supplier lot<input value={receiptForm.supplierLot} onChange={e=>setReceiptForm({...receiptForm,supplierLot:e.target.value})}/></label><label>Manufacturing date<input type="date" max={receiptForm.expiresOn||undefined} value={receiptForm.manufacturedOn} onChange={e=>setReceiptForm({...receiptForm,manufacturedOn:e.target.value})}/></label><label>Expiry / best-before date<input type="date" min={receiptForm.manufacturedOn||undefined} value={receiptForm.expiresOn} onChange={e=>setReceiptForm({...receiptForm,expiresOn:e.target.value})}/></label></div><button className="industry-button primary" disabled={busy}>{busy?'Posting…':'Post stock receipt & batch'}</button></form>}
    {mode==='suppliers'&&<div className="industry-two-col">
      <div className="industry-card"><h3>Supplier directory & balances</h3><div className="industry-list">{(suppliers.data||[]).map(supplier=>{const balance=supplierBalances.data?.find(item=>item.supplier_id===supplier.id);return <div className="industry-list-row" key={supplier.id}><div><strong>{supplier.name}</strong><small>{supplier.phone||'No phone'} · {supplier.gstin||'No GSTIN'}</small><small>Purchases {money(balance?.purchases_total||0)} · Payments {money(balance?.payments_total||0)}</small></div><div><b>{money(balance?.outstanding_balance||0)}</b><small>Outstanding payable</small>{admin&&<div className="industry-inline-form"><button type="button" className="industry-button small ghost" onClick={()=>{setEditingSupplierId(supplier.id);setSupplierForm({name:supplier.name,phone:supplier.phone,email:supplier.email,address:supplier.address,gstin:supplier.gstin})}}>Edit</button><button type="button" className="industry-button small ghost" onClick={async()=>{setBusy(true);setError('');try{await industryService.grocery.archiveSupplier(organizationId,supplier.id);setMessage('Supplier archived. Historical ledger entries remain intact.');await suppliers.refresh()}catch(e){setError(e instanceof Error?e.message:'Could not archive supplier.')}finally{setBusy(false)}}}>Archive</button></div>}</div></div>})}{!suppliers.data?.length&&<p className="industry-empty">No suppliers added yet.</p>}</div></div>
      <div className="industry-card"><h3>Supplier purchase report</h3><div className="industry-stat-grid"><article><span>Purchases recorded</span><strong>{money((supplierBalances.data||[]).reduce((sum,entry)=>sum+entry.purchases_total,0))}</strong></article><article><span>Payments made</span><strong>{money((supplierBalances.data||[]).reduce((sum,entry)=>sum+entry.payments_total,0))}</strong></article><article><span>Outstanding payable</span><strong>{money((supplierBalances.data||[]).reduce((sum,entry)=>sum+entry.outstanding_balance,0))}</strong></article></div><p className="industry-privacy-note">Balances are derived from posted supplier receipt lines less recorded supplier payments. Opening balances and purchase returns are not yet imported into this ledger.</p></div>
      {admin&&<form className="industry-card industry-form" onSubmit={recordSupplierPayment}><h3>Record supplier payment</h3><label>Supplier<select required value={supplierPaymentForm.supplierId} onChange={e=>setSupplierPaymentForm({...supplierPaymentForm,supplierId:e.target.value})}><option value="">Choose supplier</option>{(suppliers.data||[]).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label>Amount (₹)<input required type="number" min="0.01" step="0.01" value={supplierPaymentForm.amount} onChange={e=>setSupplierPaymentForm({...supplierPaymentForm,amount:e.target.value})}/></label><label>Reference / transaction ID<input value={supplierPaymentForm.reference} onChange={e=>setSupplierPaymentForm({...supplierPaymentForm,reference:e.target.value})}/></label><button className="industry-button primary" disabled={busy||!supplierPaymentForm.supplierId}>Record payment</button></form>
      {admin&&<form className="industry-card industry-form" onSubmit={saveSupplier}><h3>{editingSupplierId?'Edit supplier':'Add supplier'}</h3><label>Supplier name<input required value={supplierForm.name} onChange={e=>setSupplierForm({...supplierForm,name:e.target.value})}/></label><label>Phone<input value={supplierForm.phone} onChange={e=>setSupplierForm({...supplierForm,phone:e.target.value})}/></label><label>Email<input type="email" value={supplierForm.email} onChange={e=>setSupplierForm({...supplierForm,email:e.target.value})}/></label><label>Address<textarea value={supplierForm.address} onChange={e=>setSupplierForm({...supplierForm,address:e.target.value})}/></label><label>GSTIN<input value={supplierForm.gstin} onChange={e=>setSupplierForm({...supplierForm,gstin:e.target.value.toUpperCase()})}/></label><div className="industry-inline-form"><button className="industry-button primary" disabled={busy}>{editingSupplierId?'Update supplier':'Save supplier'}</button>{editingSupplierId&&<button type="button" className="industry-button ghost" onClick={()=>{setEditingSupplierId(null);setSupplierForm({name:'',phone:'',email:'',address:'',gstin:''})}}>Cancel</button>}</div></form>}
    </div>}
    {mode==='purchase'&&<div className="industry-two-col">
      <form className="industry-card industry-form" onSubmit={createPurchaseOrder}><h3>Create purchase order</h3><label>Supplier<select required value={purchaseForm.supplierId} onChange={e=>setPurchaseForm({...purchaseForm,supplierId:e.target.value})}><option value="">Choose supplier</option>{(suppliers.data||[]).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label>PO number<input required value={purchaseForm.orderNumber} onChange={e=>setPurchaseForm({...purchaseForm,orderNumber:e.target.value})}/></label><label>Expected date<input type="date" value={purchaseForm.expectedOn} onChange={e=>setPurchaseForm({...purchaseForm,expectedOn:e.target.value})}/></label><div className="industry-order-lines"><strong>Purchase lines</strong>{purchaseForm.lines.map((line,index)=><div className="industry-inline-form" key={index}><label>Product<select required value={line.productId} onChange={e=>setPurchaseForm(current=>({...current,lines:current.lines.map((item,i)=>i===index?{...item,productId:e.target.value}:item)}))}><option value="">Choose product</option>{(products.data||[]).map(item=><option key={item.id} value={item.id}>{item.name} · {item.unit}</option>)}</select></label><label>Quantity<input required type="number" min="0.001" step="0.001" value={line.quantity} onChange={e=>setPurchaseForm(current=>({...current,lines:current.lines.map((item,i)=>i===index?{...item,quantity:e.target.value}:item)}))}/></label><label>Unit cost (₹)<input required type="number" min="0.01" step="0.01" value={line.unitCost} onChange={e=>setPurchaseForm(current=>({...current,lines:current.lines.map((item,i)=>i===index?{...item,unitCost:e.target.value}:item)}))}/></label>{purchaseForm.lines.length>1&&<button type="button" className="industry-button small ghost" onClick={()=>setPurchaseForm(current=>({...current,lines:current.lines.filter((_,i)=>i!==index)}))}>Remove</button>}</div>)}<button type="button" className="industry-button ghost small" onClick={()=>setPurchaseForm(current=>({...current,lines:[...current.lines,{productId:'',quantity:'1',unitCost:'0'}]}))}><Plus size={14}/> Add product line</button></div><label>Notes<input value={purchaseForm.notes} onChange={e=>setPurchaseForm({...purchaseForm,notes:e.target.value})}/></label><button className="industry-button primary" disabled={busy||!admin}>Create draft PO</button></form>
      <div className="industry-card"><h3>Purchase orders</h3><div className="industry-list">{(purchaseOrders.data||[]).map(order=><article className="industry-list-row" key={order.id}><div><strong>{order.order_number}</strong><small>{order.supplier_name_snapshot} · {order.lines.map(line=>line.product_name_snapshot+' '+line.quantity_received+'/'+line.quantity_ordered).join(' · ')}</small></div><div><span className={'industry-status '+order.status}>{order.status.replace('_',' ')}</span>{admin&&order.status==='draft'&&<button className="industry-button small" onClick={()=>void approvePurchaseOrder(order.id)}>Approve</button>}{admin&&['draft','approved','partially_received'].includes(order.status)&&<button className="industry-button small ghost" onClick={()=>{const reason=window.prompt('Why are you cancelling this purchase order?');if(reason?.trim())void cancelPurchaseOrder(order.id,reason)}}>Cancel</button>}</div></article>)}{!purchaseOrders.data?.length&&<p className="industry-empty">No purchase orders yet.</p>}</div>
      <form className="industry-form" onSubmit={receivePurchaseOrder}><h3>Receive against approved PO</h3><label>Purchase order<select required value={receiveOrderForm.orderId} onChange={e=>setReceiveOrderForm({...receiveOrderForm,orderId:e.target.value,productId:'',quantity:''})}><option value="">Choose approved order</option>{(purchaseOrders.data||[]).filter(order=>['approved','partially_received'].includes(order.status)).map(order=><option key={order.id} value={order.id}>{order.order_number}</option>)}</select></label><label>Open line<select required value={receiveOrderForm.productId} onChange={e=>{const order=purchaseOrders.data?.find(item=>item.id===receiveOrderForm.orderId);const line=order?.lines.find(item=>item.product_id===e.target.value);setReceiveOrderForm({...receiveOrderForm,productId:e.target.value,quantity:line?String(line.quantity_ordered-line.quantity_received):''})}}><option value="">Choose product</option>{(purchaseOrders.data||[]).find(order=>order.id===receiveOrderForm.orderId)?.lines.filter(line=>line.quantity_received<line.quantity_ordered).map(line=><option key={line.product_id} value={line.product_id}>{line.product_name_snapshot} · remaining {line.quantity_ordered-line.quantity_received}</option>)}</select></label><label>Received quantity<input required type="number" min="0.001" step="0.001" value={receiveOrderForm.quantity} onChange={e=>setReceiveOrderForm({...receiveOrderForm,quantity:e.target.value})}/></label><label>Supplier invoice number<input required value={receiveOrderForm.invoiceNumber} onChange={e=>setReceiveOrderForm({...receiveOrderForm,invoiceNumber:e.target.value})}/></label><label>Batch number<input value={receiveOrderForm.batchCode} onChange={e=>setReceiveOrderForm({...receiveOrderForm,batchCode:e.target.value})}/></label><label>Supplier lot<input value={receiveOrderForm.supplierLot} onChange={e=>setReceiveOrderForm({...receiveOrderForm,supplierLot:e.target.value})}/></label><label>Manufactured on<input type="date" value={receiveOrderForm.manufacturedOn} onChange={e=>setReceiveOrderForm({...receiveOrderForm,manufacturedOn:e.target.value})}/></label><label>Expires on<input type="date" value={receiveOrderForm.expiresOn} onChange={e=>setReceiveOrderForm({...receiveOrderForm,expiresOn:e.target.value})}/></label><button className="industry-button primary" disabled={busy||!admin}>Receive stock into inventory</button></form></div>
    </div>}
    {mode==='pricing'&&<div className="industry-two-col">
      <div className="industry-card"><h3>Configured price tiers</h3><div className="industry-list">{(priceTiers.data||[]).map(tier=><div className="industry-list-row" key={tier.id}><div><strong>{products.data?.find(item=>item.id===tier.product_id)?.name||'Product'}</strong><small>{tier.tier_code} · minimum {tier.minimum_quantity}</small></div><b>{money(tier.unit_price)}</b></div>)}{!priceTiers.data?.length&&<p className="industry-empty">No custom price tiers configured.</p>}</div><p className="industry-privacy-note">The checkout RPC applies the best matching tier for the selected customer group and quantity; otherwise it uses the branch's normal selling price.</p></div>
      {admin&&<form className="industry-card industry-form" onSubmit={savePriceTier}><h3>Configure product price</h3><label>Product<select required value={priceForm.productId} onChange={e=>setPriceForm({...priceForm,productId:e.target.value})}><option value="">Choose product</option>{(products.data||[]).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label>Customer tier<select value={priceForm.tierCode} onChange={e=>setPriceForm({...priceForm,tierCode:e.target.value as 'retail'|'wholesale'})}><option value="retail">Retail</option><option value="wholesale">Wholesale</option></select></label><label>Minimum quantity<input required type="number" min="0.001" step="0.001" value={priceForm.minimumQuantity} onChange={e=>setPriceForm({...priceForm,minimumQuantity:e.target.value})}/></label><label>Unit price (₹)<input required type="number" min="0" step="0.01" value={priceForm.unitPrice} onChange={e=>setPriceForm({...priceForm,unitPrice:e.target.value})}/></label><button className="industry-button primary" disabled={busy}>Save price tier</button></form>}
    </div>}
    {mode==='customers'&&<div className="industry-two-col">
      <div className="industry-card"><h3>Customer directory</h3><div className="industry-list">{(customers.data||[]).map((c)=> (<div className="industry-list-row" key={c.id}><div><strong>{c.name}</strong><small>{c.phone||'No phone'} · {c.gstin||'No GSTIN'}</small></div><button type="button" className="industry-button small" onClick={()=>setSelectedCustomer(c.id)}>View ledger</button></div>))}{!customers.data?.length&&<p className="industry-empty">No customers yet.</p>}</div></div>
      {admin&&<form className="industry-card industry-form" onSubmit={createCustomer}><h3>Add customer</h3><label>Name<input required value={customerForm.name} onChange={e=>setCustomerForm({...customerForm,name:e.target.value})}/></label><label>Phone<input value={customerForm.phone} onChange={e=>setCustomerForm({...customerForm,phone:e.target.value})}/></label><label>Email<input type="email" value={customerForm.email} onChange={e=>setCustomerForm({...customerForm,email:e.target.value})}/></label><label>Address<textarea value={customerForm.address} onChange={e=>setCustomerForm({...customerForm,address:e.target.value})}/></label><label>State code<input value={customerForm.stateCode} onChange={e=>setCustomerForm({...customerForm,stateCode:e.target.value})} placeholder="e.g. 29"/></label><label>GSTIN<input value={customerForm.gstin} onChange={e=>setCustomerForm({...customerForm,gstin:e.target.value.toUpperCase()})}/></label><button className="industry-button primary" disabled={busy}>{busy?'Saving…':'Save customer'}</button></form>}
      {selectedCustomer&&<div className="industry-card"><h3>Customer ledger</h3><div className="industry-table-wrap"><table className="industry-table"><thead><tr><th>Date</th><th>Type</th><th>Source</th><th>Amount (₹)</th><th>Reference</th></tr></thead><tbody>{(customerLedger.data||[]).map((entry)=> (<tr key={entry.id}><td>{dateTime(entry.created_at)}</td><td>{entry.entry_type}</td><td>{entry.source_type}</td><td>{money(entry.amount)}</td><td>{entry.reference}</td></tr>))}{!customerLedger.data?.length&&<tr><td colSpan={5} className="industry-empty">No ledger entries.</td></tr>}</tbody></table></div></div>}
    </div>}
    {mode==='expenses'&&<div className="industry-two-col">
      <div className="industry-card"><h3>Expense register</h3><div className="industry-table-wrap"><table className="industry-table"><thead><tr><th>Date</th><th>Category</th><th>Amount (₹)</th><th>Method</th><th>Status</th></tr></thead><tbody>{(expenses.data||[]).map((expense)=> (<tr key={expense.id}><td>{dateTime(expense.created_at)}</td><td>{expense.category}</td><td>{money(expense.amount)}</td><td>{expense.payment_method}</td><td><span className={'industry-status '+(expense.status==='voided'?'cancelled':'served')}>{expense.status}</span></td></tr>))}{!expenses.data?.length&&<tr><td colSpan={5} className="industry-empty">No expenses recorded.</td></tr>}</tbody></table></div></div>
      {admin&&<form className="industry-card industry-form" onSubmit={recordExpense}><h3>Record expense</h3><label>Category<input required value={expenseForm.category} onChange={e=>setExpenseForm({...expenseForm,category:e.target.value})}/></label><label>Description<input required value={expenseForm.description} onChange={e=>setExpenseForm({...expenseForm,description:e.target.value})}/></label><label>Amount (₹)<input required type="number" min="0.01" step="0.01" value={expenseForm.amount} onChange={e=>setExpenseForm({...expenseForm,amount:e.target.value})}/></label><label>Method<select value={expenseForm.paymentMethod} onChange={e=>setExpenseForm({...expenseForm,paymentMethod:e.target.value as ExpensePaymentMethod})}><option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option><option value="bank_transfer">Bank transfer</option><option value="other">Other</option></select></label><label>Date<input required type="date" value={expenseForm.expenseDate} onChange={e=>setExpenseForm({...expenseForm,expenseDate:e.target.value})}/></label><label>Reference<input value={expenseForm.reference} onChange={e=>setExpenseForm({...expenseForm,reference:e.target.value})}/></label><button className="industry-button primary" disabled={busy}>{busy?'Posting…':'Post expense'}</button></form>}
    </div>}
    {mode==='cash'&&<div className="industry-two-col">
      <div className="industry-card"><h3>Cash sessions</h3><div className="industry-table-wrap"><table className="industry-table"><thead><tr><th>Opened</th><th>Opened cash (₹)</th><th>Closing cash (₹)</th><th>Expected (₹)</th><th>Variance (₹)</th><th>Status</th></tr></thead><tbody>{(cashSessions.data||[]).map((session)=> (<tr key={session.id}><td>{dateTime(session.opened_at)}</td><td>{money(session.opening_cash)}</td><td>{session.closing_cash?money(session.closing_cash):'—'}</td><td>{session.expected_cash?money(session.expected_cash):'—'}</td><td>{session.variance?money(session.variance):'—'}</td><td><span className={'industry-status '+(session.status==='closed'?'served':'scheduled')}>{session.status}</span></td></tr>))}{!cashSessions.data?.length&&<tr><td colSpan={6} className="industry-empty">No cash sessions.</td></tr>}</tbody></table></div></div>
      <div className="industry-card"><div className="industry-card-head"><div><h3>Open cash session</h3><p>Start the day's cash drawer.</p></div></div>
      {!(cashSessions.data||[]).some(s=>s.status==='open')&&<form className="industry-card industry-form" onSubmit={openCashSessionHandler}><label>Opening cash (₹)<input required type="number" min="0" step="0.01" value={cashSessionForm.openingCash} onChange={e=>setCashSessionForm({...cashSessionForm,openingCash:e.target.value})}/></label><label>Notes<input value={cashSessionForm.notes} onChange={e=>setCashSessionForm({...cashSessionForm,notes:e.target.value})}/></label><button className="industry-button primary" disabled={busy}>{busy?'Opening…':'Open cash session'}</button></form>}
      <form className="industry-card industry-form" onSubmit={closeCashSessionHandler}><h3>Close cash session</h3><label>Session<select required value={closeCashForm.sessionId} onChange={e=>setCloseCashForm({...closeCashForm,sessionId:e.target.value})}><option value="">Choose open session</option>{(cashSessions.data||[]).filter(s=>s.status==='open').map((s)=> (<option key={s.id} value={s.id}>{dateTime(s.opened_at)} · opened {money(s.opening_cash)}</option>))}</select></label><label>Closing cash (₹)<input required type="number" min="0" step="0.01" value={closeCashForm.closingCash} onChange={e=>setCloseCashForm({...closeCashForm,closingCash:e.target.value})}/></label><label>Expected cash (₹)<input required type="number" min="0" step="0.01" value={closeCashForm.expectedCash} onChange={e=>setCloseCashForm({...closeCashForm,expectedCash:e.target.value})}/></label><label>Notes<input value={closeCashForm.notes} onChange={e=>setCloseCashForm({...closeCashForm,notes:e.target.value})}/></label><button className="industry-button primary" disabled={busy||!closeCashForm.sessionId}>{busy?'Closing…':'Close & reconcile'}</button></form></div>
    </div>}
    {mode==='reports'&&<div className="industry-two-col">
      <div className="industry-card"><h3>Financial summary</h3>
        {financialSummary.loading && <p className="industry-muted">Loading…</p>}
        {!financialSummary.loading && !financialSummary.data && <p className="industry-empty">No sales or expense data yet.</p>}
        {!financialSummary.loading && financialSummary.data && (<div className="industry-stat-grid"><article><span>Gross sales</span><strong>{money(financialSummary.data.gross_sales)}</strong></article><article><span>Net sales</span><strong>{money(financialSummary.data.net_sales)}</strong></article><article><span>Tax collected</span><strong>{money(financialSummary.data.tax_collected)}</strong></article><article><span>COGS</span><strong>{money(financialSummary.data.cogs)}</strong></article><article><span>Expenses</span><strong>{money(financialSummary.data.total_expenses)}</strong></article><article><span>Est. gross profit</span><strong>{money(financialSummary.data.estimated_gross_profit)}</strong></article><article><span>Est. operating profit</span><strong>{money(financialSummary.data.estimated_operating_profit)}</strong></article></div>)}
        <p className="industry-privacy-note">Profit figures are operational estimates, not finalized accounting results.</p>
      </div>
      <div className="industry-card"><h3>Inventory valuation</h3><div className="industry-table-wrap"><table className="industry-table"><thead><tr><th>Product</th><th>Qty on hand</th><th>Avg cost (₹)</th><th>Value (₹)</th></tr></thead><tbody>{(inventoryValuation.data||[]).map((row)=> (<tr key={row.product_id}><td>{row.product_name||'Product'}</td><td>{Number(row.quantity_on_hand).toLocaleString('en-IN',{maximumFractionDigits:3})}</td><td>{money(row.average_cost)}</td><td>{money(row.inventory_value)}</td></tr>))}{!inventoryValuation.data?.length&&<tr><td colSpan={4} className="industry-empty">No inventory data.</td></tr>}</tbody></table></div></div>
      <div className="industry-card"><h3>Low stock report</h3><div className="industry-table-wrap"><table className="industry-table"><thead><tr><th>Product</th><th>On hand</th><th>Reorder level</th><th>Value (₹)</th></tr></thead><tbody>{(lowStockReport.data||[]).map((row)=> (<tr key={row.product_id}><td>{row.product_name}</td><td>{Number(row.quantity_on_hand).toLocaleString('en-IN',{maximumFractionDigits:3})}</td><td>{Number(row.reorder_level).toLocaleString('en-IN',{maximumFractionDigits:3})}</td><td>{money(row.inventory_value)}</td></tr>))}{!lowStockReport.data?.length&&<tr><td colSpan={4} className="industry-empty">No low-stock items.</td></tr>}</tbody></table></div></div>
    </div>}
  </section>
}

function RestaurantWorkspace({ organizationId, storeId, role }: Props) {
  const menu = useLoad<RestaurantMenuItem[]>(()=>industryService.restaurant.listMenu(organizationId),[organizationId])
  const products = useLoad(()=>productService.listForOrganization(organizationId),[organizationId])
  const tables = useLoad<RestaurantTable[]>(()=>industryService.restaurant.listTables(organizationId,storeId),[organizationId,storeId])
  const orders = useLoad<RestaurantOrder[]>(()=>industryService.restaurant.listOrders(organizationId,storeId),[organizationId,storeId])
  const sales=useLoad<SaleRecord[]>(()=>salesService.listSales(organizationId,storeId),[organizationId,storeId])
  const refunds=useLoad(()=>salesService.listSaleRefunds(organizationId,storeId),[organizationId,storeId])
  const recipes=useLoad<RestaurantRecipe[]>(()=>industryService.restaurant.listRecipes(organizationId,storeId),[organizationId,storeId])
  const reservations=useLoad<RestaurantReservation[]>(()=>industryService.restaurant.listReservations(organizationId,storeId),[organizationId,storeId])
  const kitchenTickets=useLoad<RestaurantKitchenTicket[]>(()=>industryService.restaurant.listKitchenTickets(organizationId,storeId),[organizationId,storeId])
  const [mode,setMode]=useState<'orders'|'menu'|'tables'|'payments'|'refunds'|'recipes'|'reservations'>('orders')
  const [stationFilter,setStationFilter]=useState('all')
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('')
  const [paymentForm,setPaymentForm]=useState({saleId:'',amount:'',method:'cash' as SalePaymentMethod,reference:''})
  const [refundForm,setRefundForm]=useState({saleId:'',paymentId:'',amount:'',method:'upi' as 'cash'|'upi'|'card'|'bank_transfer'|'other',reference:'',reason:'',idempotencyKey:crypto.randomUUID()})
  const [menuForm,setMenuForm]=useState({name:'',category:'Main course',productId:'',station:'Kitchen'})
  const [tableForm,setTableForm]=useState({number:'',seats:'2'})
  const [orderForm,setOrderForm]=useState({type:'takeaway',tableId:'',customer:''})
  const [orderLines,setOrderLines]=useState([{menuId:'',quantity:'1'}])
  const [recipeForm,setRecipeForm]=useState({menuItemId:'',instructions:'',lines:[{productId:'',quantity:'1'}]})
  const [reservationForm,setReservationForm]=useState({tableId:'',guestName:'',guestPhone:'',partySize:'2',startsAt:'',endsAt:'',notes:''})
  const admin=canManage(role)
  const activeMenu=(menu.data||[]).filter(item=>item.is_available)
  // KDS station views are derived from menu prep_station; order lifecycle remains atomic.
  const kitchenStations=Array.from(new Set((kitchenTickets.data||[]).map(ticket=>ticket.station_name))).sort((a,b)=>a.localeCompare(b))
  const visibleKitchenTickets=(kitchenTickets.data||[]).filter(ticket=>stationFilter==='all'||ticket.station_name===stationFilter)
  const recordRestaurantRefund=async(e:React.FormEvent)=>{
    e.preventDefault();setBusy(true);setError('');setMessage('')
    try{
      const amount=Number(refundForm.amount)
      if(!refundForm.saleId||!refundForm.paymentId||!Number.isFinite(amount)||amount<=0||refundForm.reason.trim().length<3) throw new Error('Choose an invoice and confirmed payment, enter a positive amount and provide a reason.')
      const result=await salesService.recordSaleRefund({organizationId,storeId,saleId:refundForm.saleId,paymentId:refundForm.paymentId,amount,refundMethod:refundForm.method,externalReference:refundForm.reference,reason:refundForm.reason,idempotencyKey:refundForm.idempotencyKey})
      setMessage('Refund recorded: '+money(result.amount)+' · remaining refundable on payment: '+money(result.payment_remaining))
      setRefundForm({saleId:'',paymentId:'',amount:'',method:'upi',reference:'',reason:'',idempotencyKey:crypto.randomUUID()})
      await Promise.all([sales.refresh(),refunds.refresh()])
    }catch(x){setError(x instanceof Error?x.message:'Could not record refund.')}finally{setBusy(false)}
  }
  const createMenu=async(e:React.FormEvent)=>{e.preventDefault();setBusy(true);setError('');setMessage('');try{const product=products.data?.find(item=>item.id===menuForm.productId);if(!product)throw new Error('Choose a shared catalogue product for stock tracking.');await industryService.restaurant.saveMenuItem({organizationId,name:menuForm.name,category:menuForm.category,price:Number(product.default_selling_price),inventoryProductId:product.id,prepStation:menuForm.station});setMenuForm({name:'',category:'Main course',productId:'',station:'Kitchen'});setMessage('Menu item linked to shared product catalogue.');await menu.refresh()}catch(x){setError(x instanceof Error?x.message:'Could not save menu item.')}finally{setBusy(false)}}
  const saveRecipe=async(e:React.FormEvent)=>{
    e.preventDefault();setBusy(true);setError('');setMessage('')
    try{
      const lines=recipeForm.lines.filter(line=>line.productId).map(line=>({product_id:line.productId,quantity_per_serving:Number(line.quantity)}))
      if(!recipeForm.menuItemId||!lines.length||lines.some(line=>!Number.isFinite(line.quantity_per_serving)||line.quantity_per_serving<=0)) throw new Error('Choose a menu item and add valid ingredient quantities.')
      if(new Set(lines.map(line=>line.product_id)).size!==lines.length) throw new Error('Each ingredient can appear only once; combine its quantity.')
      await industryService.restaurant.saveRecipe({organizationId,storeId,menuItemId:recipeForm.menuItemId,instructions:recipeForm.instructions,lines})
      setRecipeForm({menuItemId:'',instructions:'',lines:[{productId:'',quantity:'1'}]})
      setMessage('Recipe saved. Serving this menu item will now consume its ingredients through the shared stock ledger.')
      await Promise.all([recipes.refresh(),products.refresh()])
    }catch(x){setError(x instanceof Error?x.message:'Could not save recipe.')}finally{setBusy(false)}
  }
  const createTable=async(e:React.FormEvent)=>{e.preventDefault();setBusy(true);setError('');setMessage('');try{await industryService.restaurant.createTable({organizationId,storeId,tableNumber:tableForm.number,seats:Number(tableForm.seats)});setTableForm({number:'',seats:'2'});setMessage('Table added.');await tables.refresh()}catch(x){setError(x instanceof Error?x.message:'Could not add table.')}finally{setBusy(false)}}
  const createReservation=async(e:React.FormEvent)=>{
    e.preventDefault();setBusy(true);setError('');setMessage('')
    try{
      if(!reservationForm.tableId||!reservationForm.startsAt||!reservationForm.endsAt) throw new Error('Choose a table and reservation start/end times.')
      const startsAt=new Date(reservationForm.startsAt),endsAt=new Date(reservationForm.endsAt)
      if(Number.isNaN(startsAt.getTime())||Number.isNaN(endsAt.getTime())||endsAt<=startsAt) throw new Error('Reservation end must be after its start.')
      const result=await industryService.restaurant.createReservation({
        organizationId,storeId,tableId:reservationForm.tableId,idempotencyKey:crypto.randomUUID(),
        guestName:reservationForm.guestName,guestPhone:reservationForm.guestPhone,
        partySize:Number(reservationForm.partySize),startsAt:startsAt.toISOString(),endsAt:endsAt.toISOString(),notes:reservationForm.notes,
      })
      setMessage(result.duplicate?'Existing reservation request returned.':'Table reservation confirmed.')
      setReservationForm({tableId:'',guestName:'',guestPhone:'',partySize:'2',startsAt:'',endsAt:'',notes:''})
      await Promise.all([reservations.refresh(),tables.refresh()])
    }catch(x){setError(x instanceof Error?x.message:'Could not create reservation.')}finally{setBusy(false)}
  }
  const changeReservationStatus=async(id:string,status:'seated'|'completed'|'cancelled'|'no_show')=>{
    setBusy(true);setError('');setMessage('')
    try{await industryService.restaurant.updateReservationStatus(organizationId,storeId,id,status);setMessage('Reservation status updated.');await Promise.all([reservations.refresh(),tables.refresh()])}
    catch(x){setError(x instanceof Error?x.message:'Could not update reservation.')}finally{setBusy(false)}
  }
  const createOrder=async(e:React.FormEvent)=>{e.preventDefault();setBusy(true);setError('');setMessage('');try{const lines=orderLines.filter(line=>line.menuId).map(line=>({menu_item_id:line.menuId,quantity:Number(line.quantity)}));if(!lines.length||lines.some(line=>!Number.isFinite(line.quantity)||line.quantity<=0))throw new Error('Add at least one menu item with a valid quantity.');const result=await industryService.restaurant.createOrder({organizationId,storeId,idempotencyKey:crypto.randomUUID(),tableId:orderForm.type==='dine_in'?orderForm.tableId:null,orderType:orderForm.type,customerName:orderForm.customer,notes:'',lines});setMessage('Order #'+result.order_number+' created · '+money(result.total));setOrderForm({...orderForm,customer:''});setOrderLines([{menuId:'',quantity:'1'}]);await Promise.all([orders.refresh(),tables.refresh()])}catch(x){setError(x instanceof Error?x.message:'Could not create order.')}finally{setBusy(false)}}
  const recordRestaurantPayment=async(e:React.FormEvent)=>{
    e.preventDefault();setBusy(true);setError('');setMessage('')
    try{
      const sale=sales.data?.find(item=>item.id===paymentForm.saleId)
      if(!sale)throw new Error('Choose an outstanding restaurant invoice.')
      const allocated=(sale.payments||[]).filter(payment=>payment.status!=='refunded').reduce((sum,payment)=>sum+Number(payment.amount),0)
      const remaining=Math.max(Number(sale.total)-allocated,0)
      const amount=Number(paymentForm.amount)
      if(!Number.isFinite(amount)||amount<=0||amount>remaining)throw new Error('Enter an amount up to the remaining balance of '+money(remaining)+'.')
      const result=await salesService.allocateSalePayment({organizationId,storeId,saleId:sale.id,amount,paymentMethod:paymentForm.method,externalReference:paymentForm.reference,idempotencyKey:crypto.randomUUID()})
      setMessage('Payment recorded for invoice '+sale.invoice_number+' · '+money(result.amount)+' · '+money(result.remaining_amount)+' remaining. Confirm receipt after reconciliation.')
      setPaymentForm({saleId:'',amount:'',method:'cash',reference:''})
      await sales.refresh()
    }catch(x){setError(x instanceof Error?x.message:'Could not record restaurant payment.')}finally{setBusy(false)}
  }
  const confirmRestaurantPayment=async(saleId:string,paymentId:string)=>{
    setBusy(true);setError('');setMessage('')
    try{
      await salesService.confirmSalePayment({organizationId,storeId,paymentId,confirmationNote:'Restaurant payment reconciled by authorized staff.'})
      setMessage('Payment confirmed.')
      await sales.refresh()
    }catch(x){setError(x instanceof Error?x.message:'Could not confirm payment.')}finally{setBusy(false)}
  }
  const advanceKitchenTicket=async(ticket:RestaurantKitchenTicket,status:'preparing'|'ready')=>{
    setBusy(true);setError('');setMessage('')
    try{
      const result=await industryService.restaurant.updateKitchenTicketStatus(organizationId,storeId,ticket.id,status)
      setMessage(result.order_ready?'All station tickets are ready. Order can now be served and invoiced.':'Kitchen ticket updated.')
      await Promise.all([kitchenTickets.refresh(),orders.refresh()])
    }catch(x){setError(x instanceof Error?x.message:'Could not update kitchen ticket.')}finally{setBusy(false)}
  }
  const advance=async(order:RestaurantOrder)=>{const next:Record<string,string>={placed:'preparing',preparing:'ready',ready:'served'};if(!next[order.status])return;setError('');setMessage('');try{if(order.status==='ready'){const lines=order.lines||[];if(!lines.length||lines.some(line=>!line.inventory_product_id))throw new Error('Link every menu item to a shared inventory product before serving this order.');const stock=await inventoryService.listForStore(organizationId,storeId);const saleLines=lines.map(line=>{const balance=stock.find(row=>row.product_id===line.inventory_product_id);if(!balance)throw new Error('A menu item is not stocked in this branch.');if(Math.round(Number(balance.selling_price)*100)!==Math.round(Number(line.unit_price)*100))throw new Error('Menu price and branch selling price must match before billing.');return {product_id:line.inventory_product_id as string,quantity:Number(line.quantity)}});const invoice=await salesService.createSaleQuantity({organizationId,storeId,customerName:order.customer_name||'Restaurant guest',customerPhone:'',customerAddress:'',customerStateCode:'',customerGstin:'',paymentMethod:'cash',idempotencyKey:order.idempotency_key,payments:[],lines:saleLines});setMessage('Shared invoice '+invoice.invoice_number+' created · '+money(invoice.total)+' · payment pending');}await industryService.restaurant.updateOrderStatus(organizationId,storeId,order.id,next[order.status]);await Promise.all([orders.refresh(),tables.refresh()])}catch(x){setError(x instanceof Error?x.message:'Could not update order.')}}
  return <section className="industry-workspace">
    <PageHeader icon={Utensils} eyebrow="RESTAURANT & CAFE" title="Restaurant operations" description="Manage your menu, dining tables, orders and kitchen queue." action={<button className="industry-button ghost" onClick={()=>void Promise.all([menu.refresh(),products.refresh(),tables.refresh(),orders.refresh(),sales.refresh(),refunds.refresh(),reservations.refresh(),kitchenTickets.refresh()])}><RefreshCw size={15}/> Refresh</button>}/>
    <div className="industry-tabs" role="tablist" aria-label="Restaurant sections">{(['orders','menu','tables','payments','refunds','recipes','reservations'] as const).map(key=><button key={key} role="tab" aria-selected={mode===key} className={mode===key?'active':''} onClick={()=>{setMode(key);setError('');setMessage('')}}>{key==='orders'?'Orders & kitchen':key==='menu'?'Menu':key==='tables'?'Tables':key==='payments'?'Payments':key==='refunds'?'Refunds':key==='recipes'?'Recipes':'Reservations'}</button>)}</div>
    <Notice error={error||menu.error||products.error||tables.error||orders.error||sales.error||refunds.error||recipes.error||reservations.error||kitchenTickets.error} message={message}/>
    {mode==='orders'&&<div className="industry-two-col"><form className="industry-card industry-form" onSubmit={createOrder}><h3><Plus size={17}/> New order</h3><label>Order type<select value={orderForm.type} onChange={e=>setOrderForm({...orderForm,type:e.target.value,tableId:''})}><option value="takeaway">Takeaway</option><option value="dine_in">Dine in</option><option value="delivery">Delivery</option></select></label>{orderForm.type==='dine_in'&&<label>Available table<select required value={orderForm.tableId} onChange={e=>setOrderForm({...orderForm,tableId:e.target.value})}><option value="">Choose table</option>{(tables.data||[]).filter(t=>t.status==='available').map(t=><option key={t.id} value={t.id}>Table {t.table_number} · {t.seats} seats</option>)}</select></label>}<div className="industry-order-lines"><strong>Order items</strong>{orderLines.map((line,index)=><div className="industry-inline-form" key={index}><label>Menu item<select required value={line.menuId} onChange={e=>setOrderLines(current=>current.map((item,i)=>i===index?{...item,menuId:e.target.value}:item))}><option value="">Choose item</option>{activeMenu.map(item=><option key={item.id} value={item.id}>{item.name} · {money(item.price)}</option>)}</select></label><label>Qty<input required type="number" min="0.01" step="0.01" value={line.quantity} onChange={e=>setOrderLines(current=>current.map((item,i)=>i===index?{...item,quantity:e.target.value}:item))}/></label>{orderLines.length>1&&<button type="button" className="industry-button small ghost" aria-label="Remove item" onClick={()=>setOrderLines(current=>current.filter((_,i)=>i!==index))}>Remove</button>}</div>)}<button type="button" className="industry-button ghost small" onClick={()=>setOrderLines(current=>[...current,{menuId:'',quantity:'1'}])}><Plus size={14}/> Add another item</button></div><label>Customer / token name<input value={orderForm.customer} onChange={e=>setOrderForm({...orderForm,customer:e.target.value})}/></label><button className="industry-button primary" disabled={busy||!activeMenu.length}>{busy?'Creating…':'Create order'}</button></form>
      <div className="industry-card"><div className="industry-card-head"><div><h3><ChefHat size={18}/> Kitchen queue</h3><p>Orders move through the kitchen using server-validated states.</p></div></div><div className="industry-inline-form" role="group" aria-label="Kitchen station filter"><button type="button" className={'industry-button small '+(stationFilter==='all'?'primary':'ghost')} aria-pressed={stationFilter==='all'} onClick={()=>setStationFilter('all')}>All stations</button>{kitchenStations.map(station=><button type="button" key={station} className={'industry-button small '+(stationFilter===station?'primary':'ghost')} aria-pressed={stationFilter===station} onClick={()=>setStationFilter(station)}>{station}</button>)}</div><div className="industry-order-list">{visibleKitchenTickets.map(ticket=><article className="industry-order" key={ticket.id}><div><strong>Order #{ticket.order_number} · {ticket.station_name}</strong><span>{ticket.order_type.replace('_',' ')} · {ticket.customer_name||'Guest'}</span><small>{dateTime(ticket.queued_at)} · {ticket.lines.map(line=>line.quantity+'× '+line.item_name_snapshot).join(' · ')}</small></div><div className="industry-order-end"><span className={'industry-status '+ticket.status}>{ticket.status}</span>{ticket.status==='queued'&&<button className="industry-button small" disabled={busy} onClick={()=>void advanceKitchenTicket(ticket,'preparing')}>Start station</button>}{ticket.status==='preparing'&&<button className="industry-button small" disabled={busy} onClick={()=>void advanceKitchenTicket(ticket,'ready')}>Mark station ready</button>}</div></article>)}{!visibleKitchenTickets.length&&<p className="industry-empty">No active tickets for this station.</p>}</div><div className="industry-divider"/><h3>Ready for service</h3><div className="industry-order-list">{(orders.data||[]).filter(order=>order.status==='ready').map(order=><article className="industry-order" key={order.id}><div><strong>Order #{order.order_number}</strong><span>{order.customer_name||'Guest'} · {money(order.total)}</span><small>All kitchen stations have marked their tickets ready.</small></div><button className="industry-button small" disabled={busy} onClick={()=>void advance(order)}>Serve & invoice</button></article>)}{!(orders.data||[]).some(order=>order.status==='ready')&&<p className="industry-empty">No fully prepared orders waiting for service.</p>}</div></div></div>}
        {mode==='refunds'&&admin&&<div className="industry-two-col">
      <form className="industry-card industry-form" onSubmit={recordRestaurantRefund}>
        <h3>Refund restaurant invoice</h3>
        <p>Only confirmed original payments are eligible. A refund does not reverse kitchen stock consumption; record a separate stock adjustment if ingredients are physically returned and reusable.</p>
        <label>Original invoice<select required value={refundForm.saleId} onChange={e=>setRefundForm({...refundForm,saleId:e.target.value,paymentId:''})}><option value="">Choose invoice</option>{(sales.data||[]).map(sale=><option key={sale.id} value={sale.id}>{sale.invoice_number} · {sale.customer_name_snapshot}</option>)}</select></label>
        <label>Confirmed payment<select required value={refundForm.paymentId} onChange={e=>setRefundForm({...refundForm,paymentId:e.target.value})}><option value="">Choose confirmed payment</option>{(sales.data||[]).find(sale=>sale.id===refundForm.saleId)?.payments.filter(payment=>payment.status==='confirmed').map(payment=>{const used=(refunds.data||[]).filter(refund=>refund.payment_id===payment.id).reduce((sum,refund)=>sum+refund.amount,0);const remaining=Number(payment.amount)-used;return remaining>0?<option key={payment.id} value={payment.id}>{payment.payment_method.toUpperCase()} · refundable {money(remaining)}</option>:null})}</select></label>
        <label>Amount (₹)<input required type="number" min="0.01" step="0.01" value={refundForm.amount} onChange={e=>setRefundForm({...refundForm,amount:e.target.value})}/></label>
        <label>Refund method<select value={refundForm.method} onChange={e=>setRefundForm({...refundForm,method:e.target.value as typeof refundForm.method})}><option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option><option value="bank_transfer">Bank transfer</option><option value="other">Other</option></select></label>
        <label>Reference<input value={refundForm.reference} onChange={e=>setRefundForm({...refundForm,reference:e.target.value})}/></label>
        <label>Reason<input required minLength={3} maxLength={500} value={refundForm.reason} onChange={e=>setRefundForm({...refundForm,reason:e.target.value})}/></label>
        <button className="industry-button primary" disabled={busy||!refundForm.saleId||!refundForm.paymentId}>{busy?'Recording…':'Record refund'}</button>
        <p className="industry-privacy-note">Manual refund confirmation only. ShopOS does not contact a bank or payment gateway.</p>
      </form>
      <div className="industry-card"><h3>Refund ledger</h3><div className="industry-list">{(refunds.data||[]).map(refund=><div className="industry-list-row" key={refund.id}><div><strong>{(sales.data||[]).find(sale=>sale.id===refund.sale_id)?.invoice_number||'Invoice'}</strong><small>{refund.refund_method.toUpperCase()} · {dateTime(refund.recorded_at)}</small><small>{refund.reason}{refund.external_reference?' · '+refund.external_reference:''}</small></div><b>{money(refund.amount)}</b></div>)}{!refunds.data?.length&&<p className="industry-empty">No refunds recorded for this branch.</p>}</div></div>
    </div>}
    {mode==='reservations'&&<div className="industry-two-col">
      {admin&&<form className="industry-card industry-form" onSubmit={createReservation}>
        <h3><CalendarDays size={17}/> New table reservation</h3>
        <label>Table<select required value={reservationForm.tableId} onChange={e=>setReservationForm({...reservationForm,tableId:e.target.value})}><option value="">Choose table</option>{(tables.data||[]).map(table=><option key={table.id} value={table.id}>Table {table.table_number} · {table.seats} seats</option>)}</select></label>
        <label>Guest name<input required maxLength={120} value={reservationForm.guestName} onChange={e=>setReservationForm({...reservationForm,guestName:e.target.value})}/></label>
        <label>Phone<input type="tel" maxLength={40} value={reservationForm.guestPhone} onChange={e=>setReservationForm({...reservationForm,guestPhone:e.target.value})}/></label>
        <label>Party size<input required type="number" min="1" max="40" value={reservationForm.partySize} onChange={e=>setReservationForm({...reservationForm,partySize:e.target.value})}/></label>
        <label>Starts at<input required type="datetime-local" value={reservationForm.startsAt} onChange={e=>setReservationForm({...reservationForm,startsAt:e.target.value})}/></label>
        <label>Ends at<input required type="datetime-local" value={reservationForm.endsAt} onChange={e=>setReservationForm({...reservationForm,endsAt:e.target.value})}/></label>
        <label>Notes<input maxLength={1000} value={reservationForm.notes} onChange={e=>setReservationForm({...reservationForm,notes:e.target.value})}/></label>
        <button className="industry-button primary" disabled={busy}>{busy?'Saving…':'Confirm reservation'}</button>
        <p className="industry-help">The server checks table capacity and overlapping time slots before confirming.</p>
      </form>}
      <div className="industry-card"><div className="industry-card-head"><div><h3>Reservation book</h3><p>Upcoming and recent reservations for this branch.</p></div><button className="industry-button ghost small" onClick={()=>void reservations.refresh()}><RefreshCw size={14}/> Refresh</button></div>
        <div className="industry-order-list">{(reservations.data||[]).map(reservation=><article className="industry-order" key={reservation.id}>
          <div><strong>{reservation.guest_name} · {reservation.party_size} guests</strong><span>{(tables.data||[]).find(table=>table.id===reservation.table_id)?.table_number||'Table'} · {reservation.guest_phone||'No phone'}</span><small>{dateTime(reservation.starts_at)} – {dateTime(reservation.ends_at)}</small>{reservation.notes&&<small>{reservation.notes}</small>}</div>
          <div className="industry-order-end"><span className={'industry-status '+reservation.status}>{reservation.status.replace('_',' ')}</span>
            {admin&&reservation.status==='confirmed'&&<button className="industry-button small" disabled={busy} onClick={()=>void changeReservationStatus(reservation.id,'seated')}>Seat guest</button>}
            {admin&&reservation.status==='seated'&&<button className="industry-button small" disabled={busy} onClick={()=>void changeReservationStatus(reservation.id,'completed')}>Complete</button>}
            {admin&&reservation.status==='confirmed'&&<button className="industry-button small ghost" disabled={busy} onClick={()=>void changeReservationStatus(reservation.id,'cancelled')}>Cancel</button>}
            {admin&&reservation.status==='confirmed'&&<button className="industry-button small ghost" disabled={busy} onClick={()=>void changeReservationStatus(reservation.id,'no_show')}>No show</button>}
          </div></article>)}
          {!reservations.data?.length&&<p className="industry-empty">No reservations yet.</p>}</div>
      </div>
    </div>}
    {mode==='recipes'&&<div className="industry-two-col">
      <div className="industry-card"><h3>Configured recipes</h3><p>Ingredient consumption is posted atomically with the shared invoice when an order is served. Ingredient costs contribute to estimated COGS.</p><div className="industry-list">{(recipes.data||[]).map(recipe=><div className="industry-list-row" key={recipe.id}><div><strong>{menu.data?.find(item=>item.id===recipe.menu_item_id)?.name||'Menu item'}</strong><small>{recipe.lines.map(line=>line.quantity_per_serving+' × '+line.ingredient_name_snapshot).join(' · ')}</small>{recipe.instructions&&<small>{recipe.instructions}</small>}</div><b>{money(recipe.lines.reduce((sum,line)=>{const product=products.data?.find(item=>item.id===line.ingredient_product_id);return sum+line.quantity_per_serving*Number(product?.default_selling_price||0)},0))}<small> ingredient retail value</small></b></div>)}{!recipes.data?.length&&<p className="industry-empty">No recipes configured. Add a recipe to enable ingredient-level depletion.</p>}</div></div>
      {admin&&<form className="industry-card industry-form" onSubmit={saveRecipe}><h3>Create / replace recipe</h3><label>Menu item<select required value={recipeForm.menuItemId} onChange={e=>setRecipeForm({...recipeForm,menuItemId:e.target.value})}><option value="">Choose menu item</option>{(menu.data||[]).filter(item=>item.is_available&&item.inventory_product_id).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label><div className="industry-order-lines"><strong>Ingredients per serving</strong>{recipeForm.lines.map((line,index)=><div className="industry-inline-form" key={index}><label>Ingredient<select required value={line.productId} onChange={e=>setRecipeForm(current=>({...current,lines:current.lines.map((item,i)=>i===index?{...item,productId:e.target.value}:item)}))}><option value="">Choose product</option>{(products.data||[]).filter(item=>item.id!==menu.data?.find(menuItem=>menuItem.id===recipeForm.menuItemId)?.inventory_product_id).map(item=><option key={item.id} value={item.id}>{item.name} · {item.unit}</option>)}</select></label><label>Quantity / serving<input required type="number" min="0.001" step="0.001" value={line.quantity} onChange={e=>setRecipeForm(current=>({...current,lines:current.lines.map((item,i)=>i===index?{...item,quantity:e.target.value}:item)}))}/></label>{recipeForm.lines.length>1&&<button type="button" className="industry-button small ghost" onClick={()=>setRecipeForm(current=>({...current,lines:current.lines.filter((_,i)=>i!==index)}))}>Remove</button>}</div>)}<button type="button" className="industry-button ghost small" onClick={()=>setRecipeForm(current=>({...current,lines:[...current.lines,{productId:'',quantity:'1'}]}))}><Plus size={14}/> Add ingredient</button></div><label>Preparation notes<input value={recipeForm.instructions} onChange={e=>setRecipeForm({...recipeForm,instructions:e.target.value})}/></label><button className="industry-button primary" disabled={busy||!admin}>Save recipe</button></form>}
    </div>}
    {mode==='menu'&&<div className="industry-two-col"><div className="industry-card"><h3>Menu items</h3><div className="industry-list">{(menu.data||[]).map(item=><div className="industry-list-row" key={item.id}><div><strong>{item.name}</strong><small>{item.category} · {item.prep_station} · {item.inventory_product_id?'Stock linked':'No stock link'}</small></div><b>{money(item.price)}</b>{admin&&<button className="industry-button small ghost" onClick={async()=>{try{await industryService.restaurant.setMenuAvailability(organizationId,item.id,!item.is_available);await menu.refresh()}catch(e){setError(e instanceof Error?e.message:'Could not update menu.')}}}>{item.is_available?'Disable':'Enable'}</button>}</div>)}{!menu.data?.length&&<p className="industry-empty">Add your first menu item.</p>}</div></div>{admin&&<form className="industry-card industry-form" onSubmit={createMenu}><h3>Add menu item</h3><label>Item name<input required value={menuForm.name} onChange={e=>setMenuForm({...menuForm,name:e.target.value})}/></label><label>Category<input value={menuForm.category} onChange={e=>setMenuForm({...menuForm,category:e.target.value})}/></label><label>Shared inventory product<select required value={menuForm.productId} onChange={e=>setMenuForm({...menuForm,productId:e.target.value})}><option value="">Choose stock item</option>{(products.data||[]).map(product=><option key={product.id} value={product.id}>{product.name} · {money(product.default_selling_price)}</option>)}</select></label><label>Price (₹)<input readOnly value={money(products.data?.find(product=>product.id===menuForm.productId)?.default_selling_price||0)}/></label><label>Prep station<input value={menuForm.station} onChange={e=>setMenuForm({...menuForm,station:e.target.value})}/></label><button className="industry-button primary" disabled={busy}>Add item</button></form>}</div>}
    {mode==='payments'&&<div className="industry-two-col">
      <form className="industry-card industry-form" onSubmit={recordRestaurantPayment}>
        <h3>Record restaurant payment</h3>
        <p>Record cash, UPI or card receipts against an existing restaurant invoice. Allocations remain unverified until reconciled.</p>
        <label>Outstanding invoice<select required value={paymentForm.saleId} onChange={e=>setPaymentForm({...paymentForm,saleId:e.target.value,amount:''})}><option value="">Choose invoice</option>{(sales.data||[]).filter(sale=>sale.payment_status!=='confirmed'&&sale.payment_status!=='refunded').map(sale=>{const allocated=(sale.payments||[]).filter(p=>p.status!=='refunded').reduce((sum,p)=>sum+Number(p.amount),0);const remaining=Math.max(Number(sale.total)-allocated,0);return remaining>0?<option key={sale.id} value={sale.id}>{sale.invoice_number} · {money(remaining)} due</option>:null})}</select></label>
        <label>Amount (₹)<input required type="number" min="0.01" step="0.01" value={paymentForm.amount} onChange={e=>setPaymentForm({...paymentForm,amount:e.target.value})}/></label>
        <label>Payment method<select value={paymentForm.method} onChange={e=>setPaymentForm({...paymentForm,method:e.target.value as SalePaymentMethod})}>{(['cash','upi','card','bank_transfer','other'] as const).map(method=><option key={method} value={method}>{method.replace('_',' ')}</option>)}</select></label>
        <label>Reference / transaction ID<input value={paymentForm.reference} onChange={e=>setPaymentForm({...paymentForm,reference:e.target.value})}/></label>
        <button className="industry-button primary" disabled={busy||!paymentForm.saleId}>{busy?'Saving…':'Record payment'}</button>
      </form>
      <div className="industry-card"><h3>Restaurant invoices</h3><div className="industry-order-list">{(sales.data||[]).map(sale=>{const allocated=(sale.payments||[]).filter(p=>p.status!=='refunded').reduce((sum,p)=>sum+Number(p.amount),0);const remaining=Math.max(Number(sale.total)-allocated,0);const pending=(sale.payments||[]).filter(p=>p.status==='recorded_unverified');return <article className="industry-order" key={sale.id}><div><strong>{sale.invoice_number}</strong><span>{sale.customer_name_snapshot||'Restaurant guest'}</span><small>Total {money(sale.total)} · Allocated {money(allocated)} · Balance {money(remaining)}</small>{pending.map(payment=><small key={payment.id}>Unverified {money(payment.amount)} · {payment.payment_method}{admin&&<button className="industry-button small" disabled={busy} onClick={()=>void confirmRestaurantPayment(sale.id,payment.id)}>Confirm receipt</button>}</small>)}</div><div className="industry-order-end"><span className={'industry-status '+sale.payment_status}>{sale.payment_status.replace('_',' ')}</span></div></article>})}{!sales.data?.length&&<p className="industry-empty">No restaurant invoices yet. Serve an order to create one.</p>}</div></div>
    </div>}
    {mode==='tables'&&<div className="industry-card"><div className="industry-card-head"><div><h3>Dining tables</h3><p>Availability is updated automatically when dine-in orders are created and served.</p></div></div><div className="industry-table-grid">{(tables.data||[]).map(table=><article key={table.id} className={'industry-table-tile '+table.status}><strong>{table.table_number}</strong><span>{table.seats} seats</span><small>{table.status}</small></article>)}{!tables.data?.length&&<p className="industry-empty">No tables configured yet.</p>}</div>{admin&&<form className="industry-inline-form" onSubmit={createTable}><label>Table number<input required value={tableForm.number} onChange={e=>setTableForm({...tableForm,number:e.target.value})} placeholder="T1"/></label><label>Seats<input type="number" min="1" max="40" value={tableForm.seats} onChange={e=>setTableForm({...tableForm,seats:e.target.value})}/></label><button className="industry-button primary" disabled={busy}><Plus size={15}/> Add table</button></form>}</div>}
  </section>
}

function ClinicWorkspace({ organizationId, storeId, role }: Props) {
  const patients=useLoad<ClinicPatient[]>(()=>industryService.clinic.listPatients(organizationId,storeId),[organizationId,storeId])
  const appointments=useLoad<ClinicAppointment[]>(()=>industryService.clinic.listAppointments(organizationId,storeId),[organizationId,storeId])
  const admin=canManage(role)
  const prescriptions=useLoad<ClinicPrescription[]>(()=>admin?industryService.clinic.listPrescriptions(organizationId,storeId):Promise.resolve([]),[organizationId,storeId,admin])
  const [mode,setMode]=useState<'appointments'|'patients'|'prescriptions'>('appointments')
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('')
  const [patientForm,setPatientForm]=useState({name:'',phone:'',email:'',dob:''})
  const [appointmentForm,setAppointmentForm]=useState({patientId:'',dateTime:'',reason:'General consultation'})
  const [prescriptionForm,setPrescriptionForm]=useState({patientId:'',prescriberName:'',registration:'',medicine:'',strength:'',dosage:'',frequency:'',duration:'',instructions:''})
  const createPatient=async(e:React.FormEvent)=>{e.preventDefault();setBusy(true);setError('');setMessage('');try{await industryService.clinic.createPatient({organizationId,storeId,fullName:patientForm.name,phone:patientForm.phone,email:patientForm.email,dateOfBirth:patientForm.dob});setPatientForm({name:'',phone:'',email:'',dob:''});setMessage('Patient registered.');await patients.refresh()}catch(x){setError(x instanceof Error?x.message:'Could not register patient.')}finally{setBusy(false)}}
  const createAppointment=async(e:React.FormEvent)=>{e.preventDefault();setBusy(true);setError('');setMessage('');try{if(!appointmentForm.patientId)throw new Error('Select a patient.');await industryService.clinic.createAppointment({organizationId,storeId,patientId:appointmentForm.patientId,appointmentAt:new Date(appointmentForm.dateTime).toISOString(),reason:appointmentForm.reason});setMessage('Appointment scheduled.');setAppointmentForm({...appointmentForm,dateTime:''});await appointments.refresh()}catch(x){setError(x instanceof Error?x.message:'Could not schedule appointment.')}finally{setBusy(false)}}
  const changeStatus=async(item:ClinicAppointment,status:string)=>{try{await industryService.clinic.updateAppointmentStatus(organizationId,storeId,item.id,status);await appointments.refresh()}catch(x){setError(x instanceof Error?x.message:'Could not update appointment.')}}
  const createPrescription=async(e:React.FormEvent)=>{e.preventDefault();if(!admin){setError('Only an owner or admin can issue prescriptions in this release.');return}setBusy(true);setError('');setMessage('');try{await industryService.clinic.createPrescription({organizationId,storeId,patientId:prescriptionForm.patientId,prescriberName:prescriptionForm.prescriberName,prescriberRegistration:prescriptionForm.registration,medication:{name:prescriptionForm.medicine,strength:prescriptionForm.strength,dosage:prescriptionForm.dosage,frequency:prescriptionForm.frequency,duration:prescriptionForm.duration},instructions:prescriptionForm.instructions});setMessage('Prescription saved.');setPrescriptionForm({patientId:'',prescriberName:'',registration:'',medicine:'',strength:'',dosage:'',frequency:'',duration:'',instructions:''});await prescriptions.refresh()}catch(x){setError(x instanceof Error?x.message:'Could not save prescription.')}finally{setBusy(false)}}
  return <section className="industry-workspace">
    <PageHeader icon={Stethoscope} eyebrow="DOCTOR & CLINIC" title="Clinic front desk" description="Register patients, schedule appointments and manage today's visit queue." action={<button className="industry-button ghost" onClick={()=>void Promise.all([patients.refresh(),appointments.refresh(),prescriptions.refresh()])}><RefreshCw size={15}/> Refresh</button>}/>
    <div className="industry-privacy-note"><CircleAlert size={16}/> Patient and prescription data are sensitive. Prescription access is restricted to workspace owners/admins in this release; do not enter diagnoses or consultation notes.</div>
    <div className="industry-tabs" role="tablist" aria-label="Clinic sections">{(['appointments','patients',...(admin?['prescriptions' as const]:[])] as const).map(key=><button key={key} role="tab" aria-selected={mode===key} className={mode===key?'active':''} onClick={()=>{setMode(key);setError('');setMessage('')}}>{key==='appointments'?'Appointments & queue':key==='patients'?'Patients':'Prescriptions'}</button>)}</div>
    <Notice error={error||patients.error||appointments.error||prescriptions.error} message={message}/>
    {mode==='appointments'&&<div className="industry-two-col"><form className="industry-card industry-form" onSubmit={createAppointment}><h3><CalendarDays size={17}/> Schedule appointment</h3><label>Patient<select required value={appointmentForm.patientId} onChange={e=>setAppointmentForm({...appointmentForm,patientId:e.target.value})}><option value="">Select patient</option>{(patients.data||[]).map(p=><option key={p.id} value={p.id}>{p.full_name} · {p.phone}</option>)}</select></label><label>Date & time<input required type="datetime-local" min={new Date().toISOString().slice(0,16)} value={appointmentForm.dateTime} onChange={e=>setAppointmentForm({...appointmentForm,dateTime:e.target.value})}/></label><label>Appointment type<select value={appointmentForm.reason} onChange={e=>setAppointmentForm({...appointmentForm,reason:e.target.value})}>{['General consultation','Follow-up','Vaccination','Lab review','Other'].map(value=><option key={value}>{value}</option>)}</select></label><button className="industry-button primary" disabled={busy||!patients.data?.length}>{busy?'Saving…':'Schedule appointment'}</button><button type="button" className="industry-button ghost" onClick={()=>setMode('patients')}>Register a new patient</button></form>
      <div className="industry-card"><div className="industry-card-head"><div><h3><Clock3 size={18}/> Appointment queue</h3><p>Upcoming appointments for this branch.</p></div></div><div className="industry-order-list">{(appointments.data||[]).map(item=><article className="industry-order" key={item.id}><div><strong>{item.patient?.full_name||'Patient'}</strong><span>{item.patient?.phone||'No phone'} · {item.reason||'Consultation'}</span><small>{dateTime(item.appointment_at)}</small></div><div className="industry-order-end"><span className={'industry-status '+item.status}>{item.status.replace('_',' ')}</span>{item.status==='scheduled'&&<button className="industry-button small" onClick={()=>void changeStatus(item,'checked_in')}>Check in</button>}{item.status==='checked_in'&&<button className="industry-button small" onClick={()=>void changeStatus(item,'completed')}>Complete</button>}</div></article>)}{!appointments.data?.length&&<p className="industry-empty">No appointments scheduled yet.</p>}</div></div></div>}
    {mode==='patients'&&<div className="industry-two-col"><form className="industry-card industry-form" onSubmit={createPatient}><h3><Users size={17}/> Register patient</h3><label>Full name<input required value={patientForm.name} onChange={e=>setPatientForm({...patientForm,name:e.target.value})}/></label><label>Phone<input required type="tel" value={patientForm.phone} onChange={e=>setPatientForm({...patientForm,phone:e.target.value})}/></label><label>Email<input type="email" value={patientForm.email} onChange={e=>setPatientForm({...patientForm,email:e.target.value})}/></label><label>Date of birth<input type="date" max={today} value={patientForm.dob} onChange={e=>setPatientForm({...patientForm,dob:e.target.value})}/></label><button className="industry-button primary" disabled={busy}>{busy?'Saving…':'Register patient'}</button></form>
      <div className="industry-card"><h3>Patient directory</h3><div className="industry-list">{(patients.data||[]).map(patient=><div className="industry-list-row" key={patient.id}><div><strong>{patient.full_name}</strong><small>Patient #{patient.patient_number} · {patient.phone}</small></div><span>{patient.date_of_birth||'DOB not recorded'}</span></div>)}{!patients.data?.length&&<p className="industry-empty">No patients registered at this branch.</p>}</div></div></div>}
    {mode==='prescriptions'&&admin&&<div className="industry-two-col"><form className="industry-card industry-form" onSubmit={createPrescription}><h3>Issue prescription</h3><label>Patient<select required value={prescriptionForm.patientId} onChange={e=>setPrescriptionForm({...prescriptionForm,patientId:e.target.value})}><option value="">Select patient</option>{(patients.data||[]).map(p=><option key={p.id} value={p.id}>{p.full_name} · {p.phone}</option>)}</select></label><label>Prescriber name<input required minLength={2} value={prescriptionForm.prescriberName} onChange={e=>setPrescriptionForm({...prescriptionForm,prescriberName:e.target.value})}/></label><label>Medical registration number<input required minLength={3} value={prescriptionForm.registration} onChange={e=>setPrescriptionForm({...prescriptionForm,registration:e.target.value})}/></label><p className="industry-privacy-note">Registration details are recorded for audit context; ShopOS does not verify professional credentials or validate medication decisions.</p><label>Medicine<input required value={prescriptionForm.medicine} onChange={e=>setPrescriptionForm({...prescriptionForm,medicine:e.target.value})}/></label><label>Strength<input required value={prescriptionForm.strength} onChange={e=>setPrescriptionForm({...prescriptionForm,strength:e.target.value})} placeholder="e.g. 500 mg"/></label><label>Dosage<input required value={prescriptionForm.dosage} onChange={e=>setPrescriptionForm({...prescriptionForm,dosage:e.target.value})} placeholder="e.g. 1 tablet"/></label><label>Frequency<input required value={prescriptionForm.frequency} onChange={e=>setPrescriptionForm({...prescriptionForm,frequency:e.target.value})} placeholder="e.g. twice daily"/></label><label>Duration<input required value={prescriptionForm.duration} onChange={e=>setPrescriptionForm({...prescriptionForm,duration:e.target.value})} placeholder="e.g. 5 days"/></label><label>Additional instructions<input value={prescriptionForm.instructions} onChange={e=>setPrescriptionForm({...prescriptionForm,instructions:e.target.value})}/></label><button className="industry-button primary" disabled={busy||!patients.data?.length}>{busy?'Saving…':'Save prescription'}</button></form><div className="industry-card"><h3>Recent prescriptions</h3><div className="industry-list">{(prescriptions.data||[]).map(item=><div className="industry-list-row" key={item.id}><div><strong>{(patients.data||[]).find(p=>p.id===item.patient_id)?.full_name||'Patient'}</strong><small>{item.prescriber_name} · Reg. {item.prescriber_registration} · {dateTime(item.issued_at)}</small><small>{item.medications.map(m=>m.name+' '+m.strength+' · '+m.dosage+' · '+m.frequency+' · '+m.duration).join('; ')}</small></div><span className={'industry-status '+item.status}>{item.status}</span></div>)}{!prescriptions.data?.length&&<p className="industry-empty">No prescriptions recorded.</p>}</div></div></div>}
  </section>
}

export function GroceryWorkspaceScreen(props: Props) { return <GroceryWorkspace {...props}/> }
export function RestaurantWorkspaceScreen(props: Props) { return <RestaurantWorkspace {...props}/> }
export function ClinicWorkspaceScreen(props: Props) { return <ClinicWorkspace {...props}/> }
