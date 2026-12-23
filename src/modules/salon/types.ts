// P11 L01 — Salon & Spa scheduling adapter over E04 catalogue + E12 scheduling.
//
// Services are catalogue products (E04) offered by the salon; staff are
// service resources (E12). Appointments are booked through the E12 trusted
// RPCs which enforce per-resource advisory-locked overlap protection.
//
export type SalonServiceId = string
export type StaffId = string
export type SalonAppointmentId = string
export type OrganizationId = string
export type StoreId = string

export interface SalonService {
  id: SalonServiceId
  organizationId: OrganizationId
  name: string
  durationMinutes: number
  capacity: number
  price: number
  isActive: boolean
}

export interface StaffMember {
  id: StaffId
  organizationId: OrganizationId
  name: string
  isActive: boolean
}

export interface SalonAppointment {
  id: SalonAppointmentId
  organizationId: OrganizationId
  storeId: StoreId
  resourceId: StaffId
  customerId: string | null
  serviceId: SalonServiceId | null
  startsAt: string
  endsAt: string
  status: 'hold' | 'booked' | 'completed' | 'cancelled' | 'no_show'
  notes: string
}

export interface BookSalonAppointmentInput {
  organizationId: OrganizationId
  storeId: StoreId
  staffId: StaffId
  serviceId: SalonServiceId | null
  customerId: string | null
  startsAt: string
  endsAt: string
  status?: 'hold' | 'booked'
  notes?: string
}

export interface RescheduleSalonAppointmentInput {
  organizationId: OrganizationId
  storeId: StoreId
  appointmentId: SalonAppointmentId
  newStartsAt: string
  newEndsAt: string
}

export interface CancelSalonAppointmentInput {
  organizationId: OrganizationId
  storeId: StoreId
  appointmentId: SalonAppointmentId
  reason?: string
}

export interface ListSalonServicesInput {
  organizationId: OrganizationId
  isActive?: boolean
}

export interface ListStaffInput {
  organizationId: OrganizationId
  storeId: StoreId
  isActive?: boolean
}

export interface ListAppointmentsInput {
  organizationId: OrganizationId
  storeId: StoreId
  staffId?: StaffId | null
  from?: string | null
  to?: string | null
  status?: string | null
}

export interface SalonError extends Error {
  readonly status: number
  readonly code: string
}

export function salonError(message: string, status: number, code: string): SalonError {
  const err = new Error(message) as SalonError
  err.status = status
  err.code = code
  return err
}

export const SalonErrorCode = {
  NOT_AUTHENTICATED: 'SALON_NOT_AUTHENTICATED',
  NOT_AUTHORIZED: 'SALON_NOT_AUTHORIZED',
  SERVICE_NOT_FOUND: 'SALON_SERVICE_NOT_FOUND',
  STAFF_NOT_FOUND: 'SALON_STAFF_NOT_FOUND',
  APPOINTMENT_NOT_FOUND: 'SALON_APPOINTMENT_NOT_FOUND',
  SLOT_CONFLICT: 'SALON_SLOT_CONFLICT',
  VALIDATION: 'SALON_VALIDATION_ERROR',
  DATABASE: 'SALON_DATABASE_ERROR',
} as const

export type SalonErrorCode = (typeof SalonErrorCode)[keyof typeof SalonErrorCode]
