// P11 L01 — Salon & Spa scheduling acceptance over PGlite.
//
// Proves the L01 claims through src/modules/salon/service.ts (the same
// DbClient-based service the Supabase adapter and route use in production):
// service/staff listing, collision-safe booking (E12 23P01 → SLOT_CONFLICT),
// adjacent-slot semantics, reschedule, cancel-frees-slot, cross-tenant and
// unassigned-branch denial. One PGlite instance per file; every test rolls
// back in its transaction.
import { describe, it, expect, beforeAll, afterAll, aroundEach } from 'vitest'
import type { PGlite, Transaction } from '@electric-sql/pglite'
import { createTestDb, queryAsUser as request, withTestIdentity } from './testDb'
import {
  bookSalonAppointment,
  cancelSalonAppointment,
  listAppointments,
  listSalonServices,
  listStaff,
  rescheduleSalonAppointment,
} from '../modules/salon/service'

const APEX_OWNER = '00000000-0000-0000-0000-000000000001'
const APEX_STAFF1 = '00000000-0000-0000-0000-000000000003' // assigned APEX_STORE_DT only
const STAR_OWNER = '00000000-0000-0000-0000-000000000006'

const APEX_ORG = '10000000-0000-0000-0000-000000000001'
const APEX_STORE_DT = '12000000-0000-0000-0000-000000000001'
const APEX_STORE_WST = '12000000-0000-0000-0000-000000000002'

/** Fixed IST (+05:30) slot instant on 2026-12-25 for HH:MM. */
const slot = (hhmm: string) => `2026-12-25T${hhmm}:00+05:30`

interface SalonFixtures {
  staff: Record<string, string> // name → service_resources.id
  services: Record<string, string> // name → products.id
}

