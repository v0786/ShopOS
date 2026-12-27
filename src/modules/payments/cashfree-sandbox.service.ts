/**
 * P13/S04 — Cashfree sandbox subscription checkout + payment verification.
 *
 * Sandbox-only: no live provider calls, no credentials, no production writes.
 *
 * SECURITY BOUNDARIES (S04.01):
 * - `createSubscriptionOrder` must run as an authenticated OWNER identity.
 *   Commercial terms (plan/version/amount/GST/total/hash) are derived
 *   server-side by the trusted RPC; this client never sends money values.
 * - `verifySubscriptionPayment` and `handleCashfreeWebhook` must run with a
 *   trusted server / service_role DB client only. Browser/authenticated tenant
 *   clients MUST NEVER call these capture paths. The SQL RPC also enforces
 *   `current_setting('role', true) = 'service_role'`.
 * - Webhook signature is verified (HMAC-SHA256, constant-time) before any
 *   payment capture RPC call. Invalid signatures produce no side effects.
 * - Payment events are deduped by tenant-scoped provider event id and also
 *   recorded through the E18 integration-event dedupe boundary.
 *
 * This module does NOT activate subscription entitlements (S09 owns activation).
 */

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
  /** Optional caller metadata retained in payload for audit context only. */
  idempotencyKey?: string
  /** Optional caller metadata retained in payload for audit context only. */
  requestHash?: string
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
  /** Trusted server identity for E18 integration-event audit attribution. */
  actorId?: string | null
}

export interface CashfreeWebhookResult {
  verified: boolean
  providerOrderId: string | null
  providerPaymentId: string | null
  amountPaise: number | null
  idempotentReplay: boolean
  skipped: boolean
}

async function assertServiceRoleDb(db: DbClient): Promise<void> {
  const { rows } = await db.query<{ role: string }>(`SELECT current_setting('role', true) AS role`)
  const role = rows[0]?.role
  if (role !== 'service_role') {
    throw new Error('Trusted service_role DB client required for subscription payment capture')
  }
}

/**
 * Create a sandbox subscription checkout order. Owner-authenticated only.
 * Amounts are calculated server-side by SQL from the published plan catalog.
 */
export async function createSubscriptionOrder(
  db: DbClient,
  actorId: string | null | undefined,
  req: CreateSubscriptionOrderRequest,
): Promise<CreateSubscriptionOrderResult> {
  if (!actorId) throw new Error('Not authenticated')

  const { rows } = await db.query<{ result: any }>(
    `SELECT public.create_subscription_checkout_order(
      $1::uuid, $2::text, $3::integer, $4::uuid
    ) AS result`,
    [req.organizationId, req.planId, req.planVersion, req.idempotencyKey],
  )

  const result = rows[0].result
  const amountPaise = Number(result.amount_paise)
  const totalPaise = Number(result.total_paise)
  return {
    orderId: result.order_id,
    status: result.status,
    amountPaise,
    gstPaise: Number(result.gst_paise ?? totalPaise - amountPaise),
    totalPaise,
    idempotentReplay: Boolean(result.idempotent_replay),
  }
}

/**
 * Record a verified provider payment event using a trusted service-role client.
 * Idempotent by (organization_id, provider event id) inside the trusted RPC.
 * The RPC validates order ownership, amount, provider IDs and status.
 */
export async function verifySubscriptionPayment(
  db: DbClient,
  _actorId: string | null | undefined,
  req: VerifySubscriptionPaymentRequest,
): Promise<VerifySubscriptionPaymentResult> {
  await assertServiceRoleDb(db)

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
        providerOrderId: req.providerOrderId,
        providerPaymentId: req.providerPaymentId,
        eventId: req.eventId,
        eventType: req.eventType,
        amountPaise: req.amountPaise,
        status: req.status,
        idempotencyKey: req.idempotencyKey ?? null,
        requestHash: req.requestHash ?? null,
        source: 'cashfree-sandbox',
      }),
    ],
  )

  const result = rows[0].result
  return {
    eventId: String(result.event_id),
    providerPaymentId: result.provider_payment_id,
    amountPaise: Number(result.amount_paise),
    status: result.status,
    idempotentReplay: Boolean(result.idempotent_replay),
  }
}

/**
 * Handle a Cashfree webhook with trusted server credentials only.
 *
 * Order of operations:
 * 1. Verify HMAC-SHA256 signature over the raw body (constant-time).
 * 2. Parse payload only after signature verification.
 * 3. Record E18 integration event dedupe marker.
 * 4. Record payment event through the trusted SQL RPC (amount/order/status
 *    verified against the persisted checkout order).
 *
 * Invalid signatures return skipped=true and perform no state changes.
 */
export async function handleCashfreeWebhook(
  db: DbClient,
  actorId: string | null | undefined,
  input: CashfreeWebhookInput,
): Promise<CashfreeWebhookResult> {
  await assertServiceRoleDb(db)

  const verified = await verifyWebhookHmacSha256(
    input.rawBody,
    input.secret,
    input.signatureHex,
  )
  if (!verified) {
    return {
      verified: false,
      providerOrderId: null,
      providerPaymentId: null,
      amountPaise: null,
      idempotentReplay: false,
      skipped: true,
    }
  }

  let event: {
    provider_order_id: string
    provider_payment_id: string
    event_id: string
    event_type: string
    amount_paise: number
    status: string
  }
  try {
    event = JSON.parse(input.rawBody)
  } catch {
    return {
      verified: true,
      providerOrderId: null,
      providerPaymentId: null,
      amountPaise: null,
      idempotentReplay: false,
      skipped: true,
    }
  }

  // Dedupe via E18 integration event before any capture call.
  // recordIntegrationEvent enforces owner/admin actor auth; trusted service-role
  // webhook processing may not have an end-user actor, so use a direct dedupe
  // marker under service_role (RLS bypassed, no side effects beyond dedupe row).
  const dedupeKey = `cashfree-webhook:${input.organizationId}:${event.event_id}`
  if (actorId) {
    await recordIntegrationEvent(db, actorId, {
      organizationId: input.organizationId,
      adapterKey: 'cashfree-sandbox',
      direction: 'inbound',
      eventType: event.event_type,
      dedupeKey,
      payload: JSON.parse(input.rawBody),
    })
  } else {
    const existing = await db.query<{ id: string }>(
      `SELECT id FROM public.integration_events
       WHERE organization_id = $1::uuid AND direction = 'inbound' AND dedupe_key = $2
       LIMIT 1`,
      [input.organizationId, dedupeKey],
    )
    if (existing.rows.length === 0) {
      await db.query(
        `INSERT INTO public.integration_events
           (organization_id, adapter_key, direction, event_type, dedupe_key, payload, status)
         VALUES ($1::uuid, 'cashfree-sandbox', 'inbound', $2, $3, $4::jsonb, 'processed')
         ON CONFLICT (organization_id, direction, dedupe_key) DO NOTHING`,
        [input.organizationId, event.event_type, dedupeKey, input.rawBody],
      )
    }
  }

  const paymentResult = await verifySubscriptionPayment(db, actorId ?? null, {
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
