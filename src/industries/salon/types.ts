// P11 L01 — Salon & Spa frontend domain types.
//
// Salon-specific domain concepts layered on the shared catalogue (E04) and
// scheduling (E12) engines, re-exporting the backend contract types where
// applicable and adding view-row / form types for the UI.
import type {
  SalonService,
  StaffMember,
  SalonAppointment,
  SalonErrorCode,
} from '../../modules/salon/types'

export interface SalonServiceRow {
  id: string
  name: string
  durationMinutes: number
  price: number
  capacity: number
  isActive: boolean
}

export interface StaffRow {
  id: string
  name: string
  isActive: boolean
}

export interface AppointmentRow {
  id: string
  staffId: string
  staffName: string
  serviceId: string | null
  serviceName: string | null
  startsAt: string
  endsAt: string
  status: 'hold' | 'booked' | 'completed' | 'cancelled' | 'no_show'
  notes: string
}

/** Form input for booking a salon appointment. */
export interface SalonAppointmentForm {
  serviceId: string | null
  staffId: string | null
  date: string // YYYY-MM-DD
  time: string // HH:MM
  notes: string
}

export type { SalonService, StaffMember, SalonAppointment, SalonErrorCode }

/** Map a backend SalonService to a view row. */
export function toSalonServiceRow(service: SalonService): SalonServiceRow {
  return {
    id: service.id,
    name: service.name,
    durationMinutes: service.durationMinutes,
    price: service.price,
    capacity: service.capacity,
    isActive: service.isActive,
  }
}

/** Map a backend StaffMember to a view row. */
export function toStaffRow(staff: StaffMember): StaffRow {
  return {
    id: staff.id,
    name: staff.name,
    isActive: staff.isActive,
  }
}

/** Map a backend SalonAppointment plus related names to a view row. */
export function toAppointmentRow(
  appointment: SalonAppointment,
  staffName: string,
  serviceName: string | null,
): AppointmentRow {
  return {
    id: appointment.id,
    staffId: appointment.resourceId,
    staffName,
    serviceId: appointment.serviceId,
    serviceName,
    startsAt: appointment.startsAt,
    endsAt: appointment.endsAt,
    status: appointment.status,
    notes: appointment.notes,
  }
}

/** Format price in INR with two decimals. */
export function formatSalonPrice(price: number): string {
  return `₹${Number.isFinite(price) ? price : 0}.00`
}

/** Format duration minutes as HH:MM or just minutes. */
export function formatDuration(minutes: number): string {
  if (minutes >= 60) {
    const h = Math.floor(minutes / 60)
    const m = minutes % 60
    return m > 0 ? `${h}h ${m}m` : `${h}h`
  }
  return `${minutes} min`
}

/** Parse HH:MM time string to minutes since midnight. */
export function timeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number)
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0)
}

/** Format minutes since midnight to HH:MM. */
export function minutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60)
    .toString()
    .padStart(2, '0')
  const m = (minutes % 60).toString().padStart(2, '0')
  return `${h}:${m}`
}

/** Validate the booking form before submission. */
export function validateSalonAppointmentForm(form: SalonAppointmentForm): {
  ok: boolean
  error?: string
} {
  if (!form.serviceId) return { ok: false, error: 'Select a service' }
  if (!form.staffId) return { ok: false, error: 'Select a staff member' }
  if (!form.date) return { ok: false, error: 'Select a date' }
  if (!form.time) return { ok: false, error: 'Select a time' }
  return { ok: true }
}
