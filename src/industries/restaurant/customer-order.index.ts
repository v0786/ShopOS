// P09 RQR-01 — Customer order module public API.
export type {
  CustomerOrder,
  CustomerOrderItem,
  PlaceCustomerOrderRequest,
  PlaceCustomerOrderResult,
  ConfirmCustomerOrderRequest,
  ConfirmCustomerOrderResult,
} from './customer-order.types'
export {
  placeCustomerOrder,
  confirmCustomerOrder,
  getCustomerOrder,
  getOrdersForTable,
  getOrdersForKitchen,
} from './customer-order.service'
