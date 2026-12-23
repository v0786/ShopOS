/**
 * E18 Integration & automation boundaries (typed adapters, dedupe, HMAC check).
 *
 * Uses Web Crypto API (standard in browser & Node 20+) for constant-time HMAC
 * signature verification. Never calls live external services in Phase 0.
 */

export interface DbClient {
  query<T = any>(sql: string, params?: any[]): Promise<{ rows: T[] }>
}

export interface IntegrationAdapterContract {
  readonly adapterKey: string
  readonly provider: string
  readonly mode: 'disabled' | 'sandbox'
}

export async function recordIntegrationEvent(
  db: DbClient,
  actorId: string | null | undefined,
  input: {
    organizationId: string
    adapterKey: string
    direction: 'inbound' | 'outbound'
    eventType: string
    dedupeKey: string
    payload: Record<string, unknown>
  },
) {
  if (!actorId) throw new Error('Not authenticated')
  const { rows } = await db.query<{ result: any }>(
    `SELECT public.record_integration_event($1::uuid,$2::text,$3::text,$4::text,$5::text,$6::jsonb) AS result`,
    [
      input.organizationId,
      input.adapterKey,
      input.direction,
      input.eventType,
      input.dedupeKey,
      JSON.stringify(input.payload),
    ],
  )
  return rows[0].result
}

/** Verify HMAC-SHA256 webhook signature using constant-time byte comparison. */
export async function verifyWebhookHmacSha256(
  rawBody: string,
  secret: string,
  signatureHex: string,
): Promise<boolean> {
  if (!secret || !signatureHex || !/^[0-9a-fA-F]{64}$/.test(signatureHex)) return false
  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(rawBody)))
  let diff = 0
  for (let i = 0; i < 32; i++) {
    const expected = parseInt(signatureHex.slice(i * 2, i * 2 + 2), 16)
    diff |= mac[i] ^ expected
  }
  return diff === 0
}
