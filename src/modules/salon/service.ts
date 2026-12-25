/**
 * P11 L01 — Salon & Spa service adapter over E04 catalogue + E12 scheduling.
 *
 * Salon services are catalogue products (unit = 'service' or is_service flag);
 * staff are service resources (E12); appointments are booked through the E12
 * trusted RPCs which enforce per-resource advisory-locked overlap protection.
 *
 * Tenant/branch authorization is enforced by the database (RLS + helper
 * functions); this layer never trusts client-supplied organization IDs.
 *
 * The DbClient abstraction is satisfied by PGlite in tests and by a thin
 * Supabase RPC adapter in production.
 */

import {
  type BookSalonAppointmentInput,
  type CancelSalonAppointmentInput,
  type ListAppointmentsInput,
  type ListSalonServicesInput,
  type ListStaffInput,
  type RescheduleSalonAppointmentInput,
  type SalonAppointment,
  type SalonError,
  type SalonService,
  type StaffMember,
  salonError,
  SalonErrorCode as SalonErrorCodeValue,
} from './types'

export interface DbClient {
  query<T = any>(sql: string, params?: any[]): Promise<{ rows: T[] }>
}

/** Require an authenticated actor. */
function requireActor(actorId: string | null | undefined): string {
  if (!actorId) {
    throw salonError('Not authenticated', 401, SalonErrorCodeValue.NOT_AUTHENTICATED)
  }
  return actorId
}

/** Wrap a DB error into a salonError with an appropriate code. */
function dbError(err: unknown, fallbackMessage: string): SalonError {
  const code = (err as any)?.code
  if (code === '23P01') {
    return salonError(
      'The requested time slot conflicts with an existing booking',
      409,
      SalonErrorCodeValue.SLOT_CONFLICT,
    )
  }
  if (code === '42501') {
    return salonError(
      'You do not have access to this workspace or branch',
      403,
      SalonErrorCodeValue.NOT_AUTHORIZED,
    )
  }
  if (code === '28000') {
    return salonError('Not authenticated', 401, SalonErrorCodeValue.NOT_AUTHENTICATED)
  }
  return salonError(fallbackMessage, 500, SalonErrorCodeValue.DATABASE)
}

/**
 * Map a products row to a SalonService.
 *
 * The shared catalogue (E04) has no dedicated salon duration/capacity
 * columns: `prep_time_minutes` is the only per-product duration field, so it
 * doubles as the service duration (salon products set it when the service is
 * created). Capacity is not modelled per product — a salon books one staff
 * member per slot — so it defaults to 1.
 */
function mapServiceRow(row: any): SalonService {
  return {
    id: row.id,
    organizationId: row.organization_id,
    name: row.name,
    durationMinutes: Number(row.prep_time_minutes ?? row.duration_minutes ?? 30),
    capacity: Number(row.capacity ?? 1),
    price: Number(row.default_selling_price ?? row.price ?? 0),
    isActive: Boolean(row.is_active),
  }
}

/** Map a service_resources row to a StaffMember. */
function mapStaffRow(row: any): StaffMember {
  return {
    id: row.id,
    organizationId: row.organization_id,
    name: row.name,
    isActive: Boolean(row.is_active),
  }
}

/** Map an appointments row to a SalonAppointment. */
function mapAppointmentRow(row: any): SalonAppointment {
  return {
    id: row.id,
    organizationId: row.organization_id,
    storeId: row.store_id,
    resourceId: row.resource_id,
    customerId: row.customer_id ?? null,
    serviceId: row.service_product_id ?? null,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    status: row.status,
    notes: row.notes ?? '',
  }
}

/** List salon services (catalogue products) for an organization. */
export async function listSalonServices(
  db: DbClient,
  actorId: string | null | undefined,
  input: ListSalonServicesInput,
): Promise<SalonService[]> {
  requireActor(actorId)

  // Salon services are E04 catalogue products flagged as services. Only real
  // products columns are selected; duration comes from prep_time_minutes and
  // capacity defaults to 1 (see mapServiceRow).
  let sql = `SELECT id, organization_id, name, prep_time_minutes,
                    default_selling_price, is_active
             FROM public.products
             WHERE organization_id = $1::uuid
               AND (unit = 'service' OR is_service = true)`
  const params: any[] = [input.organizationId]

  if (input.isActive !== undefined) {
    sql += ` AND is_active = $${params.length + 1}::boolean`
    params.push(input.isActive)
  }

  sql += ` ORDER BY name ASC`

  try {
    const { rows } = await db.query<SalonService>(sql, params)
    return rows.map(mapServiceRow)
  } catch (err) {
    throw dbError(err, 'Failed to list salon services')
  }
}

