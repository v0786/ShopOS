/** E12 Appointments & reservations service (overlap-safe). */
export interface DbClient {
  query<T = any>(sql: string, params?: any[]): Promise<{ rows: T[] }>
}

export async function bookAppointment(
  db: DbClient,
  actorId: string | null | undefined,
  input: {
    organizationId: string
    storeId: string
    resourceId: string
    startsAt: string
    endsAt: string
    customerId?: string | null
    serviceProductId?: string | null
    status?: 'hold' | 'booked'
    timezone?: string
    notes?: string
  },
) {
  if (!actorId) throw new Error('Not authenticated')
  const { rows } = await db.query<{ result: any }>(
    `SELECT public.book_appointment(
      $1::uuid,$2::uuid,$3::uuid,$4::timestamptz,$5::timestamptz,
      $6::uuid,$7::uuid,$8::text,$9::text,$10::text
    ) AS result`,
    [
      input.organizationId,
      input.storeId,
      input.resourceId,
      input.startsAt,
      input.endsAt,
      input.customerId ?? null,
      input.serviceProductId ?? null,
      input.status ?? 'booked',
      input.timezone ?? 'Asia/Kolkata',
      input.notes ?? '',
    ],
  )
  return rows[0].result
}

export async function rescheduleAppointment(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  storeId: string,
  appointmentId: string,
  newStartsAt: string,
  newEndsAt: string,
) {
  if (!actorId) throw new Error('Not authenticated')
  const { rows } = await db.query<{ result: any }>(
    `SELECT public.reschedule_appointment($1::uuid,$2::uuid,$3::uuid,$4::timestamptz,$5::timestamptz) AS result`,
    [organizationId, storeId, appointmentId, newStartsAt, newEndsAt],
  )
  return rows[0].result
}

export async function cancelAppointment(
  db: DbClient,
  actorId: string | null | undefined,
  organizationId: string,
  storeId: string,
  appointmentId: string,
  reason = 'Cancelled',
) {
  if (!actorId) throw new Error('Not authenticated')
  const { rows } = await db.query<{ result: any }>(
    `SELECT public.cancel_appointment($1::uuid,$2::uuid,$3::uuid,$4::text) AS result`,
    [organizationId, storeId, appointmentId, reason],
  )
  return rows[0].result
}
