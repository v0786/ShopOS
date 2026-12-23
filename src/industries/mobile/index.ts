// P08 — Mobile & Electronics industry module public API.
export {
  MOBILE_UNITS,
  type MobileUnit,
  type MobileProduct,
  type MobileBatch,
  type MobileStockReceiptLine,
  type MobileStockReceipt,
  ACCESSORY_TYPES,
  type AccessoryType,
  isMobileUnit,
  validateMobileSerial,
  validateMobileUnit,
  defaultMobileProductOverrides,
} from './types'
export {
  receiveMobileStock,
  getMobileSerialStock,
} from './service'
export {
  MobileCatalogue,
  MobileAddProduct,
  MobileSerialStock,
  MobileWarrantyAlerts,
  type MobileProductRow,
} from './components'
export { MobileRoute } from './route'