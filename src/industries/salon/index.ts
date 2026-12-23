// P11 — Salon & Spa industry module public API.
export {
  type SalonServiceRow,
  type StaffRow,
  type AppointmentRow,
  type SalonAppointmentForm,
  formatDuration,
  formatSalonPrice,
  timeToMinutes,
  minutesToTime,
  validateSalonAppointmentForm,
  toSalonServiceRow,
  toStaffRow,
  toAppointmentRow,
} from './types'
export {
  SalonServiceList,
  StaffList,
  AppointmentBook,
  AppointmentList,
  SalonApp,
} from './components'
export { SalonRoute } from './route'