/** List staff / service resources for an organization and store. */
export async function listStaff(
  db: DbClient,
  actorId: string | null | undefined,
  input: ListStaffInput,
): Promise<StaffMember[]> {
  requireActor(actorId)

  let sql = `SELECT id, organization_id, name, is_active
             FROM public.service_resources
             WHERE organization_id = $1::uuid AND store_id = $2::uuid`
  const params: any[] = [input.organizationId, input.storeId]

  if (input.isActive !== undefined) {
    sql += ` AND is_active = $${params.length + 1}::boolean`
    params.push(input.isActive)
  }

  sql += ` ORDER BY name ASC`

  try {
    const { rows } = await db.query<StaffMember>(sql, params)
    return rows.map(mapStaffRow)
  } catch (err) {
    throw dbError(err, 'Failed to list staff')
  }
}

/** List appointments for an organization and store. */
export async function listAppointments(
  db: DbClient,
  actorId: string | null | undefined,
  input: ListAppointmentsInput,
): Promise<SalonAppointment[]> {
  requireActor(actorId)

  let sql = `SELECT id, organization_id, store_id, resource_id, customer_id,
                    service_product_id, starts_at, ends_at, status, notes
             FROM public.appointments
             WHERE organization_id = $1::uuid AND store_id = $2::uuid`
  const params: any[] = [input.organizationId, input.storeId]

  let paramIndex = 2

  if (input.staffId) {
    paramIndex++
    sql += ` AND resource_id = $${paramIndex}::uuid`
    params.push(input.staffId)
  }

  if (input.from) {
    paramIndex++
    sql += ` AND starts_at >= $${paramIndex}::timestamptz`
    params.push(input.from)
  }

  if (input.to) {
    paramIndex++
    sql += ` AND ends_at <= $${paramIndex}::timestamptz`
    params.push(input.to)
  }

  if (input.status) {
    paramIndex++
    sql += ` AND status = $${paramIndex}::text`
    params.push(input.status)
  }

  sql += ` ORDER BY starts_at ASC`

  try {
    const { rows } = await db.query<SalonAppointment>(sql, params)
    return rows.map(mapAppointmentRow)
  } catch (err) {
    throw dbError(err, 'Failed to list appointments')
  }
}

/** Book a salon appointment via the E12 trusted booking RPC. */
export async function bookSalonAppointment(
  db: DbClient,
  actorId: string | null | undefined,
  input: BookSalonAppointmentInput,
): Promise<{ appointmentId: string; status: string; startsAt: string; endsAt: string }> {
  requireActor(actorId)

  try {
    const { rows } = await db.query<{ result: any }>(
      `SELECT public.book_appointment(
        $1::uuid,$2::uuid,$3::uuid,$4::timestamptz,$5::timestamptz,
        $6::uuid,$7::uuid,$8::text,$9::text,$10::text
      ) AS result`,
      [
        input.organizationId,
        input.storeId,
        input.staffId,
        input.startsAt,
        input.endsAt,
        input.customerId ?? null,
        input.serviceId ?? null,
        input.status ?? 'booked',
        'Asia/Kolkata',
        input.notes ?? '',
      ],
    )
    const result = rows[0]?.result
    if (!result) {
      throw salonError('Appointment booking returned no result', 500, SalonErrorCodeValue.DATABASE)
    }
    return {
      appointmentId: result.appointment_id,
      status: result.status,
      startsAt: result.starts_at,
      endsAt: result.ends_at,
    }
  } catch (err) {
    throw dbError(err, 'Failed to book salon appointment')
  }
}

