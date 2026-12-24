// P07 — Grocery & Kirana industry module public API.
export {
  GROCERY_UNITS,
  type GroceryUnit,
  type GroceryProduct,
  type GroceryBatch,
  type GroceryStockReceiptLine,
  formatGroceryQty,
  isGroceryUnit,
  defaultGroceryProductOverrides,
} from './types'
export {
  receiveGroceryStock,
  getGroceryExpiringBatches,
  validateGroceryUnit,
} from './service'
export {
  createGroceryProduct,
  listGroceryProducts,
  getGroceryStock,
  receiveGroceryStock as receiveGroceryStockSupabase,
  getGroceryExpiringBatches as getGroceryExpiringBatchesSupabase,
} from './service.supabase'
export {
  lookupProductByBarcode,
  lookupProductBySku,
  searchProducts,
  getProductStock,
  postGrocerySale,
  getGroceryInvoiceSnapshot,
  calculateLineTotals,
  QUICK_TENDER_AMOUNTS,
  TENDER_METHOD_LABELS,
  type TenderMethod,
} from './pos.service'
export {
  postGrocerySaleReturn,
  recordGrocerySaleRefund,
  getSaleForReturn,
  getPurchaseOrderForReturn,
  postGroceryPurchaseReturn,
  getExpiringBatchesReport,
  getLowStockReport,
  getSalesReport,
  getCollectionsReport,
  getSupplierLedger,
} from './returns.service'
export {
  GroceryCatalogue,
  GroceryUnitPicker,
  GroceryAddProduct,
  GroceryStockReceipt,
  GroceryExpiryAlerts,
  type GroceryProductRow,
  type GroceryReceiptPayload,
} from './components'
export {
  GroceryPos,
  type PosCartItem,
  type PosCart,
  type PosSaleResult,
} from './pos.components'
export {
  GroceryReturns,
  type ReturnLineItem,
  type SalePayment,
  type SaleForReturn,
} from './returns.components'
