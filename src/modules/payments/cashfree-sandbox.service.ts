/**
 * P13 S04 — Cashfree sandbox subscription checkout adapter.
 *
 * Sandbox-only: no live provider calls, no credentials, no production writes.
 * All monetary amounts are calculated server-side in integer paise using the
 * E07A tax engine. Webhook signatures are verified with E18's constant-time
 * HMAC check; payment events are deduped by provider event id.
 *
 * Startup plan terms (fixed by 20261211000001_saas_plan_catalog.sql seed):
 *   annual_base_amount = ₹5,988, gst_rate = 18%, billing_interval = annual
 */

import { computeTaxLine } from '../tax/calculation'
import { verifyWebhookHmacSha256, recordIntegrationEvent } from '../integrations/service'
import { stableRequestHash } from '../../shared/hash'

export interface DbClient {
  query<T = any>(sql: string, params?: any[]): Promise<{ rows: T[] }>
}

export interface CreateSubscriptionOrderRequest {
  organizationId: string
  planId: string
  planVersion: number
  idempotencyKey: string
}

export interface CreateSubscriptionOrderResult {
  orderId: string
  status: 'pending' | 'captured' | 'failed' | 'refunded'
  amountPaise: number
  gstPaise: number
  totalPaise: number
  idempotentReplay: boolean
}

export interface VerifySubscriptionPaymentRequest {
  organizationId: string
  providerOrderId: string
  providerPaymentId: string
  eventId: string
  eventType: string
  amountPaise: number
  status: string
  idempotencyKey: string
  requestHash: string
}

export interface VerifySubscriptionPaymentResult {
  eventId: string
  providerPaymentId: string
  amountPaise: number
  status: string
  idempotentReplay: boolean
}

export interface CashfreeWebhookInput {
  rawBody: string
  signatureHex: string
  secret: string
  organizationId: string
}

export interface CashfreeWebhookResult {
  verified: boolean
  providerOrderId: string | null
  providerPaymentId: string | null
  amountPaise: number | null
  idempotentReplay: boolean
  skipped: boolean
}

// Startup plan: fixed annual base ₹5,988 + 18% GST (exclusive, intra-state).
const STARTUP_ANNUAL_BASE_AMOUNT = 5988
const STARTUP_GST_RATE = 18

/** Convert a rupees amount to integer paise, rounding half-up to 2 decimals. */
function toPaise(value: number): number {
  return Math.round(value * 100)
}

/**
 * Create a sandbox subscription checkout order with a server-calculated amount.
 * Never trusts client-supplied prices; GST and total are computed server-side.
 */
export async function createSubscriptionOrder(
  db: DbClient,
  actorId: string | null | undefined,
  req: CreateSubscriptionOrderRequest,
): Promise<CreateSubscriptionOrderResult> {
  if (!actorId) throw new Error('Not authenticated')

  // Server-calculated amount using the E07A tax engine (exclusive intra-state GST).
  const line = computeTaxLine(
    {
      quantity: 1,
      unitPrice: STARTUP_ANNUAL_BASE_AMOUNT,
      taxRate: STARTUP_GST_RATE,
      isTaxable: true,
    },
    { taxEnabled: true, interState: false, priceTaxMode: 'exclusive' },
  )

  const amountPaise = toPaise(line.taxableValue)
  const gstPaise = toPaise(line.taxAmount)
  const totalPaise = toPaise(line.totalAmount)

  const requestHash = stableRequestHash({
    organizationId: req.organizationId,
    planId: req.planId,
    planVersion: req.planVersion,
    amountPaise,
    gstPaise,
    totalPaise,
  })

  const { rows } = await db.query<{ result: any }>(
    `SELECT public.create_subscription_checkout_order(
      $1::uuid, $2::text, $3::integer, $4::bigint, $5::bigint, $6::bigint,
      $7::uuid, $8::text
    ) AS result`,
    [
      req.organizationId,
      req.planId,
      req.planVersion,
      BigInt(amountPaise),
      BigInt(gstPaise),
      BigInt(totalPaise),
      req.idempotencyKey,
      requestHash,
    ],
  )

  const result = rows[0].result
  return {
    orderId: result.order_id,
    status: result.status,
    amountPaise: Number(result.amount_paise),
    gstPaise: Number(result.gst_paise ?? result.total_paise - result.amount_paise),
    totalPaise: Number(result.total_paise),
    idempotentReplay: Boolean(result.idempotent_replay),
  }
}

