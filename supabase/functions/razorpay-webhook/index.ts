import { createClient } from 'npm:@supabase/supabase-js@2'
import { createRazorpayProviderFromEnvironment } from '../_shared/razorpay.ts'
import { jsonResponse, requiredEnv } from '../_shared/http.ts'

type Entity = { id?: string; order_id?: string; payment_id?: string; amount?: number; currency?: string; status?: string; method?: string; created_at?: number }

Deno.serve(async request => {
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405)
  const signature = request.headers.get('x-razorpay-signature') ?? ''
  const eventId = request.headers.get('x-razorpay-event-id') ?? ''
  if (!signature || !eventId) return jsonResponse({ error: 'Signed Razorpay event headers are required' }, 400)

  try {
    const rawBody = await request.text()
    const provider = createRazorpayProviderFromEnvironment(name => Deno.env.get(name))
    if (!await provider.verifyWebhookSignature(rawBody, signature)) return jsonResponse({ error: 'Webhook signature is invalid' }, 401)
    const body = JSON.parse(rawBody) as {
      event?: string
      payload?: { payment?: { entity?: Entity }; refund?: { entity?: Entity } }
    }
    const eventType = typeof body.event === 'string' ? body.event : ''
    if (!eventType) return jsonResponse({ error: 'Webhook event type is missing' }, 400)
    const serviceClient = createClient(requiredEnv('SUPABASE_URL'), requiredEnv('SUPABASE_SERVICE_ROLE_KEY'))

    if (eventType === 'refund.processed' || eventType === 'refund.failed') {
      const refund = body.payload?.refund?.entity
      if (!refund?.id || !refund.payment_id || typeof refund.amount !== 'number' || !refund.status) return jsonResponse({ error: 'Refund event payload is invalid' }, 400)
      const { data, error } = await serviceClient.rpc('process_razorpay_refund_webhook', {
        p_event_id: eventId, p_event_type: eventType, p_refund_id: refund.id,
        p_payment_id: refund.payment_id, p_amount_paise: refund.amount, p_status: refund.status,
      })
      if (error) return jsonResponse({ error: 'Refund event could not be processed' }, 500)
      return jsonResponse(data)
    }

    const payment = body.payload?.payment?.entity
    const supportedEvent = eventType === 'payment.captured' || eventType === 'payment.failed'
    if (supportedEvent && (!payment?.id || !payment.order_id || typeof payment.amount !== 'number' || !payment.currency || !payment.status)) {
      return jsonResponse({ error: 'Payment event payload is invalid' }, 400)
    }
    const { data, error } = await serviceClient.rpc('process_razorpay_webhook', {
      p_event_id: eventId,
      p_event_type: eventType,
      p_order_id: payment?.order_id ?? null,
      p_payment_id: payment?.id ?? null,
      p_amount_paise: payment?.amount ?? 0,
      p_currency: payment?.currency ?? 'INR',
      p_payment_status: payment?.status ?? 'unknown',
      p_method: payment?.method ?? 'other',
      p_captured_at: payment?.created_at ? new Date(payment.created_at * 1000).toISOString() : null,
      p_payload_summary: payment ? { id: payment.id, order_id: payment.order_id, status: payment.status, method: payment.method } : {},
    })
    if (error) return jsonResponse({ error: 'Payment event could not be processed' }, 500)
    return jsonResponse(data)
  } catch {
    return jsonResponse({ error: 'Webhook could not be verified or processed' }, 400)
  }
})
