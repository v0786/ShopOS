/**
 * E13 Notifications & communication outbox (sandbox adapters only — zero live sends).
 */

export interface DbClient {
  query<T = any>(sql: string, params?: any[]): Promise<{ rows: T[] }>
}

export type NotificationChannel = 'whatsapp' | 'sms' | 'email' | 'in_app'

export interface NotificationDeliveryAdapter {
  readonly mode: 'sandbox'
  send(message: {
    notificationId: string
    channel: NotificationChannel
    recipient: string
    templateKey: string
    payload: Record<string, unknown>
  }): Promise<{ delivered: boolean; status: 'sent_sandbox' | 'failed'; error?: string }>
}

export const sandboxNotificationAdapter: NotificationDeliveryAdapter = {
  mode: 'sandbox',
  async send() {
    // Deliberately never performs network calls in Phase 0.
    return { delivered: true, status: 'sent_sandbox' }
  },
}

export async function enqueueNotification(
  db: DbClient,
  actorId: string | null | undefined,
  input: {
    organizationId: string
    storeId?: string | null
    channel: NotificationChannel
    recipient: string
    payload?: Record<string, unknown>
    dedupeKey: string
    templateId?: string | null
    provider?: 'sandbox'
    maxAttempts?: number
  },
) {
  if (!actorId) throw new Error('Not authenticated')
  const { rows } = await db.query<{ result: any }>(
    `SELECT public.enqueue_notification_outbox(
      $1::uuid,$2::uuid,$3::text,$4::text,$5::jsonb,$6::text,$7::uuid,$8::uuid,$9::text,$10::integer
    ) AS result`,
    [
      input.organizationId,
      input.storeId ?? null,
      input.channel,
      input.recipient,
      JSON.stringify(input.payload ?? {}),
      input.dedupeKey,
      crypto.randomUUID(),
      input.templateId ?? null,
      input.provider ?? 'sandbox',
      input.maxAttempts ?? 3,
    ],
  )
  return rows[0].result
}