/**
 * Record a verified provider payment event. Idempotent by provider event id:
 * replaying the same event returns the existing record without side effects.
 */
export async function verifySubscriptionPayment(
  db: DbClient,
  actorId: string | null | undefined,
  req: VerifySubscriptionPaymentRequest,
): Promise<VerifySubscriptionPaymentResult> {
  if (!actorId) throw new Error('Not authenticated')

  const { rows } = await db.query<{ result: any }>(
    `SELECT public.record_subscription_payment_event(
      $1::uuid, $2::text, $3::text, $4::text, $5::text,
      $6::bigint, $7::text, $8::jsonb
    ) AS result`,
    [
      req.organizationId,
      req.providerOrderId,
      req.providerPaymentId,
      req.eventId,
      req.eventType,
      BigInt(req.amountPaise),
      req.status,
      JSON.stringify({
        organizationId: req.organizationId,
        idempotencyKey: req.idempotencyKey,
        requestHash: req.requestHash,
      }),
    ],
  )

  const result = rows[0].result
  return {
    eventId: result.event_id,
    providerPaymentId: result.provider_payment_id,
    amountPaise: Number(result.amount_paise),
    status: result.status,
    idempotentReplay: Boolean(result.idempotent_replay),
  }
}

/**
 * Handle a Cashfree webhook: verify the HMAC-SHA256 signature over the raw
 * body, dedupe by provider event id, and record the payment event idempotently.
 * Returns skipped=true when signature verification fails (no side effects).
 */
export async function handleCashfreeWebhook(
  db: DbClient,
  actorId: string | null | undefined,
  input: CashfreeWebhookInput,
): Promise<CashfreeWebhookResult> {
  if (!actorId) throw new Error('Not authenticated')

  const verified = await verifyWebhookHmacSha256(
    input.rawBody,
    input.secret,
    input.signatureHex,
  )
  if (!verified) {
    return { verified: false, providerOrderId: null, providerPaymentId: null,
      amountPaise: null, idempotentReplay: false, skipped: true }
  }

  let event: { provider_order_id: string; provider_payment_id: string; event_id: string;
    event_type: string; amount_paise: number; status: string }
  try {
    event = JSON.parse(input.rawBody)
  } catch {
    return { verified: true, providerOrderId: null, providerPaymentId: null,
      amountPaise: null, idempotentReplay: false, skipped: true }
  }

  // Dedupe via E18 integration event (same dedupe key → no duplicate processing).
  await recordIntegrationEvent(db, actorId, {
    organizationId: input.organizationId,
    adapterKey: 'cashfree-sandbox',
    direction: 'inbound',
    eventType: event.event_type,
    dedupeKey: `cashfree-webhook:${event.event_id}`,
    payload: JSON.parse(input.rawBody),
  })

  const paymentResult = await verifySubscriptionPayment(db, actorId, {
    organizationId: input.organizationId,
    providerOrderId: event.provider_order_id,
    providerPaymentId: event.provider_payment_id,
    eventId: event.event_id,
    eventType: event.event_type,
    amountPaise: event.amount_paise,
    status: event.status,
    idempotencyKey: stableRequestHash({ providerPaymentId: event.provider_payment_id }),
    requestHash: stableRequestHash({
      providerOrderId: event.provider_order_id,
      providerPaymentId: event.provider_payment_id,
      eventId: event.event_id,
      amountPaise: event.amount_paise,
    }),
  })

  return {
    verified: true,
    providerOrderId: event.provider_order_id,
    providerPaymentId: event.provider_payment_id,
    amountPaise: paymentResult.amountPaise,
    idempotentReplay: paymentResult.idempotentReplay,
    skipped: false,
  }
}
