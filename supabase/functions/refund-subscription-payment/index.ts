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
    const paymentId = typeof input.payment_id === 'string' ? input.payment_id : ''
    const amountPaise = Number(input.amount_paise)
    const reason = typeof input.reason === 'string' ? input.reason.trim() : ''
    const idempotencyKey = typeof input.idempotency_key === 'string' ? input.idempotency_key : ''
    if (!paymentId || !Number.isSafeInteger(amountPaise) || amountPaise <= 0 || reason.length < 3 || reason.length > 500
      || !/^[A-Za-z0-9_-]{10,128}$/.test(idempotencyKey)) return jsonResponse({ error: 'Refund request is invalid' }, 400)

    const supabaseUrl = requiredEnv('SUPABASE_URL')
    const userClient = createClient(supabaseUrl, requiredEnv('SUPABASE_ANON_KEY'), { global: { headers: { Authorization: authorization } } })
    const { data: userResult, error: authError } = await userClient.auth.getUser()
    if (authError || !userResult.user) return jsonResponse({ error: 'Authentication is invalid or expired' }, 401)
    const { data: refundRequest, error: requestError } = await userClient.rpc('request_subscription_refund', {
      p_payment_id: paymentId, p_amount_paise: amountPaise, p_reason: reason, p_idempotency_key: idempotencyKey,
    })
    if (requestError) return jsonResponse({ error: 'Refund request could not be accepted' }, requestError.code === '42501' ? 403 : 400)
    const refund = refundRequest as { refund_id: string; status: string; provider_payment_id: string; amount_paise: number }
    if (refund.status === 'processed') return jsonResponse(refund)

    const provider = createRazorpayProviderFromEnvironment(name => Deno.env.get(name))
    const response = await provider.refund({
      paymentId: refund.provider_payment_id,
      amountPaise: refund.amount_paise,
      idempotencyKey,
      notes: { subscription_refund_id: refund.refund_id },
    })
    const serviceClient = createClient(supabaseUrl, requiredEnv('SUPABASE_SERVICE_ROLE_KEY'))
    const { error: recordError } = await serviceClient.rpc('record_razorpay_refund_created', {
      p_refund_id: refund.refund_id, p_provider_refund_id: response.id, p_status: response.status,
    })
    if (recordError) return jsonResponse({ error: 'Refund was requested from the provider but could not be linked to the billing record' }, 503)
    return jsonResponse({ refund_id: refund.refund_id, provider_refund_id: response.id, status: response.status })
  } catch {
    return jsonResponse({ error: 'Refund request could not be completed; retry with the same idempotency key' }, 503)
  }
})