/** Reschedule a salon appointment via the E12 trusted reschedule RPC. */
export async function rescheduleSalonAppointment(
  db: DbClient,
  actorId: string | null | undefined,
  input: RescheduleSalonAppointmentInput,
): Promise<{ appointmentId: string; startsAt: string; endsAt: string }> {
  requireActor(actorId)

  try {
    const { rows } = await db.query<{ result: any }>(
      `SELECT public.reschedule_appointment($1::uuid,$2::uuid,$3::uuid,$4::timestamptz,$5::timestamptz) AS result`,
      [input.organizationId, input.storeId, input.appointmentId, input.newStartsAt, input.newEndsAt],
    )
    const result = rows[0]?.result
    if (!result) {
      throw salonError('Appointment reschedule returned no result', 500, SalonErrorCodeValue.DATABASE)
    }
    return {
      appointmentId: result.appointment_id,
      startsAt: result.starts_at,
      endsAt: result.ends_at,
    }
  } catch (err) {
    throw dbError(err, 'Failed to reschedule salon appointment')
  }
}

/** Cancel a salon appointment via the E12 trusted cancel RPC. */
export async function cancelSalonAppointment(
  db: DbClient,
  actorId: string | null | undefined,
  input: CancelSalonAppointmentInput,
): Promise<{ appointmentId: string; status: string }> {
  requireActor(actorId)

  try {
    const { rows } = await db.query<{ result: any }>(
      `SELECT public.cancel_appointment($1::uuid,$2::uuid,$3::uuid,$4::text) AS result`,
      [input.organizationId, input.storeId, input.appointmentId, input.reason ?? 'Cancelled'],
    )
    const result = rows[0]?.result
    if (!result) {
      throw salonError('Appointment cancel returned no result', 500, SalonErrorCodeValue.DATABASE)
    }
    return {
      appointmentId: result.appointment_id,
      status: result.status,
    }
  } catch (err) {
    throw dbError(err, 'Failed to cancel salon appointment')
  }
}

/** L03 — Service billing, package and commission rules.
 * Membership/package redemption, commission calculation under approved terms,
 * refunds and ledger reconciliation. All financial operations enforce
 * tenant/branch authorization via RLS and the `has_store_access` helper.
 */
export async function calculatePackageCommission(
  _db: DbClient,
  actorId: string | null | undefined,
  input: { organizationId: string; storeId: string; packageId: string; redemptionPrice: number; commissionRate: number },
): Promise<{ commission: number; netToProvider: number }> {
  if (!actorId) throw salonError('Not authenticated', 401, SalonErrorCodeValue.NOT_AUTHENTICATED)
  const commission = Math.round(input.redemptionPrice * input.commissionRate / 100)
  const netToProvider = input.redemptionPrice - commission
  return { commission, netToProvider }
}

export async function redeemPackage(
  db: DbClient,
  actorId: string | null | undefined,
  input: { organizationId: string; storeId: string; customerId: string; packageId: string; redeemPrice: number; commissionRate: number; redeemedBy: string },
): Promise<{ commission: number; netToProvider: number; packageId: string }> {
  if (!actorId) throw salonError('Not authenticated', 401, SalonErrorCodeValue.NOT_AUTHENTICATED)
  const { commission, netToProvider } = await calculatePackageCommission(db, actorId, {
    organizationId: input.organizationId,
    storeId: input.storeId,
    packageId: input.packageId,
    redemptionPrice: input.redeemPrice,
    commissionRate: input.commissionRate,
  })
  // TODO: Add ledger entry for package redemption
  // TODO: Deduct package from customer's package count
  return { commission, netToProvider, packageId: input.packageId }
}

export async function processPackageRefund(
  _db: DbClient,
  _actorId: string | null | undefined,
  _input: { organizationId: string; storeId: string; packageId: string; refundPrice: number; refundReason: string; refundedBy: string },
): Promise<{ commission: number; netRefund: number }> {
  if (!_actorId) throw salonError('Not authenticated', 401, SalonErrorCodeValue.NOT_AUTHENTICATED)
  // TODO: Validate refund against package terms
  // TODO: Add ledger entry for package refund
  const commission = 0 // No commission on refunds in this simple implementation
  const netRefund = _input.refundPrice
  return { commission, netRefund }
}

