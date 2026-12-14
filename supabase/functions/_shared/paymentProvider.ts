export type ProviderOrder = { id: string; amount: number; currency: string; receipt: string; status: string }
export type ProviderPayment = { id: string; order_id: string; amount: number; currency: string; status: string; method: string; created_at: number }
export type ProviderRefund = { id: string; amount: number; status: string; payment_id: string }

export interface PaymentProvider {
  createOrder(input: { amountPaise: number; currency: string; receipt: string; notes: Record<string, string> }): Promise<ProviderOrder>
  getOrder(orderId: string): Promise<ProviderOrder>
  getOrdersByReceipt(receipt: string): Promise<ProviderOrder[]>
  getPayment(paymentId: string): Promise<ProviderPayment>
  refund(input: { paymentId: string; amountPaise: number; idempotencyKey: string; notes: Record<string, string> }): Promise<ProviderRefund>
  verifyCheckoutSignature(input: { trustedOrderId: string; paymentId: string; signature: string }): Promise<boolean>
  verifyWebhookSignature(rawBody: string, signature: string): Promise<boolean>
}
