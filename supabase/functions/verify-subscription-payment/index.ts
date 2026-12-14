import { createClient } from 'npm:@supabase/supabase-js@2'
import { createRazorpayProviderFromEnvironment } from '../_shared/razorpay.ts'
import { corsHeaders, jsonResponse, requiredEnv } from '../_shared/http.ts'

Deno.serve(async request => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405)
  const authorization = request.headers.get('Authorization')
  if (!authorization?.startsWith('Bearer ')) return jsonResponse({ error: 'Authentication required' }, 401)

  try {
    const input = await request.json() as Record<string, unknown>
    const organizationId = typeof input.organization_id === 'string' ? input.organization_id : ''
    const attemptId = typeof input.attempt_id === 'string' ? input.attempt_id : ''
    const paymentId = typeof input.razorpay_payment_id === 'string' ? input.razorpay_payment_id : ''
    const callbackOrderId = typeof input.razorpay_order_id === 'string' ? input.razorpay_order_id : ''
    const signature = typeof input.razorpay_signature === 'string' ? input.razorpay_signature : ''
    if (!organizationId || !attemptId || !paymentId || !callbackOrderId || !signature) return jsonResponse({ error: 'Payment confirmation is incomplete' }, 400)

    const supabaseUrl = requiredEnv('SUPABASE_URL')
    const anonKey = requiredEnv('SUPABASE_ANON_KEY')
    const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authorization } } })
    const { data: userResult, error: authError } = await userClient.auth.getUser()
    if (authError || !userResult.user) return jsonResponse({ error: 'Authentication is invalid or expired' }, 401)
    const { data: attempt, error: attemptError } = await userClient.from('subscription_payment_attempts')
      .select('id,organization_id,provider_order_id,provider_receipt,amount_paise,currency,status,invoice_id')
      .eq('id', attemptId).eq('organization_id', organizationId).maybeSingle()
    if (attemptError || !attempt) return jsonResponse({ error: 'Payment attempt was not found for this workspace' }, 404)
    if (attempt.provider_order_id !== callbackOrderId) return jsonResponse({ error: 'Payment order does not match this workspace attempt' }, 400)
    if (attempt.status === 'paid') return jsonResponse({ status: 'paid', duplicate: true })
    if (!['created', 'authorized'].includes(attempt.status)) return jsonResponse({ error: 'Payment attempt is not awaiting confirmation' }, 409)

    const provider = createRazorpayProviderFromEnvironment(name => Deno.env.get(name))
    const signatureValid = await provider.verifyCheckoutSignature({ trustedOrderId: attempt.provider_order_id, paymentId, signature })
    if (!signatureValid) return jsonResponse({ error: 'Payment signature could not be verified' }, 400)

    const [order, payment] = await Promise.all([provider.getOrder(attempt.provider_order_id), provider.getPayment(paymentId)])
    if (order.id !== attempt.provider_order_id || order.receipt !== attempt.provider_receipt || order.amount !== attempt.amount_paise
      || order.currency !== attempt.currency || payment.order_id !== attempt.provider_order_id
      || payment.amount !== attempt.amount_paise || payment.currency !== attempt.currency) {
      return jsonResponse({ error: 'Payment details do not match the stored invoice' }, 400)
    }
    if (payment.status !== 'captured') return jsonResponse({ status: payment.status, message: 'Payment is not captured yet; access changes after provider confirmation.' }, 202)

    const serviceClient = createClient(supabaseUrl, requiredEnv('SUPABASE_SERVICE_ROLE_KEY'))
    const { data, error } = await serviceClient.rpc('record_razorpay_payment', {
      p_attempt_id: attempt.id,
      p_order_id: attempt.provider_order_id,
      p_payment_id: payment.id,
      p_amount_paise: payment.amount,
      p_currency: payment.currency,
      p_payment_status: payment.status,
      p_method: payment.method,
      p_captured_at: new Date(payment.created_at * 1000).toISOString(),
      p_provider_snapshot: { id: payment.id, order_id: payment.order_id, status: payment.status, method: payment.method, captured: true },
    })
    if (error) return jsonResponse({ error: 'Captured payment could not be recorded; it will be reconciled from the signed webhook' }, 503)
    return jsonResponse(data)
  } catch {
    return jsonResponse({ error: 'Payment verification could not be completed' }, 503)
  }
})