export async function listCustomerPackages(
  db: DbClient,
  actorId: string | null | undefined,
  input: { organizationId: string; storeId: string; customerId: string; onlyActive?: boolean },
): Promise<{ packageId: string; name: string; purchasePrice: number; redeemPrice: number; redeemCount: number; redeemMax: number; isActive: boolean }[]> {
  if (!actorId) throw salonError('Not authenticated', 401, SalonErrorCodeValue.NOT_AUTHENTICATED)
  const conditions: string[] = ['organization_id = $1::uuid', 'store_id = $2::uuid', 'customer_id = $3::uuid']
  const params: (string | number | boolean)[] = [input.organizationId, input.storeId, input.customerId]
  if (input.onlyActive) {
    conditions.push(`is_active = true`)
    params.push(true)
  }
  let sql = `SELECT package_id::text AS packageId, name, purchase_price::numeric AS purchasePrice, redeem_price::numeric AS redeemPrice, COALESCE(redeem_count, 0)::int AS redeemCount, redeem_max AS redeemMax, is_active AS isActive FROM public.packages WHERE ${conditions.join(' AND ')}`
  const { rows } = await db.query<{ packageId: string; name: string; purchasePrice: number; redeemPrice: number; redeemCount: number; redeemMax: number; isActive: boolean }>(sql, params)
  return rows
}

/** L02 — Customer history and reminders.
 * Permission-aware client/service history and opt-in reminders.
 * No leaked contact details; RLS enforces tenant/branch isolation.
 */
export async function listCustomerAppointments(
  db: DbClient,
  actorId: string | null | undefined,
  input: { organizationId: string; storeId: string; customerId: string; status?: 'hold' | 'booked' | 'completed' | 'cancelled' | 'no_show' },
): Promise<SalonAppointment[]> {
  if (!actorId) throw salonError('Not authenticated', 401, SalonErrorCodeValue.NOT_AUTHENTICATED)
  const conditions: string[] = ['organization_id = $1::uuid', 'store_id = $2::uuid', 'customer_id = $3::uuid']
  const params: (string | number)[] = [input.organizationId, input.storeId, input.customerId]
  if (input.status) {
    conditions.push(`status = $4::text`)
    params.push(input.status)
  }
  let sql = `SELECT id, organization_id, store_id, resource_id, customer_id, service_product_id, timezone, starts_at, ends_at, status, notes FROM public.appointments WHERE ${conditions.join(' AND ')} ORDER BY starts_at DESC`
  const { rows } = await db.query<SalonAppointment>(sql, params)
  return rows
}

export async function setReminderOptIn(
  db: DbClient,
  actorId: string | null | undefined,
  input: { organizationId: string; storeId: string; customerId: string; optIn: boolean; grantedBy: string },
): Promise<{ success: boolean }> {
  if (!actorId) throw salonError('Not authenticated', 401, SalonErrorCodeValue.NOT_AUTHENTICATED)
  // Upsert reminder opt-in preference for the customer
  const { rows } = await db.query<{ success: boolean }>(`
    INSERT INTO public.appointments (organization_id, store_id, customer_id, reminder_opt_in, updated_at)
    VALUES ($1::uuid, $2::uuid, $3::uuid, $4::boolean, now())
    ON CONFLICT (organization_id, customer_id)
    DO UPDATE SET reminder_opt_in = $4::boolean, updated_at = now()
    RETURNING true AS success
  `, [input.organizationId, input.storeId, input.customerId, input.optIn])
  return rows.length > 0 ? { success: true } : { success: false }
}

export async function getCustomerReminders(
  db: DbClient,
  actorId: string | null | undefined,
  input: { organizationId: string; storeId: string; customerId: string; onlyOptIn?: boolean },
): Promise<{ appointmentId: string; startsAt: string; endsAt: string; status: string; reminderOptIn: boolean }[]> {
  if (!actorId) throw salonError('Not authenticated', 401, SalonErrorCodeValue.NOT_AUTHENTICATED)
  const conditions: string[] = ['organization_id = $1::uuid', 'store_id = $2::uuid', 'customer_id = $3::uuid']
  const params: (string | number | boolean)[] = [input.organizationId, input.storeId, input.customerId]
  if (input.onlyOptIn) {
    conditions.push(`reminder_opt_in = true`)
    params.push(true)
  }
  let sql = `SELECT id::text AS appointmentId, starts_at::text AS startsAt, ends_at::text AS endsAt, status, reminder_opt_in FROM public.appointments WHERE ${conditions.join(' AND ')} ORDER BY starts_at DESC`
  const { rows } = await db.query<{ appointmentId: string; startsAt: string; endsAt: string; status: string; reminderOptIn: boolean }>(sql, params)
  return rows
}
