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
    customerId?: string | null
    channel: NotificationChannel
    templateKey: string
    recipient: string
    payload?: Record<string, unknown>
    dedupeKey: string
  },
) {
  if (!actorId) throw new Error('Not authenticated')
  const { rows } = await db.query<{ result: any }>(
    `SELECT public.enqueue_notification(
      $1::uuid,$2::uuid,$3::uuid,$4::text,$5::text,$6::text,$7::jsonb,$8::text
    ) AS result`,
    [
      input.organizationId,
      input.storeId ?? null,
      input.customerId ?? null,
      input.channel,
      input.templateKey,
      input.recipient,
      JSON.stringify(input.payload ?? {}),
      input.dedupeKey,
    ],
  )
  return rows[0].result
}
