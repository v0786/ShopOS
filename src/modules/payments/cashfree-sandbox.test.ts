/**
 * P13/S04 — Cashfree sandbox subscription checkout + verification tests.
 *
 * S04.01 hardening coverage:
 * - owner-only checkout with server-derived Startup amounts
 * - staff/anon cannot create checkout or record payment events
 * - trusted service_role can record verified captured payment only
 * - idempotent replay for same verified event
 * - negative probes: altered amount, unknown/wrong order, wrong status,
 *   duplicate event id with different payload, cross-tenant event replay
 * - invalid webhook signature has no side effects
 */

import { describe, it, expect, beforeAll, afterAll, aroundEach } from 'vitest'
import type { PGlite, Transaction } from '@electric-sql/pglite'
import { createTestDb, queryAsUser as request, withTestIdentity } from '../../data/testDb'
import { createSubscriptionOrder, verifySubscriptionPayment, handleCashfreeWebhook } from './cashfree-sandbox.service'
import { verifyWebhookHmacSha256 } from '../integrations/service'

const APEX_OWNER = '00000000-0000-0000-0000-000000000001'
const APEX_ADMIN = '00000000-0000-0000-0000-000000000002'
const APEX_STAFF = '00000000-0000-0000-0000-000000000003'
const STAR_OWNER = '00000000-0000-0000-0000-000000000006'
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

  async function asUser<T>(userId: string | null, run: () => Promise<T>): Promise<T> {
    return withTestIdentity(db, userId, run)
  }

  async function asServiceRole<T>(run: () => Promise<T>): Promise<T> {
    await db.exec('SAVEPOINT service_role_ctx')
    try {
      const { rows: [previous] } = await db.query<{ role: string; sub: string; claims: string }>(`
        SELECT current_setting('role') AS role,
               coalesce(current_setting('request.jwt.claim.sub', true), '') AS sub,
               coalesce(current_setting('request.jwt.claims', true), '') AS claims
      `)
      await db.exec('SET LOCAL ROLE service_role')
      await db.query(`
        SELECT set_config('request.jwt.claim.sub', '', true),
               set_config('request.jwt.claims', '{"role":"service_role"}', true)
      `)
      const result = await run()
      await db.query(`
        SELECT set_config('role', $1, true),
               set_config('request.jwt.claim.sub', $2, true),
               set_config('request.jwt.claims', $3, true)
      `, [previous.role, previous.sub, previous.claims])
      await db.exec('RELEASE SAVEPOINT service_role_ctx')
      return result
    } catch (error) {
      await db.exec('ROLLBACK TO SAVEPOINT service_role_ctx; RELEASE SAVEPOINT service_role_ctx')
      throw error
    }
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

  async function createPendingApexOrder(idempotencyKey = genKey()) {
    const order = await asUser(APEX_OWNER, () => createSubscriptionOrder(db, APEX_OWNER, {
      organizationId: APEX_ORG,
      planId: 'startup',
      planVersion: 1,
      idempotencyKey,
    }))
    const providerOrderId = `cf_order_${crypto.randomUUID()}`
    await db.query(
      `UPDATE public.subscription_checkout_orders SET provider_order_id = $2 WHERE id = $1::uuid`,
      [order.orderId, providerOrderId],
    )
    return { ...order, providerOrderId, idempotencyKey }
  }

  async function signWebhook(rawBody: string, secret: string): Promise<string> {
    const encoder = new TextEncoder()
    const key = await crypto.subtle.importKey(
      'raw', encoder.encode(secret),
      { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'],
    )
    const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(rawBody)))
    return Array.from(mac, b => b.toString(16).padStart(2, '0')).join('')
  }

  it('creates a sandbox checkout order with server-calculated Startup amount (owner only)', async () => {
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

    const rows = await queryAsUser<{ status: string; total_paise: string; gst_paise: string }>(
      APEX_OWNER,
      `SELECT status, total_paise, gst_paise FROM public.subscription_checkout_orders WHERE organization_id = $1 AND idempotency_key = $2::uuid`,
      [APEX_ORG, idempotencyKey],
    )
    expect(rows).toHaveLength(1)
    expect(rows[0].status).toBe('pending')
    expect(BigInt(rows[0].total_paise)).toBe(EXPECTED_TOTAL_PAISE)
    expect(BigInt(rows[0].gst_paise)).toBe(EXPECTED_GST_PAISE)
  })

  it('is idempotent: same key + same authoritative plan returns existing order without side effects', async () => {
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

    const rows = await queryAsUser<{ cnt: string }>(
      APEX_OWNER,
      `SELECT count(*)::text AS cnt FROM public.subscription_checkout_orders WHERE organization_id = $1 AND idempotency_key = $2::uuid`,
      [APEX_ORG, idempotencyKey],
    )
    expect(BigInt(rows[0].cnt)).toBe(1n)
  })

  it('rejects request hash/plan mismatch for the same idempotency key', async () => {
    const idempotencyKey = genKey()
    await asUser(APEX_OWNER, () => createSubscriptionOrder(db, APEX_OWNER, {
      organizationId: APEX_ORG,
      planId: 'startup',
      planVersion: 1,
      idempotencyKey,
    }))

    await expect(asUser(APEX_OWNER, () => createSubscriptionOrder(db, APEX_OWNER, {
      organizationId: APEX_ORG,
      planId: 'startup',
      planVersion: 2,
      idempotencyKey,
    }))).rejects.toThrow(/mismatch|not found|current published/i)
  })

  it('denies cross-tenant checkout (Apex owner cannot order for Star org)', async () => {
    const idempotencyKey = genKey()
    await expect(asUser(APEX_OWNER, () => createSubscriptionOrder(db, APEX_OWNER, {
      organizationId: STAR_ORG,
      planId: 'startup',
      planVersion: 1,
      idempotencyKey,
    }))).rejects.toThrow(/Owner authorization required|42501/)
  })

  it('denies unauthenticated checkout actor', async () => {
    const idempotencyKey = genKey()
    await expect(createSubscriptionOrder(db, null, {
      organizationId: APEX_ORG,
      planId: 'startup',
      planVersion: 1,
      idempotencyKey,
    })).rejects.toThrow(/Not authenticated/)
  })

  it('denies merchant staff from creating checkout directly (RPC permission/authorization)', async () => {
    await expect(asUser(APEX_STAFF, () => createSubscriptionOrder(db, APEX_STAFF, {
      organizationId: APEX_ORG,
      planId: 'startup',
      planVersion: 1,
      idempotencyKey: genKey(),
    }))).rejects.toThrow(/Owner authorization required|permission denied|42501/)
  })

  it('denies merchant admin from creating checkout directly (owner-only)', async () => {
    await expect(asUser(APEX_ADMIN, () => createSubscriptionOrder(db, APEX_ADMIN, {
      organizationId: APEX_ORG,
      planId: 'startup',
      planVersion: 1,
      idempotencyKey: genKey(),
    }))).rejects.toThrow(/Owner authorization required|permission denied|42501/)
  })

  it('records a verified subscription payment event as trusted service_role with idempotency', async () => {
    const order = await createPendingApexOrder()
    const providerPaymentId = `cf_payment_${crypto.randomUUID()}`
    const eventId = `cf_event_${crypto.randomUUID()}`

    const first = await asServiceRole(() => verifySubscriptionPayment(db, null, {
      organizationId: APEX_ORG,
      providerOrderId: order.providerOrderId,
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
    expect(first.status).toBe('captured')

    const replay = await asServiceRole(() => verifySubscriptionPayment(db, null, {
      organizationId: APEX_ORG,
      providerOrderId: order.providerOrderId,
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

    const events = await queryAsUser<{ cnt: string }>(
      APEX_OWNER,
      `SELECT count(*)::text AS cnt FROM public.subscription_payment_events WHERE organization_id = $1 AND event_id = $2`,
      [APEX_ORG, eventId],
    )
    expect(BigInt(events[0].cnt)).toBe(1n)

    const orderRows = await queryAsUser<{ status: string; provider_payment_id: string }>(
      APEX_OWNER,
      `SELECT status, provider_payment_id FROM public.subscription_checkout_orders WHERE id = $1::uuid`,
      [order.orderId],
    )
    expect(orderRows[0].status).toBe('captured')
    expect(orderRows[0].provider_payment_id).toBe(providerPaymentId)
  })

  it('denies direct payment recording by merchant owner/staff/anon (must use trusted service boundary)', async () => {
    const order = await createPendingApexOrder()
    const req = {
      organizationId: APEX_ORG,
      providerOrderId: order.providerOrderId,
      providerPaymentId: `cf_payment_${crypto.randomUUID()}`,
      eventId: `cf_event_${crypto.randomUUID()}`,
      eventType: 'payment.captured',
      amountPaise: Number(EXPECTED_TOTAL_PAISE),
      status: 'captured',
      idempotencyKey: genKey(),
      requestHash: 'hash',
    }

    await expect(asUser(APEX_OWNER, () => verifySubscriptionPayment(db, APEX_OWNER, { ...req, eventId: `cf_event_${crypto.randomUUID()}` })))
      .rejects.toThrow(/service_role|permission denied|42501/)
    await expect(asUser(APEX_STAFF, () => verifySubscriptionPayment(db, APEX_STAFF, { ...req, eventId: `cf_event_${crypto.randomUUID()}` })))
      .rejects.toThrow(/service_role|permission denied|42501/)
    await expect(verifySubscriptionPayment(db, null, { ...req, eventId: `cf_event_${crypto.randomUUID()}` }))
      .rejects.toThrow(/service_role|permission denied|Not authenticated|42501|28000/)

    const events = await queryAsUser<{ cnt: string }>(
      APEX_OWNER,
      `SELECT count(*)::text AS cnt FROM public.subscription_payment_events WHERE organization_id = $1`,
      [APEX_ORG],
    )
    expect(BigInt(events[0].cnt)).toBe(0n)
  })

  it('rejects altered amount / unknown order / wrong status at trusted boundary', async () => {
    const order = await createPendingApexOrder()

    await expect(asServiceRole(() => verifySubscriptionPayment(db, null, {
      organizationId: APEX_ORG,
      providerOrderId: order.providerOrderId,
      providerPaymentId: `cf_payment_${crypto.randomUUID()}`,
      eventId: `cf_event_${crypto.randomUUID()}`,
      eventType: 'payment.captured',
      amountPaise: Number(EXPECTED_TOTAL_PAISE) - 1,
      status: 'captured',
    }))).rejects.toThrow(/amount does not match/i)

    await expect(asServiceRole(() => verifySubscriptionPayment(db, null, {
      organizationId: APEX_ORG,
      providerOrderId: 'cf_order_unknown',
      providerPaymentId: `cf_payment_${crypto.randomUUID()}`,
      eventId: `cf_event_${crypto.randomUUID()}`,
      eventType: 'payment.captured',
      amountPaise: Number(EXPECTED_TOTAL_PAISE),
      status: 'captured',
    }))).rejects.toThrow(/order not found/i)

    await expect(asServiceRole(() => verifySubscriptionPayment(db, null, {
      organizationId: APEX_ORG,
      providerOrderId: order.providerOrderId,
      providerPaymentId: `cf_payment_${crypto.randomUUID()}`,
      eventId: `cf_event_${crypto.randomUUID()}`,
      eventType: 'payment.authorized',
      amountPaise: Number(EXPECTED_TOTAL_PAISE),
      status: 'authorized',
    }))).rejects.toThrow(/Unsupported payment status/i)
  })

  it('rejects duplicate event_id replay with different payload and prevents cross-tenant event-id probing', async () => {
    const apexOrder = await createPendingApexOrder()
    const eventId = `cf_event_shared_${crypto.randomUUID()}`
    const apexPaymentId = `cf_payment_${crypto.randomUUID()}`
    await asServiceRole(() => verifySubscriptionPayment(db, null, {
      organizationId: APEX_ORG,
      providerOrderId: apexOrder.providerOrderId,
      providerPaymentId: apexPaymentId,
      eventId,
      eventType: 'payment.captured',
      amountPaise: Number(EXPECTED_TOTAL_PAISE),
      status: 'captured',
    }))

    await expect(asServiceRole(() => verifySubscriptionPayment(db, null, {
      organizationId: APEX_ORG,
      providerOrderId: apexOrder.providerOrderId,
      providerPaymentId: `cf_payment_other_${crypto.randomUUID()}`,
      eventId,
      eventType: 'payment.captured',
      amountPaise: Number(EXPECTED_TOTAL_PAISE),
      status: 'captured',
    }))).rejects.toThrow(/replay payload mismatch/i)

    // Same provider event id in another tenant must not disclose or mutate Apex data.
    const starOrder = await asUser(STAR_OWNER, () => createSubscriptionOrder(db, STAR_OWNER, {
      organizationId: STAR_ORG,
      planId: 'startup',
      planVersion: 1,
      idempotencyKey: genKey(),
    }))
    const starProviderOrderId = `cf_order_star_${crypto.randomUUID()}`
    await db.query(`UPDATE public.subscription_checkout_orders SET provider_order_id = $2 WHERE id = $1::uuid`, [starOrder.orderId, starProviderOrderId])

    await expect(asServiceRole(() => verifySubscriptionPayment(db, null, {
      organizationId: STAR_ORG,
      providerOrderId: starProviderOrderId,
      providerPaymentId: `cf_payment_star_${crypto.randomUUID()}`,
      eventId,
      eventType: 'payment.captured',
      amountPaise: Number(EXPECTED_TOTAL_PAISE),
      status: 'captured',
    }))).resolves.toMatchObject({ idempotentReplay: false, status: 'captured' })

    const apexEvents = await queryAsUser<{ cnt: string; payment_id: string }>(
      APEX_OWNER,
      `SELECT count(*)::text AS cnt, max(provider_payment_id) AS payment_id FROM public.subscription_payment_events WHERE organization_id = $1 AND event_id = $2`,
      [APEX_ORG, eventId],
    )
    expect(BigInt(apexEvents[0].cnt)).toBe(1n)
    expect(apexEvents[0].payment_id).toBe(apexPaymentId)
  })

  it('verifies a valid signed Cashfree webhook using trusted service role and records idempotently', async () => {
    const order = await createPendingApexOrder()
    const secret = 'sandbox-webhook-secret'
    const providerOrderId = order.providerOrderId
    const providerPaymentId = `cf_payment_${crypto.randomUUID()}`
    const eventId = `cf_event_${crypto.randomUUID()}`

    const rawBody = JSON.stringify({
      provider_order_id: providerOrderId,
      provider_payment_id: providerPaymentId,
      event_id: eventId,
      event_type: 'payment.captured',
      amount_paise: Number(EXPECTED_TOTAL_PAISE),
      status: 'captured',
    })
    const signatureHex = await signWebhook(rawBody, secret)

    expect(await verifyWebhookHmacSha256(rawBody, secret, signatureHex)).toBe(true)

    const first = await asServiceRole(() => handleCashfreeWebhook(db, null, {
      rawBody, signatureHex, secret, organizationId: APEX_ORG,
    }))
    expect(first.skipped).toBe(false)
    expect(first.verified).toBe(true)
    expect(first.providerOrderId).toBe(providerOrderId)
    expect(first.providerPaymentId).toBe(providerPaymentId)
    expect(first.amountPaise).toBe(Number(EXPECTED_TOTAL_PAISE))
    expect(first.idempotentReplay).toBe(false)

    const replay = await asServiceRole(() => handleCashfreeWebhook(db, null, {
      rawBody, signatureHex, secret, organizationId: APEX_ORG,
    }))
    expect(replay.skipped).toBe(false)
    expect(replay.idempotentReplay).toBe(true)

    const events = await queryAsUser<{ cnt: string }>(
      APEX_OWNER,
      `SELECT count(*)::text AS cnt FROM public.subscription_payment_events WHERE organization_id = $1 AND event_id = $2`,
      [APEX_ORG, eventId],
    )
    expect(BigInt(events[0].cnt)).toBe(1n)
  })

  it('skips a webhook with an invalid signature (no side effects)', async () => {
    const order = await createPendingApexOrder()
    const rawBody = JSON.stringify({
      provider_order_id: order.providerOrderId,
      provider_payment_id: `cf_payment_${crypto.randomUUID()}`,
      event_id: `cf_event_${crypto.randomUUID()}`,
      event_type: 'payment.captured',
      amount_paise: Number(EXPECTED_TOTAL_PAISE),
      status: 'captured',
    })

    const result = await asServiceRole(() => handleCashfreeWebhook(db, null, {
      rawBody, signatureHex: 'deadbeef', secret: 'wrong-secret', organizationId: APEX_ORG,
    }))
    expect(result.skipped).toBe(true)
    expect(result.verified).toBe(false)

    const events = await queryAsUser<{ cnt: string }>(
      APEX_OWNER,
      `SELECT count(*)::text AS cnt FROM public.subscription_payment_events WHERE organization_id = $1`,
      [APEX_ORG],
    )
    expect(BigInt(events[0].cnt)).toBe(0n)
  })

  it('denies webhook capture path when DB client is not service_role', async () => {
    const order = await createPendingApexOrder()
    const rawBody = JSON.stringify({
      provider_order_id: order.providerOrderId,
      provider_payment_id: `cf_payment_${crypto.randomUUID()}`,
      event_id: `cf_event_${crypto.randomUUID()}`,
      event_type: 'payment.captured',
      amount_paise: Number(EXPECTED_TOTAL_PAISE),
      status: 'captured',
    })
    const signatureHex = await signWebhook(rawBody, 'sandbox-webhook-secret')

    await expect(asUser(APEX_OWNER, () => handleCashfreeWebhook(db, APEX_OWNER, {
      rawBody, signatureHex, secret: 'sandbox-webhook-secret', organizationId: APEX_ORG,
    }))).rejects.toThrow(/service_role/i)
  })
})
