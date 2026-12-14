import { describe, expect, it, vi } from 'vitest'
import { RazorpayProvider } from '../../../supabase/functions/_shared/razorpay'

async function signature(secret: string, value: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const digest = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(value))
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('')
}

describe('Razorpay payment provider adapter', () => {
  it('verifies checkout signatures only against the trusted order id', async () => {
    const provider = new RazorpayProvider({ keyId: 'key_test_public', keySecret: 'server-only-secret', webhookSecret: 'webhook-only-secret' })
    const signed = await signature('server-only-secret', 'order_stored|pay_123456')
    await expect(provider.verifyCheckoutSignature({ trustedOrderId: 'order_stored', paymentId: 'pay_123456', signature: signed })).resolves.toBe(true)
    await expect(provider.verifyCheckoutSignature({ trustedOrderId: 'order_from_browser', paymentId: 'pay_123456', signature: signed })).resolves.toBe(false)
  })

  it('verifies webhook signatures over the exact raw request bytes as text', async () => {
    const provider = new RazorpayProvider({ keyId: 'key_test_public', keySecret: 'server-only-secret', webhookSecret: 'webhook-only-secret' })
    const raw = '{ "event": "payment.captured", "data": {"id":"pay_123"} }\n'
    const signed = await signature('webhook-only-secret', raw)
    await expect(provider.verifyWebhookSignature(raw, signed)).resolves.toBe(true)
    await expect(provider.verifyWebhookSignature(JSON.stringify(JSON.parse(raw)), signed)).resolves.toBe(false)
  })

  it('sends paise orders and uses Razorpay refund idempotency header', async () => {
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 'order_123456', amount: 706584, currency: 'INR', receipt: 'UOS123', status: 'created' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 'rfnd_123456', amount: 20000, status: 'pending', payment_id: 'pay_123456' }), { status: 200 }))
    const provider = new RazorpayProvider({ keyId: 'key_test_public', keySecret: 'server-only-secret', webhookSecret: 'webhook-only-secret' }, fetcher)
    await provider.createOrder({ amountPaise: 706584, currency: 'INR', receipt: 'UOS123', notes: { invoice_id: 'invoice-1' } })
    await provider.refund({ paymentId: 'pay_123456', amountPaise: 20000, idempotencyKey: 'refund-1234567890', notes: { support_case: 'case-1' } })
    expect(fetcher.mock.calls[0][1]?.body).toContain('706584')
    expect(new Headers(fetcher.mock.calls[1][1]?.headers).get('X-Refund-Idempotency')).toBe('refund-1234567890')
    expect(new Headers(fetcher.mock.calls[1][1]?.headers).get('Authorization')).toBe(`Basic ${btoa('key_test_public:server-only-secret')}`)
  })
})
