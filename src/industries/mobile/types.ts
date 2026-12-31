export interface MobileScope {
  organizationId: string
  storeId: string
}

export const ACCESSORY_TYPES = [
  'charger', 'cable', 'earphone', 'headphone', 'case', 'screen-guard', 'power-bank', 'spare-part', 'other',
] as const
export type AccessoryType = typeof ACCESSORY_TYPES[number]
export type Tracking = 'imei' | 'serial' | 'none'
export type Disposition = 'restock' | 'damaged' | 'write_off'
export interface MobileProductInput {
  name: string
  brand: string
  model: string
  variant?: string
  sku?: string | null
  barcode?: string | null
  tracking: Tracking
  accessoryType?: AccessoryType | null
  warrantyMonths: number
  sellingPrice: string
  gstRate?: string | null
  hsn?: string
}

/** Product projection returned by get_mobile_workspace (decimal strings preserved). */
export interface MobileProduct {
  id: string
  name: string
  sku: string | null
  barcode: string | null
  brand: string
  model: string
  variant: string | null
  stockQty: number
  sellingPrice: string
  imeiRequired: boolean
  serialRequired: boolean
  warrantyMonths: number
  accessoryType: AccessoryType | null
}

export interface MobileUnit {
  id: string
  productId: string
  productName: string
  imei: string | null
  serialNumber: string | null
  status: 'in_stock' | 'sold' | 'returned' | 'written_off'
  costBasis: string
}

export interface MobileHistory {
  saleId: string
  saleLineId: string
  invoiceNumber: string
  customerId: string | null
  customerName: string
  productName: string
  unitId: string | null
  imei: string | null
  serialNumber: string | null
  soldOn: string
  warrantyMonths: number
  expiresOn: string | null
  quantity: number
  amount: string
  returned: boolean
  creditNoteNumber: string | null
  paymentStatus: string
  cash: boolean
}

export interface MobileInvoice {
  saleId: string
  invoiceNumber: string
  soldOn: string
  customerName: string
  paymentStatus: string
  taxableSubtotal: string
  taxTotal: string
  total: string
  lines: (MobileHistory & { unitPrice: string; taxAmount: string; hsn: string })[]
}

export interface MobileBoard {
  products: MobileProduct[]
  units: MobileUnit[]
  history: MobileHistory[]
  suppliers: { id: string; name: string }[]
  customers: { id: string; name: string; stateCode: string }[]
  taxEnabled: boolean
  priceTaxMode: 'inclusive' | 'exclusive'
  stateCode: string
  canManage: boolean
  canPurchase: boolean
  canSell: boolean
  canCrm: boolean
  report: null | {
    grossSales: string
    netSales: string
    netTax: string
    returnsTotal: string
    refundsTotal: string
    stockValue: string
    supplierDues: string
  }
  hasMore: boolean
}

export interface MobileReceiptLine {
  productId: string
  quantity: number
  unitCost: string
  imei?: string | null
  serialNumber?: string | null
}

export interface MobileSaleLine {
  productId: string
  quantity: number
  unitId?: string | null
}

export type MobileCommand =
  | ({ action: 'product' } & MobileProductInput)
  | { action: 'supplier'; name: string }
  | { action: 'customer'; name: string; phone?: string }
  | { action: 'purchase'; supplierId: string; invoiceNumber: string; invoiceDate: string; lines: MobileReceiptLine[] }
  | { action: 'sale'; customerId?: string | null; lines: MobileSaleLine[]; cash: string; interState?: boolean }
  | { action: 'confirm'; saleId: string }
  | { action: 'return'; saleId: string; saleLineId: string; disposition: Disposition; reason: string }

export type MobileResult = { duplicate: boolean } & (
  | { action: 'product'; productId: string }
  | { action: 'supplier'; supplierId: string }
  | { action: 'customer'; customerId: string }
  | { action: 'purchase'; receiptId: string; purchaseOrderId: string; total: string }
  | { action: 'sale' | 'confirm'; saleId: string; invoiceNumber: string; total: string; paymentStatus: string }
  | { action: 'return'; returnId: string; creditNoteNumber: string; refund: string }
)

export const MOBILE_UNITS = [
  { id: 'imei', label: 'IMEI', tracking: 'imei' as const },
  { id: 'serial', label: 'Serial', tracking: 'serial' as const },
  { id: 'none', label: 'Piece', tracking: 'none' as const },
] as const

export interface MobileBatch {
  id: string
  productId: string
  productName: string
  imei: string | null
  serialNumber: string | null
  status: 'in_stock' | 'sold' | 'returned' | 'written_off'
  costBasis: number
}

export type MobileStockReceiptLine = MobileReceiptLine

export interface MobileStockReceipt {
  supplierId: string
  invoiceNumber: string
  invoiceDate: string
  lines: MobileReceiptLine[]
}

export function isMobileUnit(value: unknown): value is MobileUnit {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as MobileUnit).id === 'string' &&
    typeof (value as MobileUnit).productId === 'string' &&
    typeof (value as MobileUnit).status === 'string'
  )
}

export function validateMobileSerial(serial: string | null): boolean {
  if (serial == null) return true
  const s = String(serial).trim()
  return s.length >= 1 && s.length <= 100
}

export function validateMobileUnit(unit: MobileBatch): { ok: true } | { ok: false; error: string } {
  if (!unit.productId) return { ok: false, error: 'Product is required' }
  if ((unit.imei == null && unit.serialNumber == null) || (unit.imei !== null && unit.serialNumber !== null))
    return { ok: false, error: 'Exactly one of IMEI or serial is required' }
  if (unit.imei !== null && !/^\d{15}$/.test(unit.imei))
    return { ok: false, error: 'IMEI must be exactly 15 digits' }
  return { ok: true }
}

export function defaultMobileProductOverrides(): Partial<MobileProductInput> {
  return {
    tracking: 'none',
    warrantyMonths: 12,
    sellingPrice: '0',
  }
}
