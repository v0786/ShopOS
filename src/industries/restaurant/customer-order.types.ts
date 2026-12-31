// P09 RQR-01 — Customer order types for QR customer ordering.
//
// Guest-facing order domain types layered on shared E06–E08 (sales/payments)
// and the QR customer ordering schema (dining/guest sessions, customer orders).

export interface CustomerOrderItem {
  productId: string
  productName: string
  quantity: number
  unitPrice: number // paise
  totalPrice: number // paise
  modifierSelections: Record<string, string[]>
  specialInstructions?: string
}

export interface CustomerOrder {
  id: string
  organizationId: string
  storeId: string
  diningSessionId: string
  guestSessionId: string
  restaurantTableId: string
  saleId: string
  customerName: string
  customerPhone: string | null
  paymentMethod: 'cash' | 'upi'
  paymentStatus: 'recorded_unverified' | 'confirmed' | 'partially_refunded' | 'refunded'
  kitchenStatus: 'pending' | 'confirmed' | 'preparing' | 'ready' | 'served' | 'cancelled'
  total: number // paise
  idempotencyKey: string
  placedAt: string
  confirmedAt: string | null
  items: CustomerOrderItem[]
}

export interface PlaceCustomerOrderRequest {
  guestToken: string
  customerName: string
  customerPhone: string | null
  paymentMethod: 'cash' | 'upi'
  items: Array<{
    productId: string
    quantity: number
    modifierSelections?: Record<string, string[]>
    specialInstructions?: string
  }>
  idempotencyKey?: string
}

export interface PlaceCustomerOrderResult {
  ok: boolean
  error?: string
  orderId?: string
  saleId?: string
  tableNumber?: string
  total?: number
  paymentMethod?: 'cash' | 'upi'
  kitchenStatus?: string
}

export interface ConfirmCustomerOrderRequest {
  orderId: string
  actorId: string
}

export interface ConfirmCustomerOrderResult {
  ok: boolean
  error?: string
  orderId?: string
  kitchenStatus?: string
}