describe('P11 L01 — Salon scheduling via E12 (services, staff, collision-safe bookings)', () => {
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

  /** Service-layer DbClient over the isolated transaction. */
  const client = {
    query: <T,>(sql: string, params?: unknown[]) => db.query<T>(sql, params),
  }
  const asUser = <T,>(userId: string, fn: () => Promise<T>) => withTestIdentity(db, userId, fn)

  function queryAsUser<T = Record<string, unknown>>(userId: string, sql: string, params: unknown[] = []) {
    return request<T>(db, userId, sql, params)
  }

  /** Owner-created staff resources + service-flagged catalogue products. */
  async function seedSalon(): Promise<SalonFixtures> {
    const staffRows = await queryAsUser<{ id: string; name: string }>(APEX_OWNER,
      `INSERT INTO public.service_resources (organization_id, store_id, name, resource_type)
       VALUES ($1::uuid,$2::uuid,'Priya Sharma','staff'),($1::uuid,$2::uuid,'Rohan Mehta','staff')
       RETURNING id, name`,
      [APEX_ORG, APEX_STORE_DT],
    )
    const serviceRows = await queryAsUser<{ id: string; name: string }>(APEX_OWNER,
      `INSERT INTO public.products (organization_id, name, unit, is_service, prep_time_minutes,
                                    default_selling_price, is_taxable, gst_rate)
       VALUES ($1::uuid,'Haircut','service',true,30,300,false,NULL),
              ($1::uuid,'Facial','service',true,60,800,false,NULL)
       RETURNING id, name`,
      [APEX_ORG],
    )
    const staff: Record<string, string> = {}
    for (const row of staffRows) staff[row.name] = row.id
    const services: Record<string, string> = {}
    for (const row of serviceRows) services[row.name] = row.id
    return { staff, services }
  }

  it('owner lists salon services and staff for the branch', async () => {
    await seedSalon()

    const services = await asUser(APEX_OWNER, () =>
      listSalonServices(client, APEX_OWNER, { organizationId: APEX_ORG }))
    expect(services.map(s => s.name)).toEqual(['Facial', 'Haircut']) // ORDER BY name ASC
    const haircut = services.find(s => s.name === 'Haircut')!
    expect(haircut.durationMinutes).toBe(30) // prep_time_minutes drives duration
    expect(haircut.price).toBe(300)
    expect(haircut.capacity).toBe(1)
    expect(haircut.isActive).toBe(true)

    const staff = await asUser(APEX_OWNER, () =>
      listStaff(client, APEX_OWNER, { organizationId: APEX_ORG, storeId: APEX_STORE_DT }))
    expect(staff.map(s => s.name)).toEqual(['Priya Sharma', 'Rohan Mehta'])
    expect(staff.every(s => s.isActive)).toBe(true)

    const activeOnly = await asUser(APEX_OWNER, () =>
      listStaff(client, APEX_OWNER, { organizationId: APEX_ORG, storeId: APEX_STORE_DT, isActive: true }))
    expect(activeOnly).toHaveLength(2)
  })

  it('books an appointment with the correct duration window', async () => {
    const fx = await seedSalon()

    const result = await asUser(APEX_OWNER, () =>
      bookSalonAppointment(client, APEX_OWNER, {
        organizationId: APEX_ORG,
        storeId: APEX_STORE_DT,
        staffId: fx.staff['Priya Sharma'],
        serviceId: fx.services['Haircut'],
        customerId: null,
        startsAt: slot('10:00'),
        endsAt: slot('10:30'),
        status: 'booked',
        notes: 'Trim',
      }))
    expect(result.status).toBe('booked')
    expect(result.appointmentId).toBeTruthy()
    expect(new Date(result.startsAt).getTime()).toBe(new Date(slot('10:00')).getTime())
    expect(new Date(result.endsAt).getTime()).toBe(new Date(slot('10:30')).getTime())

    const appts = await asUser(APEX_OWNER, () =>
      listAppointments(client, APEX_OWNER, { organizationId: APEX_ORG, storeId: APEX_STORE_DT }))
    expect(appts).toHaveLength(1)
    expect(appts[0].resourceId).toBe(fx.staff['Priya Sharma'])
    expect(appts[0].serviceId).toBe(fx.services['Haircut'])
    expect(appts[0].status).toBe('booked')
    expect(appts[0].notes).toBe('Trim')
    expect(new Date(appts[0].startsAt).getTime()).toBe(new Date(slot('10:00')).getTime())
    expect(new Date(appts[0].endsAt).getTime()).toBe(new Date(slot('10:30')).getTime())
  })

  it('rejects an overlapping booking for the same staff with SLOT_CONFLICT', async () => {
    const fx = await seedSalon()
    const priya = fx.staff['Priya Sharma']

    await asUser(APEX_OWNER, () =>
      bookSalonAppointment(client, APEX_OWNER, {
        organizationId: APEX_ORG, storeId: APEX_STORE_DT, staffId: priya, serviceId: null,
        customerId: null, startsAt: slot('10:00'), endsAt: slot('10:30'),
      }))

    // Overlap inside the existing window → conflict.
    await expect(asUser(APEX_OWNER, () =>
      bookSalonAppointment(client, APEX_OWNER, {
        organizationId: APEX_ORG, storeId: APEX_STORE_DT, staffId: priya, serviceId: null,
        customerId: null, startsAt: slot('10:15'), endsAt: slot('10:45'),
      }))).rejects.toMatchObject({ code: 'SALON_SLOT_CONFLICT', status: 409 })

    // Overlap straddling the existing window → conflict.
    await expect(asUser(APEX_OWNER, () =>
      bookSalonAppointment(client, APEX_OWNER, {
        organizationId: APEX_ORG, storeId: APEX_STORE_DT, staffId: priya, serviceId: null,
        customerId: null, startsAt: slot('09:45'), endsAt: slot('10:15'),
      }))).rejects.toMatchObject({ code: 'SALON_SLOT_CONFLICT', status: 409 })

    // Same window for a DIFFERENT staff member is fine (conflict is per resource).
    const other = await asUser(APEX_OWNER, () =>
      bookSalonAppointment(client, APEX_OWNER, {
        organizationId: APEX_ORG, storeId: APEX_STORE_DT,
        staffId: fx.staff['Rohan Mehta'], serviceId: null,
        customerId: null, startsAt: slot('10:15'), endsAt: slot('10:45'),
      }))
    expect(other.status).toBe('booked')
  })

  it('allows adjacent bookings where endsAt equals the next startsAt', async () => {
    const fx = await seedSalon()
    const priya = fx.staff['Priya Sharma']

    await asUser(APEX_OWNER, () =>
      bookSalonAppointment(client, APEX_OWNER, {
        organizationId: APEX_ORG, storeId: APEX_STORE_DT, staffId: priya, serviceId: null,
        customerId: null, startsAt: slot('10:00'), endsAt: slot('10:30'),
      }))

    // E12 overlap predicate is strict (a.starts_at < p_ends_at AND a.ends_at >
    // p_starts_at), so a slot that starts exactly when the previous ends is
    // NOT an overlap and must be accepted.
    const adjacent = await asUser(APEX_OWNER, () =>
      bookSalonAppointment(client, APEX_OWNER, {
        organizationId: APEX_ORG, storeId: APEX_STORE_DT, staffId: priya, serviceId: null,
        customerId: null, startsAt: slot('10:30'), endsAt: slot('11:00'),
      }))
    expect(adjacent.status).toBe('booked')
  })

  it('reschedules to a free slot, allows its own slot, and rejects an occupied one', async () => {
    const fx = await seedSalon()
    const priya = fx.staff['Priya Sharma']

    const booked = await asUser(APEX_OWNER, () =>
      bookSalonAppointment(client, APEX_OWNER, {
        organizationId: APEX_ORG, storeId: APEX_STORE_DT, staffId: priya, serviceId: null,
        customerId: null, startsAt: slot('10:00'), endsAt: slot('10:30'),
      }))

    // Move to a free slot.
    const moved = await asUser(APEX_OWNER, () =>
      rescheduleSalonAppointment(client, APEX_OWNER, {
        organizationId: APEX_ORG, storeId: APEX_STORE_DT,
        appointmentId: booked.appointmentId,
        newStartsAt: slot('14:00'), newEndsAt: slot('14:30'),
      }))
    expect(new Date(moved.startsAt).getTime()).toBe(new Date(slot('14:00')).getTime())
    expect(new Date(moved.endsAt).getTime()).toBe(new Date(slot('14:30')).getTime())

    // Rescheduling onto its own current slot is allowed (RPC excludes self).
    await asUser(APEX_OWNER, () =>
      rescheduleSalonAppointment(client, APEX_OWNER, {
        organizationId: APEX_ORG, storeId: APEX_STORE_DT,
        appointmentId: booked.appointmentId,
        newStartsAt: slot('14:00'), newEndsAt: slot('14:30'),
      }))

    // Occupy a conflicting window, then reschedule onto it → SLOT_CONFLICT.
    await asUser(APEX_OWNER, () =>
      bookSalonAppointment(client, APEX_OWNER, {
        organizationId: APEX_ORG, storeId: APEX_STORE_DT, staffId: priya, serviceId: null,
        customerId: null, startsAt: slot('16:00'), endsAt: slot('16:30'),
      }))
    await expect(asUser(APEX_OWNER, () =>
      rescheduleSalonAppointment(client, APEX_OWNER, {
        organizationId: APEX_ORG, storeId: APEX_STORE_DT,
        appointmentId: booked.appointmentId,
        newStartsAt: slot('16:15'), newEndsAt: slot('16:45'),
      }))).rejects.toMatchObject({ code: 'SALON_SLOT_CONFLICT', status: 409 })

    // The rescheduled row kept its identity and new window.
    const appts = await asUser(APEX_OWNER, () =>
      listAppointments(client, APEX_OWNER, { organizationId: APEX_ORG, storeId: APEX_STORE_DT, staffId: priya }))
    const mine = appts.find(a => a.id === booked.appointmentId)!
    expect(new Date(mine.startsAt).getTime()).toBe(new Date(slot('14:00')).getTime())
  })

  it('cancelling frees the slot for rebooking', async () => {
    const fx = await seedSalon()
    const priya = fx.staff['Priya Sharma']

    await asUser(APEX_OWNER, () =>
      bookSalonAppointment(client, APEX_OWNER, {
        organizationId: APEX_ORG, storeId: APEX_STORE_DT, staffId: priya, serviceId: null,
        customerId: null, startsAt: slot('10:00'), endsAt: slot('10:30'),
      }))
    const second = await asUser(APEX_OWNER, () =>
      bookSalonAppointment(client, APEX_OWNER, {
        organizationId: APEX_ORG, storeId: APEX_STORE_DT, staffId: priya, serviceId: null,
        customerId: null, startsAt: slot('10:30'), endsAt: slot('11:00'),
      }))

    const cancelled = await asUser(APEX_OWNER, () =>
      cancelSalonAppointment(client, APEX_OWNER, {
        organizationId: APEX_ORG, storeId: APEX_STORE_DT,
        appointmentId: second.appointmentId,
        reason: 'Client unwell',
      }))
    expect(cancelled.status).toBe('cancelled')

    // The cancelled window is free again (and still adjacent to the 10:00 slot).
    const rebooked = await asUser(APEX_OWNER, () =>
      bookSalonAppointment(client, APEX_OWNER, {
        organizationId: APEX_ORG, storeId: APEX_STORE_DT, staffId: priya, serviceId: null,
        customerId: null, startsAt: slot('10:30'), endsAt: slot('11:00'),
      }))
    expect(rebooked.status).toBe('booked')

    const all = await asUser(APEX_OWNER, () =>
      listAppointments(client, APEX_OWNER, { organizationId: APEX_ORG, storeId: APEX_STORE_DT }))
    expect(all).toHaveLength(3)
    const active = all.filter(a => a.status === 'booked')
    expect(active).toHaveLength(2)
    expect(all.some(a => a.id === second.appointmentId && a.status === 'cancelled')).toBe(true)
  })

  it('denies cross-tenant booking and reads (Star cannot touch Apex)', async () => {
    const fx = await seedSalon()

    // Star booking into Apex org/store with an Apex staff resource → denied.
    await expect(asUser(STAR_OWNER, () =>
      bookSalonAppointment(client, STAR_OWNER, {
        organizationId: APEX_ORG, storeId: APEX_STORE_DT,
        staffId: fx.staff['Priya Sharma'], serviceId: null, customerId: null,
        startsAt: slot('10:00'), endsAt: slot('10:30'),
      }))).rejects.toMatchObject({ code: 'SALON_NOT_AUTHORIZED', status: 403 })

    // Star listing Apex appointments → RLS hides every row.
    const appts = await asUser(STAR_OWNER, () =>
      listAppointments(client, STAR_OWNER, { organizationId: APEX_ORG, storeId: APEX_STORE_DT }))
    expect(appts).toHaveLength(0)

    // Star listing Apex staff → RLS hides every row.
    const staff = await asUser(STAR_OWNER, () =>
      listStaff(client, STAR_OWNER, { organizationId: APEX_ORG, storeId: APEX_STORE_DT }))
    expect(staff).toHaveLength(0)
  })

  it('denies staff booking or reading in a branch they are not assigned to', async () => {
    const fx = await seedSalon()

    // APEX_STAFF1 is assigned to Downtown only → West booking denied.
    await expect(asUser(APEX_STAFF1, () =>
      bookSalonAppointment(client, APEX_STAFF1, {
        organizationId: APEX_ORG, storeId: APEX_STORE_WST,
        staffId: fx.staff['Priya Sharma'], serviceId: null, customerId: null,
        startsAt: slot('10:00'), endsAt: slot('10:30'),
      }))).rejects.toMatchObject({ code: 'SALON_NOT_AUTHORIZED', status: 403 })

    const staff = await asUser(APEX_STAFF1, () =>
      listStaff(client, APEX_STAFF1, { organizationId: APEX_ORG, storeId: APEX_STORE_WST }))
    expect(staff).toHaveLength(0)

    const appts = await asUser(APEX_STAFF1, () =>
      listAppointments(client, APEX_STAFF1, { organizationId: APEX_ORG, storeId: APEX_STORE_WST }))
    expect(appts).toHaveLength(0)
  })
})