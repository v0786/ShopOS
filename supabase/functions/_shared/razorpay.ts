import type { PaymentProvider, ProviderOrder, ProviderPayment, ProviderRefund } from './paymentProvider.ts'

export type RazorpayConfig = { keyId: string; keySecret: string; webhookSecret: string; apiBaseUrl?: string }

async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const digest = await crypto.subtle.sign('HMAC', key, encoder.encode(message))
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('')
}

function constantTimeHexEqual(left: string, right: string): boolean {
  if (!/^[0-9a-f]+$/i.test(left) || !/^[0-9a-f]+$/i.test(right) || left.length !== right.length) return false
  let mismatch = 0
  for (let index = 0; index < left.length; index += 1) mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index)
  return mismatch === 0
}

async function digestMatches(secret: string, message: string, received: string): Promise<boolean> {
  return constantTimeHexEqual(await hmacSha256Hex(secret, message), received)
}

export class RazorpayProvider implements PaymentProvider {
  private readonly apiBaseUrl: string
  private readonly config: RazorpayConfig
  private readonly fetcher: typeof fetch

  constructor(config: RazorpayConfig, fetcher: typeof fetch = fetch) {
    this.config = config
    this.fetcher = fetcher
    this.apiBaseUrl = config.apiBaseUrl ?? 'https://api.razorpay.com/v1'
  }

  async createOrder(input: { amountPaise: number; currency: string; receipt: string; notes: Record<string, string> }): Promise<ProviderOrder> {
    return await this.request<ProviderOrder>('/orders', {
      method: 'POST',
      body: JSON.stringify({ amount: input.amountPaise, currency: input.currency, receipt: input.receipt, notes: input.notes, partial_payment: false }),
    })
  }

  async getOrder(orderId: string): Promise<ProviderOrder> {
    return await this.request<ProviderOrder>(`/orders/${encodeURIComponent(orderId)}`)
  }

  async getOrdersByReceipt(receipt: string): Promise<ProviderOrder[]> {
    const response = await this.request<{ items?: ProviderOrder[] }>(`/orders?receipt=${encodeURIComponent(receipt)}&count=100`)
    return response.items ?? []
  }

  async getPayment(paymentId: string): Promise<ProviderPayment> {
    return await this.request<ProviderPayment>(`/payments/${encodeURIComponent(paymentId)}`)
  }

  async refund(input: { paymentId: string; amountPaise: number; idempotencyKey: string; notes: Record<string, string> }): Promise<ProviderRefund> {
    return await this.request<ProviderRefund>(`/payments/${encodeURIComponent(input.paymentId)}/refund`, {
      method: 'POST',
      headers: { 'X-Refund-Idempotency': input.idempotencyKey },
      body: JSON.stringify({ amount: input.amountPaise, notes: input.notes }),
    })
  }

  async verifyCheckoutSignature(input: { trustedOrderId: string; paymentId: string; signature: string }): Promise<boolean> {
    if (!input.trustedOrderId || !input.paymentId || !input.signature) return false
    return await digestMatches(this.config.keySecret, `${input.trustedOrderId}|${input.paymentId}`, input.signature)
  }

  async verifyWebhookSignature(rawBody: string, signature: string): Promise<boolean> {
    if (!rawBody || !signature) return false
    return await digestMatches(this.config.webhookSecret, rawBody, signature)
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const credentials = btoa(`${this.config.keyId}:${this.config.keySecret}`)
    const response = await this.fetcher(`${this.apiBaseUrl}${path}`, {
      ...init,
      signal: init.signal ?? AbortSignal.timeout(12_000),
      headers: {
        Authorization: `Basic ${credentials}`,
        'Content-Type': 'application/json',
        ...init.headers,
      },
    })
    const body = await response.json().catch(() => ({})) as { error?: { description?: string; code?: string } } & T
    if (!response.ok) {
      const error = new Error(body.error?.description ?? `Razorpay request failed (${response.status})`)
      Object.assign(error, { status: response.status, code: body.error?.code })
      throw error
    }
    return body
  }
}

export function createRazorpayProviderFromEnvironment(environment: (key: string) => string | undefined) {
  const keyId = environment('RAZORPAY_KEY_ID')
  const keySecret = environment('RAZORPAY_KEY_SECRET')
  const webhookSecret = environment('RAZORPAY_WEBHOOK_SECRET')
  if (!keyId || !keySecret || !webhookSecret) throw new Error('Razorpay server credentials are not configured')
  return new RazorpayProvider({ keyId, keySecret, webhookSecret })
}
