/**
 * P13 S04 — Cashfree sandbox subscription checkout tests.
 *
 * Runs against the full PGlite migration chain with synthetic two-tenant data.
 * Sandbox only: no live provider calls, no credentials.
 */

import { describe, it, expect, beforeAll, afterAll, aroundEach } from 'vitest'
import type { PGlite, Transaction } from '@electric-sql/pglite'
import { createTestDb, queryAsUser as request, withTestIdentity } from '../../data/testDb'
import { createSubscriptionOrder, verifySubscriptionPayment, handleCashfreeWebhook } from './cashfree-sandbox.service'
import { verifyWebhookHmacSha256 } from '../integrations/service'

const APEX_OWNER = '00000000-0000-0000-0000-000000000001'
const APEX_ORG = '10000000-0000-0000-0000-000000000001'
const STAR_ORG = '20000000-0000-0000-0000-000000000001'

// Startup plan terms (20261211000001_saas_plan_catalog.sql seed)
const EXPECTED_BASE_PAISE = 598800n   // ₹5,988
const EXPECTED_GST_PAISE = 107784n    // ₹1,077.84 (18%)
const EXPECTED_TOTAL_PAISE = 706584n  // ₹7,065.84

function genKey(): string {
  return crypto.randomUUID()
}

describe('S04 — Cashfree sandbox subscription checkout and verification', () => {
  let cluster: PGlite
  let db: Transaction

  /** Run a service call as an authenticated identity on the current transaction. */
  async function asUser<T>(userId: string | null, run: () => Promise<T>): Promise<T> {
    return withTestIdentity(db, userId, run)
  }

  beforeAll(async () => { cluster = await createTestDb() }, 60_000)
  afterAll(async () => { await cluster?.close() })

  aroundEach(async run => {
    await cluster.transaction(async tx => {
      db = tx
      try {
        await run()
      } finally {
        await tx.rollback()
      }
    })
  })

  async function queryAsUser<T = Record<string, unknown>>(
    userId: string | null, sql: string, params: unknown[] = [],
  ) {
    return request<T>(db, userId, sql, params)
  }

  it('creates a sandbox checkout order with server-calculated Startup amount', async () => {
    const idempotencyKey = genKey()
    const result = await asUser(APEX_OWNER, () => createSubscriptionOrder(db, APEX_OWNER, {
      organizationId: APEX_ORG,
      planId: 'startup',
      planVersion: 1,
      idempotencyKey,
    }))

    expect(result.orderId).toBeDefined()
    expect(result.status).toBe('pending')
    expect(result.amountPaise).toBe(Number(EXPECTED_BASE_PAISE))
    expect(result.gstPaise).toBe(Number(EXPECTED_GST_PAISE))
    expect(result.totalPaise).toBe(Number(EXPECTED_TOTAL_PAISE))
    expect(result.idempotentReplay).toBe(false)

    // Order is persisted as pending
    const rows = await queryAsUser<{ status: string; total_paise: string }>(
      APEX_OWNER,
      `SELECT status, total_paise FROM public.subscription_checkout_orders WHERE organization_id = $1 AND idempotency_key = $2::uuid`,
      [APEX_ORG, idempotencyKey],
    )
    expect(rows).toHaveLength(1)
    expect(rows[0].status).toBe('pending')
    expect(BigInt(rows[0].total_paise)).toBe(EXPECTED_TOTAL_PAISE)
  })

  it('is idempotent: same key + same hash returns existing order without side effects', async () => {
    const idempotencyKey = genKey()
    const first = await asUser(APEX_OWNER, () => createSubscriptionOrder(db, APEX_OWNER, {
      organizationId: APEX_ORG,
      planId: 'startup',
      planVersion: 1,
      idempotencyKey,
    }))

    const second = await asUser(APEX_OWNER, () => createSubscriptionOrder(db, APEX_OWNER, {
      organizationId: APEX_ORG,
      planId: 'startup',
      planVersion: 1,
      idempotencyKey,
    }))

    expect(second.idempotentReplay).toBe(true)
    expect(second.orderId).toBe(first.orderId)
    expect(second.totalPaise).toBe(first.totalPaise)

    // Only one order row exists
    const rows = await queryAsUser<{ cnt: string }>(
      APEX_OWNER,
      `SELECT count(*)::text AS cnt FROM public.subscription_checkout_orders WHERE organization_id = $1 AND idempotency_key = $2::uuid`,
      [APEX_ORG, idempotencyKey],
    )
    expect(BigInt(rows[0].cnt)).toBe(1n)
  })

  it('rejects request hash mismatch for the same idempotency key', async () => {
    const idempotencyKey = genKey()
    await asUser(APEX_OWNER, () => createSubscriptionOrder(db, APEX_OWNER, {
      organizationId: APEX_ORG,
      planId: 'startup',
      planVersion: 1,
      idempotencyKey,
    }))

    // Same key, different plan version → different hash → mismatch error
    await expect(asUser(APEX_OWNER, () => createSubscriptionOrder(db, APEX_OWNER, {
      organizationId: APEX_ORG,
      planId: 'startup',
      planVersion: 2,
      idempotencyKey,
    }))).rejects.toThrow(/hash mismatch|409/)
  })

  it('denies cross-tenant checkout (Apex actor cannot order for Star org)', async () => {
    const idempotencyKey = genKey()
    await expect(asUser(APEX_OWNER, () => createSubscriptionOrder(db, APEX_OWNER, {
      organizationId: STAR_ORG,
      planId: 'startup',
      planVersion: 1,
      idempotencyKey,
    }))).rejects.toThrow(/Not authorized|42501/)
  })

  it('denies unauthenticated actor', async () => {
    const idempotencyKey = genKey()
    await expect(createSubscriptionOrder(db, null, {
      organizationId: APEX_ORG,
      planId: 'startup',
      planVersion: 1,
      idempotencyKey,
    })).rejects.toThrow(/Not authenticated/)
  })

  it('verifies a valid Cashfree webhook signature and records payment idempotently', async () => {
    const secret = 'sandbox-webhook-secret'
    const providerOrderId = 'cf_order_' + crypto.randomUUID()
    const providerPaymentId = 'cf_payment_' + crypto.randomUUID()
    const eventId = 'cf_event_' + crypto.randomUUID()

    const rawBody = JSON.stringify({
      provider_order_id: providerOrderId,
      provider_payment_id: providerPaymentId,
      event_id: eventId,
      event_type: 'payment.captured',
      amount_paise: Number(EXPECTED_TOTAL_PAISE),
      status: 'captured',
    })

    // Generate a valid HMAC-SHA256 signature (same algorithm as the verifier)
    const encoder = new TextEncoder()
    const key = await crypto.subtle.importKey(
      'raw', encoder.encode(secret),
      { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'],
    )
    const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(rawBody)))
    const signatureHex = Array.from(mac, b => b.toString(16).padStart(2, '0')).join('')

    // Signature is valid
    expect(await verifyWebhookHmacSha256(rawBody, secret, signatureHex)).toBe(true)

    // First webhook delivery: not idempotent replay
    const first = await asUser(APEX_OWNER, () => handleCashfreeWebhook(db, APEX_OWNER, {
      rawBody, signatureHex, secret, organizationId: APEX_ORG,
    }))
    expect(first.skipped).toBe(false)
    expect(first.verified).toBe(true)
    expect(first.providerOrderId).toBe(providerOrderId)
    expect(first.providerPaymentId).toBe(providerPaymentId)
    expect(first.amountPaise).toBe(Number(EXPECTED_TOTAL_PAISE))
    expect(first.idempotentReplay).toBe(false)

    // Replay with same event id: idempotent replay, no duplicate event row
    const replay = await asUser(APEX_OWNER, () => handleCashfreeWebhook(db, APEX_OWNER, {
      rawBody, signatureHex, secret, organizationId: APEX_ORG,
    }))
    expect(replay.skipped).toBe(false)
    expect(replay.idempotentReplay).toBe(true)

    const events = await queryAsUser<{ cnt: string }>(
      APEX_OWNER,
      `SELECT count(*)::text AS cnt FROM public.subscription_payment_events WHERE event_id = $1`,
      [eventId],
    )
    expect(BigInt(events[0].cnt)).toBe(1n)
  })

  it('skips a webhook with an invalid signature (no side effects)', async () => {
    const rawBody = JSON.stringify({
      provider_order_id: 'cf_order_x',
      provider_payment_id: 'cf_payment_x',
      event_id: 'cf_event_x',
      event_type: 'payment.captured',
      amount_paise: 706584,
      status: 'captured',
    })

    const result = await asUser(APEX_OWNER, () => handleCashfreeWebhook(db, APEX_OWNER, {
      rawBody, signatureHex: 'deadbeef', secret: 'wrong-secret', organizationId: APEX_ORG,
    }))
    expect(result.skipped).toBe(true)
    expect(result.verified).toBe(false)

    // No event recorded
    const events = await queryAsUser<{ cnt: string }>(
      APEX_OWNER,
      `SELECT count(*)::text AS cnt FROM public.subscription_payment_events WHERE event_id = 'cf_event_x'`,
    )
    expect(BigInt(events[0].cnt)).toBe(0n)
  })

  it('denies unauthenticated webhook handling', async () => {
    await expect(handleCashfreeWebhook(db, null, {
      rawBody: '{}', signatureHex: 'aa', secret: 'ss', organizationId: APEX_ORG,
    })).rejects.toThrow(/Not authenticated/)
  })

  it('records a subscription payment event directly with idempotency', async () => {
    const providerPaymentId = 'cf_payment_direct_' + crypto.randomUUID()
    const eventId = 'cf_event_direct_' + crypto.randomUUID()

    const first = await asUser(APEX_OWNER, () => verifySubscriptionPayment(db, APEX_OWNER, {
      organizationId: APEX_ORG,
      providerOrderId: 'cf_order_direct',
      providerPaymentId,
      eventId,
      eventType: 'payment.captured',
      amountPaise: Number(EXPECTED_TOTAL_PAISE),
      status: 'captured',
      idempotencyKey: genKey(),
      requestHash: 'hash1',
    }))
    expect(first.idempotentReplay).toBe(false)
    expect(first.amountPaise).toBe(Number(EXPECTED_TOTAL_PAISE))

    const replay = await asUser(APEX_OWNER, () => verifySubscriptionPayment(db, APEX_OWNER, {
      organizationId: APEX_ORG,
      providerOrderId: 'cf_order_direct',
      providerPaymentId,
      eventId,
      eventType: 'payment.captured',
      amountPaise: Number(EXPECTED_TOTAL_PAISE),
      status: 'captured',
      idempotencyKey: genKey(),
      requestHash: 'hash2',
    }))
    expect(replay.idempotentReplay).toBe(true)
    expect(replay.providerPaymentId).toBe(providerPaymentId)
  })

  it('denies direct payment recording for unauthenticated actor', async () => {
    await expect(verifySubscriptionPayment(db, null, {
      organizationId: APEX_ORG,
      providerOrderId: 'cf_order_x',
      providerPaymentId: 'cf_payment_x',
      eventId: 'cf_event_x',
      eventType: 'payment.captured',
      amountPaise: 706584,
      status: 'captured',
      idempotencyKey: genKey(),
      requestHash: 'hash',
    })).rejects.toThrow(/Not authenticated/)
  })
})
