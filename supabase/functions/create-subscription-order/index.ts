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
    const planId = typeof input.plan_id === 'string' ? input.plan_id : ''
    const billingInterval = input.billing_interval === 'monthly' ? 'monthly' : 'annual'
    const idempotencyKey = typeof input.idempotency_key === 'string' ? input.idempotency_key : ''
    const promotionCode = typeof input.promotion_code === 'string' ? input.promotion_code.trim().toUpperCase() : ''
    const resumeAttemptId = typeof input.attempt_id === 'string' ? input.attempt_id : ''
    if (!/^[0-9a-f-]{36}$/i.test(organizationId) || (!resumeAttemptId && !/^[a-z][a-z0-9_]{1,39}$/.test(planId))
      || (!resumeAttemptId && !/^[A-Za-z0-9_-]{8,128}$/.test(idempotencyKey))
      || (resumeAttemptId && !/^[0-9a-f-]{36}$/i.test(resumeAttemptId))) return jsonResponse({ error: 'Checkout request is invalid' }, 400)

    const supabaseUrl = requiredEnv('SUPABASE_URL')
    const anonKey = requiredEnv('SUPABASE_ANON_KEY')
    const serviceRoleKey = requiredEnv('SUPABASE_SERVICE_ROLE_KEY')
    const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authorization } } })
    const { data: userResult, error: authError } = await userClient.auth.getUser()
    if (authError || !userResult.user) return jsonResponse({ error: 'Authentication is invalid or expired' }, 401)

    let details: { attempt_id: string; invoice_id: string; status: string; provider_order_id?: string; amount_paise: number; currency: string; receipt?: string; plan_id?: string }
    if (resumeAttemptId) {
      const { data: attempt, error: attemptError } = await userClient.from('subscription_payment_attempts')
        .select('id,organization_id,invoice_id,plan_id,status,provider_order_id,amount_paise,currency,provider_receipt')
        .eq('id', resumeAttemptId).eq('organization_id', organizationId).maybeSingle()
      if (attemptError || !attempt) return jsonResponse({ error: 'Pending checkout was not found for this workspace' }, 404)
      details = { attempt_id: attempt.id, invoice_id: attempt.invoice_id, plan_id: attempt.plan_id, status: attempt.status,
        provider_order_id: attempt.provider_order_id ?? undefined, amount_paise: attempt.amount_paise, currency: attempt.currency, receipt: attempt.provider_receipt }
    } else {
      const { data: checkout, error: checkoutError } = await userClient.rpc('start_subscription_checkout', {
        p_organization_id: organizationId, p_plan_id: planId, p_billing_interval: billingInterval, p_idempotency_key: idempotencyKey,
      })
      if (checkoutError) return jsonResponse({ error: checkoutError.message }, checkoutError.code === '42501' ? 403 : 400)
      details = checkout as typeof details
    }
    if (details.status === 'paid') return jsonResponse({ error: 'This checkout request has already been paid' }, 409)
    if (promotionCode) {
      const { data: promotion, error: promotionError } = await userClient.rpc('apply_subscription_promotion', {
        p_attempt_id: details.attempt_id, p_code: promotionCode,
      })
      if (promotionError) return jsonResponse({ error: promotionError.message }, promotionError.code === '42501' ? 403 : 400)
      details.amount_paise = Number((promotion as { amount_paise: number }).amount_paise)
    }
    const provider = createRazorpayProviderFromEnvironment(name => Deno.env.get(name))
    const serviceClient = createClient(supabaseUrl, serviceRoleKey)

    if (details.provider_order_id) {
      return jsonResponse({ attempt_id: details.attempt_id, invoice_id: details.invoice_id,
        order_id: details.provider_order_id, amount: details.amount_paise, currency: details.currency,
        key_id: requiredEnv('RAZORPAY_KEY_ID') })
    }
    if (!['creating_order','creation_unknown'].includes(details.status)) return jsonResponse({ error: 'Checkout cannot be resumed in its current state' }, 409)

    const receipt = details.receipt ?? `UOS${details.attempt_id.replaceAll('-', '')}`
    if (details.status === 'creating_order' || details.status === 'creation_unknown') {
      const matches = (await provider.getOrdersByReceipt(receipt)).filter(order => order.receipt === receipt)
      if (matches.length > 1) return jsonResponse({ error: 'Multiple provider orders share this receipt; billing support must reconcile them.' }, 409)
      const recovered = matches[0]
      if (recovered) {
        if (recovered.amount !== details.amount_paise || recovered.currency !== details.currency) return jsonResponse({ error: 'Recovered order does not match its invoice; billing support must review it.' }, 409)
        const { error: bindError } = await serviceClient.rpc('mark_razorpay_order_created', { p_attempt_id: details.attempt_id, p_order_id: recovered.id })
        if (bindError) return jsonResponse({ error: 'Provider order was found but could not be linked.' }, 503)
        return jsonResponse({ attempt_id: details.attempt_id, invoice_id: details.invoice_id, order_id: recovered.id,
          amount: recovered.amount, currency: recovered.currency, key_id: requiredEnv('RAZORPAY_KEY_ID') })
      }
    }
    const { data: claimed, error: claimError } = await serviceClient.rpc('claim_razorpay_order_creation', { p_attempt_id: details.attempt_id })
    if (claimError) return jsonResponse({ error: 'Checkout could not be safely claimed; retry shortly.' }, 503)
    if (!claimed) return jsonResponse({ error: 'Checkout order creation is already in progress. Retry shortly or resume the pending checkout.' }, 409)

    try {
      const order = await provider.createOrder({
        amountPaise: details.amount_paise,
        currency: details.currency,
        receipt,
        notes: { attempt_id: details.attempt_id, invoice_id: details.invoice_id, organization_id: organizationId, plan_id: details.plan_id ?? planId },
      })
      if (order.amount !== details.amount_paise || order.currency !== details.currency || order.receipt !== receipt) {
        await serviceClient.rpc('mark_razorpay_order_failure', { p_attempt_id: details.attempt_id, p_unknown: true, p_code: 'provider_response_mismatch' })
        return jsonResponse({ error: 'Payment order could not be confirmed; contact billing support before retrying' }, 502)
      }
      const { error: bindError } = await serviceClient.rpc('mark_razorpay_order_created', { p_attempt_id: details.attempt_id, p_order_id: order.id })
      if (bindError) return jsonResponse({ error: 'Payment order was created but could not be linked; contact billing support' }, 503)
      return jsonResponse({ attempt_id: details.attempt_id, invoice_id: details.invoice_id,
        order_id: order.id, amount: order.amount, currency: order.currency, key_id: requiredEnv('RAZORPAY_KEY_ID') })
    } catch (providerError) {
      const status = Number((providerError as { status?: number }).status ?? 500)
      const errorMessage = String((providerError as { message?: string }).message ?? '')
      const duplicateReceipt = /receipt/i.test(errorMessage) && /(already|duplicate|unique|exist|used)/i.test(errorMessage)
      const definitelyRejected = status >= 400 && status < 500 && !duplicateReceipt
      if (!definitelyRejected) {
        try {
          const matches = (await provider.getOrdersByReceipt(receipt)).filter(order => order.receipt === receipt)
          if (matches.length === 1 && matches[0].amount === details.amount_paise && matches[0].currency === details.currency) {
            const { error: bindError } = await serviceClient.rpc('mark_razorpay_order_created', { p_attempt_id: details.attempt_id, p_order_id: matches[0].id })
            if (!bindError) return jsonResponse({ attempt_id: details.attempt_id, invoice_id: details.invoice_id,
              order_id: matches[0].id, amount: matches[0].amount, currency: matches[0].currency, key_id: requiredEnv('RAZORPAY_KEY_ID') })
          }
        } catch { /* Keep the attempt uncertain if the provider cannot confirm it. */ }
      }
      await serviceClient.rpc('mark_razorpay_order_failure', {
        p_attempt_id: details.attempt_id,
        p_unknown: !definitelyRejected,
        p_code: String((providerError as { code?: string }).code ?? (definitelyRejected ? 'provider_rejected' : 'provider_timeout')).slice(0, 100),
      })
      return jsonResponse({ error: definitelyRejected ? 'Payment provider rejected the order' : 'Payment order status is uncertain; contact billing support before retrying' }, definitelyRejected ? 502 : 503)
    }
  } catch {
    return jsonResponse({ error: 'Subscription checkout could not be started' }, 500)
  }
})
