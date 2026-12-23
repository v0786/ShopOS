import { describe, it, expect, beforeAll, afterAll, aroundEach } from 'vitest'
import type { PGlite, Transaction } from '@electric-sql/pglite'
import { createTestDb, queryAsUser as request } from './testDb'

const APEX_OWNER = '00000000-0000-0000-0000-000000000001'
const APEX_STAFF1 = '00000000-0000-0000-0000-000000000003' // assigned to Downtown only
const STAR_OWNER = '00000000-0000-0000-0000-000000000006'

const APEX_ORG = '10000000-0000-0000-0000-000000000001'
const APEX_STORE_DT = '12000000-0000-0000-0000-000000000001'
const APEX_STORE_WST = '12000000-0000-0000-0000-000000000002'

describe('E13 — Notifications and communication', () => {
  let cluster: PGlite
  let db: Transaction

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

  function q<T = Record<string, unknown>>(userId: string | null, sql: string, params: unknown[] = []) {
    return request<T>(db, userId, sql, params)
  }

  async function enqueue(
    actor: string,
    opts: Partial<{
      org: string
      store: string
      channel: string
      recipient: string
      payload: unknown
      dedupe: string
      idempotency: string
      templateId: string | null
      provider: string
      maxAttempts: number
    }> = {},
  ) {
    const rows = await q<{ payload: { outbox_id: string; status: string; deduped: boolean; provider: string } }>(actor, `
      SELECT public.enqueue_notification_outbox(
        $1::uuid, $2::uuid, $3, $4, $5::jsonb, $6, $7::uuid, $8::uuid, $9, $10::integer
      ) AS payload
    `, [
      opts.org ?? APEX_ORG,
      opts.store ?? APEX_STORE_DT,
      opts.channel ?? 'sms',
      opts.recipient ?? '+919900000001',
      JSON.stringify(opts.payload ?? { kind: 'order_confirmation', order: 'A-1' }),
      opts.dedupe ?? 'dedupe-1',
      opts.idempotency ?? '30000000-0000-0000-0000-000000000101',
      opts.templateId ?? null,
      opts.provider ?? 'sandbox',
      opts.maxAttempts ?? 3,
    ])
    return rows[0].payload
  }

  it('enqueues a sandbox outbox event for owner/admin', async () => {
    // Record opt-in for SMS to avoid suppressed_no_consent
    await q(APEX_OWNER, `
      SELECT public.record_notification_consent($1,$2,'sms','+919900000001','opted_in','manual','test')
    `, [APEX_ORG, APEX_STORE_DT])
    
    const out = await enqueue(APEX_OWNER)
    expect(out.status).toBe('pending')
    expect(out.deduped).toBe(false)
    expect(out.provider).toBe('sandbox')
    expect(out.outbox_id).toMatch(/^[0-9a-f-]{36}$/)

    const rows = await q<{ status: string; provider: string; channel: string; recipient_address: string; attempt_count: number }>(APEX_OWNER, `
      SELECT status, provider, channel, recipient_address, attempt_count
      FROM public.notification_outbox WHERE id = $1::uuid
    `, [out.outbox_id])
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ status: 'pending', provider: 'sandbox', channel: 'sms', recipient_address: '+919900000001', attempt_count: 0 })
  })

  it('dedupe prevents duplicate outbox event for same org/store/dedupe key', async () => {
    const first = await enqueue(APEX_OWNER, { dedupe: 'same-dedupe', idempotency: '30000000-0000-0000-0000-000000000201' })
    const second = await enqueue(APEX_OWNER, { dedupe: 'same-dedupe', idempotency: '30000000-0000-0000-0000-000000000202' })

    expect(first.deduped).toBe(false)
    expect(second.deduped).toBe(true)
    expect(second.outbox_id).toBe(first.outbox_id)

    const count = await q<{ c: string }>(APEX_OWNER, `
      SELECT count(*)::text AS c FROM public.notification_outbox WHERE organization_id = $1::uuid AND dedupe_key = 'same-dedupe'
    `, [APEX_ORG])
    expect(count[0].c).toBe('1')
  })

  it('opt-out blocks/marks send appropriately', async () => {
    // Record opt-out for recipient.
    const consent = await q<{ payload: { consent_status: string } }>(APEX_OWNER, `
      SELECT public.record_notification_consent(
        $1::uuid, $2::uuid, 'sms', '+919900000001', 'opted_out', 'manual', 'customer request'
      ) AS payload
    `, [APEX_ORG, APEX_STORE_DT])
    expect(consent[0].payload.consent_status).toBe('opted_out')

    const out = await enqueue(APEX_OWNER, { dedupe: 'optout-dedupe', idempotency: '30000000-0000-0000-0000-000000000301' })
    expect(out.status).toBe('opted_out')
    expect(out.deduped).toBe(false)

    const row = await q<{ status: string; last_error: string | null }>(APEX_OWNER, `
      SELECT status, last_error FROM public.notification_outbox WHERE id = $1::uuid
    `, [out.outbox_id])
    expect(row[0].status).toBe('opted_out')
    expect(row[0].last_error).toMatch(/opted out/i)

    // Cannot mark opted_out as sent.
    await expect(q(APEX_OWNER, `
      SELECT public.mark_notification_sent($1::uuid, $2::uuid, $3::uuid)
    `, [APEX_ORG, APEX_STORE_DT, out.outbox_id])).rejects.toThrow()
  })

  it('records retry/failure status transitions (sandbox)', async () => {
    const out = await enqueue(APEX_OWNER, { dedupe: 'retry-dedupe', idempotency: '30000000-0000-0000-0000-000000000401', maxAttempts: 2 })

    // First failure should schedule retry (pending).
    const failed1 = await q<{ payload: { status: string; changed: boolean; attempt_count: number } }>(APEX_OWNER, `
      SELECT public.mark_notification_failed($1::uuid, $2::uuid, $3::uuid, 'sandbox timeout', true, 5) AS payload
    `, [APEX_ORG, APEX_STORE_DT, out.outbox_id])
    expect(failed1[0].payload.status).toBe('pending')
    expect(failed1[0].payload.changed).toBe(true)
    expect(failed1[0].payload.attempt_count).toBe(1)

    const mid = await q<{ status: string; attempt_count: number; last_error: string | null; next_retry_at: string | null }>(APEX_OWNER, `
      SELECT status, attempt_count, last_error, next_retry_at::text FROM public.notification_outbox WHERE id = $1::uuid
    `, [out.outbox_id])
    expect(mid[0].status).toBe('pending')
    expect(mid[0].attempt_count).toBe(1)
    expect(mid[0].last_error).toMatch(/timeout/)
    expect(mid[0].next_retry_at).toBeTruthy()

    // Second failure reaches max_attempts => failed terminal.
    const failed2 = await q<{ payload: { status: string; attempt_count: number } }>(APEX_OWNER, `
      SELECT public.mark_notification_failed($1::uuid, $2::uuid, $3::uuid, 'sandbox timeout again', true, 5) AS payload
    `, [APEX_ORG, APEX_STORE_DT, out.outbox_id])
    expect(failed2[0].payload.status).toBe('failed')
    expect(failed2[0].payload.attempt_count).toBe(2)

    const end = await q<{ status: string; next_retry_at: string | null }>(APEX_OWNER, `
      SELECT status, next_retry_at::text FROM public.notification_outbox WHERE id = $1::uuid
    `, [out.outbox_id])
    expect(end[0].status).toBe('failed')
    expect(end[0].next_retry_at).toBeNull()
  })

  it('marks sent and prevents invalid resend transition', async () => {
    const out = await enqueue(APEX_OWNER, { dedupe: 'sent-dedupe', idempotency: '30000000-0000-0000-0000-000000000501' })
    const sent = await q<{ payload: { status: string; changed: boolean } }>(APEX_OWNER, `
      SELECT public.mark_notification_sent($1::uuid, $2::uuid, $3::uuid, 'sandbox-msg-1') AS payload
    `, [APEX_ORG, APEX_STORE_DT, out.outbox_id])
    expect(sent[0].payload.status).toBe('sent')
    expect(sent[0].payload.changed).toBe(true)

    const row = await q<{ status: string; sent_at: string | null; attempt_count: number }>(APEX_OWNER, `
      SELECT status, sent_at::text, attempt_count FROM public.notification_outbox WHERE id = $1::uuid
    `, [out.outbox_id])
    expect(row[0].status).toBe('sent')
    expect(row[0].sent_at).toBeTruthy()
    expect(row[0].attempt_count).toBe(1)

    // Idempotent/unchanged second mark.
    const sent2 = await q<{ payload: { status: string; changed: boolean } }>(APEX_OWNER, `
      SELECT public.mark_notification_sent($1::uuid, $2::uuid, $3::uuid, 'sandbox-msg-1') AS payload
    `, [APEX_ORG, APEX_STORE_DT, out.outbox_id])
    expect(sent2[0].payload.changed).toBe(false)
  })

  it('enforces tenant isolation and staff access rules (D-010)', async () => {
    const out = await enqueue(APEX_OWNER, { dedupe: 'scope-dedupe', idempotency: '30000000-0000-0000-0000-000000000601' })

    // Staff1 is assigned to Downtown only: can read Downtown outbox.
    const staffView = await q<{ id: string }>(APEX_STAFF1, `
      SELECT id FROM public.notification_outbox WHERE organization_id = $1::uuid
    `, [APEX_ORG])
    expect(staffView.map(r => r.id)).toContain(out.outbox_id)

    // Staff cannot enqueue to unassigned West store.
    await expect(enqueue(APEX_STAFF1, {
      store: APEX_STORE_WST,
      dedupe: 'west-dedupe',
      idempotency: '30000000-0000-0000-0000-000000000602',
      recipient: '+919900000099',
    })).rejects.toMatchObject({ code: '42501' })

    // Staff can enqueue to assigned Downtown store (with consent).
    await q(APEX_OWNER, `
      SELECT public.record_notification_consent($1::uuid, $2::uuid, 'sms', '+919900000002', 'opted_in', 'manual', 'test')
    `, [APEX_ORG, APEX_STORE_DT])
    const staffOut = await enqueue(APEX_STAFF1, {
      dedupe: 'staff-dedupe',
      idempotency: '30000000-0000-0000-0000-000000000603',
      recipient: '+919900000002',
    })
    expect(staffOut.status).toBe('pending')

    // Cross-tenant owner cannot read Apex outbox rows.
    const starView = await q<{ id: string }>(STAR_OWNER, `
      SELECT id FROM public.notification_outbox WHERE organization_id = $1::uuid
    `, [APEX_ORG])
    expect(starView).toHaveLength(0)

    // Cross-tenant owner cannot enqueue into Apex.
    await expect(enqueue(STAR_OWNER, {
      org: APEX_ORG,
      store: APEX_STORE_DT,
      dedupe: 'x-tenant-dedupe',
      idempotency: '30000000-0000-0000-0000-000000000604',
    })).rejects.toMatchObject({ code: '42501' })

    // Cross-tenant cannot mark sent.
    await expect(q(STAR_OWNER, `
      SELECT public.mark_notification_sent($1::uuid, $2::uuid, $3::uuid)
    `, [APEX_ORG, APEX_STORE_DT, out.outbox_id])).rejects.toThrow()
  })
})
