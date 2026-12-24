// P11 L01 — Salon & Spa frontend components.
//
// Services, staff, appointment booking, and appointment list UI for the
// salon industry module. Wired to shared UI primitives (Button, TextField,
// DataTable, StatusBadge, Dialog, Tabs) and typed fixtures only — no real
// API calls yet (integrated acceptance waits for U05).
import { useState } from 'react'
import { Button, SelectField, Tabs, TextField } from '../../shared/ui'
import { DataTable } from '../../shared/ui/DataTable'
import { StatusBadge } from '../../shared/ui/Feedback'
import { Dialog } from '../../shared/ui/Dialog'
import { t } from '../../shared/i18n/translations'
import { type Locale } from '../../shared/tokens'
import {
  formatDuration,
  formatSalonPrice,
  timeToMinutes,
  minutesToTime,
  validateSalonAppointmentForm,
  type SalonServiceRow,
  type StaffRow,
  type AppointmentRow,
  type SalonAppointmentForm,
} from './types'

// ── Status badge tone helpers ──────────────────────────────────────────

const APPOINTMENT_STATUS_TONE: Record<
  AppointmentRow['status'],
  'success' | 'warning' | 'error' | 'info'
> = {
  hold: 'info',
  booked: 'success',
  completed: 'info',
  cancelled: 'error',
  no_show: 'warning',
}

const APPOINTMENT_STATUS_LABEL: Record<AppointmentRow['status'], string> = {
  hold: 'Hold',
  booked: 'Booked',
  completed: 'Completed',
  cancelled: 'Cancelled',
  no_show: 'No-show',
}

// ── SalonServiceList ───────────────────────────────────────────────────

export interface SalonServiceListProps {
  services: readonly SalonServiceRow[]
}

export function SalonServiceList({ services }: SalonServiceListProps) {
  const columns = [
    { key: 'name', header: 'Service', render: (r: SalonServiceRow) => r.name },
    {
      key: 'duration',
      header: 'Duration',
      numeric: true,
      render: (r: SalonServiceRow) => formatDuration(r.durationMinutes),
    },
    {
      key: 'price',
      header: 'Price',
      numeric: true,
      render: (r: SalonServiceRow) => formatSalonPrice(r.price),
    },
    {
      key: 'capacity',
      header: 'Capacity',
      numeric: true,
      render: (r: SalonServiceRow) => String(r.capacity),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r: SalonServiceRow) => (
        <StatusBadge
          tone={r.isActive ? 'success' : 'warning'}
          label={r.isActive ? 'Active' : 'Inactive'}
        />
      ),
    },
  ]

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
        Services
      </h2>
      <DataTable
        caption="Salon services"
        columns={columns}
        rows={services}
        getRowKey={(r) => r.id}
        emptyMessage="No services available. Add services to begin taking bookings."
      />
    </div>
  )
}

// ── StaffList ──────────────────────────────────────────────────────────

export interface StaffListProps {
  staff: readonly StaffRow[]
}

export function StaffList({ staff }: StaffListProps) {
  const columns = [
    { key: 'name', header: 'Staff Member', render: (r: StaffRow) => r.name },
    {
      key: 'status',
      header: 'Status',
      render: (r: StaffRow) => (
        <StatusBadge
          tone={r.isActive ? 'success' : 'warning'}
          label={r.isActive ? 'Active' : 'Inactive'}
        />
      ),
    },
  ]

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
        Staff
      </h2>
      <DataTable
        caption="Salon staff"
        columns={columns}
        rows={staff}
        getRowKey={(r) => r.id}
        emptyMessage="No staff members available."
      />
    </div>
  )
}

// ── AppointmentBook ────────────────────────────────────────────────────

export interface AppointmentBookProps {
  locale: Locale
  services: readonly SalonServiceRow[]
  staff: readonly StaffRow[]
  onBook: (form: SalonAppointmentForm) => void
}

export function AppointmentBook({
  locale,
  services,
  staff,
  onBook,
}: AppointmentBookProps) {
  const [form, setForm] = useState<SalonAppointmentForm>({
    serviceId: null,
    staffId: null,
    date: '',
    time: '',
    notes: '',
  })
  const [error, setError] = useState<string | null>(null)

  const handleChange = (
    key: keyof SalonAppointmentForm,
    value: string,
  ) => {
    setError(null)
    setForm({ ...form, [key]: value })
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    const validation = validateSalonAppointmentForm(form)
    if (!validation.ok) {
      setError(validation.error ?? 'Invalid booking')
      return
    }
    onBook({ ...form })
  }

  const serviceOptions = services.map((s) => ({
    value: s.id,
    label: `${s.name} — ${formatDuration(s.durationMinutes)} · ${formatSalonPrice(s.price)}`,
  }))
  const staffOptions = staff.map((s) => ({ value: s.id, label: s.name }))

  return (
    <div className="rounded-lg border border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surface,#ffffff)] p-5 shadow-sm space-y-4">
      <h2 className="text-lg font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
        {t(locale, 'salon.bookAppointment')}
      </h2>
      {error && (
        <div className="mb-3 p-2 rounded text-xs text-[var(--udbhav-error,#dc2626)] bg-[var(--udbhav-errorBackground,#fef2f2)]">
          {error}
        </div>
      )}
      <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="sm:col-span-1">
          <SelectField
            label={t(locale, 'salon.selectService')}
            required
            options={serviceOptions}
            value={form.serviceId ?? ''}
            onChange={(e) => handleChange('serviceId', e.target.value)}
          />
        </div>
        <div className="sm:col-span-1">
          <SelectField
            label={t(locale, 'salon.selectStaff')}
            required
            options={staffOptions}
            value={form.staffId ?? ''}
            onChange={(e) => handleChange('staffId', e.target.value)}
          />
        </div>
        <div className="sm:col-span-1">
          <TextField
            label={t(locale, 'salon.dateTime')}
            type="date"
            required
            value={form.date}
            onChange={(e) => handleChange('date', e.target.value)}
          />
        </div>
        <div className="sm:col-span-1">
          <TextField
            label="Time"
            type="time"
            required
            value={form.time}
            onChange={(e) => handleChange('time', e.target.value)}
          />
        </div>
        <div className="col-span-2 sm:col-span-2">
          <TextField
            label="Notes (optional)"
            value={form.notes}
            onChange={(e) => handleChange('notes', e.target.value)}
          />
        </div>
        <div className="col-span-3 sm:col-span-2 lg:col-span-1 flex justify-end pt-1">
          <Button variant="primary" type="submit">
            {t(locale, 'salon.bookAppointment')}
          </Button>
        </div>
      </form>
    </div>
  )
}

// ── AppointmentList ────────────────────────────────────────────────────

export interface AppointmentListProps {
  appointments: readonly AppointmentRow[]
  locale: Locale
  onReschedule?: (id: string) => void
  onCancel?: (id: string) => void
}

export function AppointmentList({
  appointments,
  locale,
  onReschedule,
  onCancel,
}: AppointmentListProps) {
  const columns = [
    { key: 'staff', header: 'Staff', render: (r: AppointmentRow) => r.staffName },
    {
      key: 'service',
      header: 'Service',
      render: (r: AppointmentRow) => r.serviceName ?? '—',
    },
    {
      key: 'startsAt',
      header: 'Starts At',
      render: (r: AppointmentRow) => r.startsAt.slice(11, 16),
    },
    {
      key: 'endsAt',
      header: 'Ends At',
      render: (r: AppointmentRow) => r.endsAt.slice(11, 16),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r: AppointmentRow) => (
        <StatusBadge
          tone={APPOINTMENT_STATUS_TONE[r.status]}
          label={APPOINTMENT_STATUS_LABEL[r.status]}
        />
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (r: AppointmentRow) => (
        <div className="flex gap-2">
          {r.status === 'booked' || r.status === 'hold' ? (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onReschedule?.(r.id)}
                disabled={!onReschedule}
              >
                {t(locale, 'salon.reschedule')}
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={() => onCancel?.(r.id)}
                disabled={!onCancel}
              >
                {t(locale, 'salon.cancel')}
              </Button>
            </>
          ) : (
            <span className="text-xs text-[var(--udbhav-foregroundSecondary,#57534e)]">—</span>
          )}
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
        Bookings
      </h2>
      <DataTable
        caption="Salon appointments"
        columns={columns}
        rows={appointments}
        getRowKey={(r) => r.id}
        emptyMessage="No appointments booked yet."
      />
    </div>
  )
}

// ── SalonApp container ─────────────────────────────────────────────────

export interface SalonAppProps {
  locale: Locale
}

export function SalonApp({ locale }: SalonAppProps) {
  const [activeTab, setActiveTab] = useState<'services' | 'staff' | 'bookings'>('services')
  const [bookDialogOpen, setBookDialogOpen] = useState(false)
  const [rescheduleDialogOpen, setRescheduleDialogOpen] = useState(false)
  const [rescheduleId, setRescheduleId] = useState<string | null>(null)

  const [services] = useState<SalonServiceRow[]>([
    {
      id: 'svc-1',
      name: 'Haircut',
      durationMinutes: 30,
      price: 300,
      capacity: 1,
      isActive: true,
    },
    {
      id: 'svc-2',
      name: 'Haircut + Beard Trim',
      durationMinutes: 45,
      price: 500,
      capacity: 1,
      isActive: true,
    },
    {
      id: 'svc-3',
      name: 'Facial',
      durationMinutes: 60,
      price: 800,
      capacity: 1,
      isActive: true,
    },
    {
      id: 'svc-4',
      name: 'Full Body Massage',
      durationMinutes: 90,
      price: 1500,
      capacity: 1,
      isActive: true,
    },
    {
      id: 'svc-5',
      name: 'Bridal Makeup',
      durationMinutes: 120,
      price: 3500,
      capacity: 1,
      isActive: true,
    },
  ])

  const [staff] = useState<StaffRow[]>([
    { id: 'staff-1', name: 'Priya Sharma', isActive: true },
    { id: 'staff-2', name: 'Rohan Mehta', isActive: true },
    { id: 'staff-3', name: 'Anita Desai', isActive: true },
  ])

  const [appointments, setAppointments] = useState<AppointmentRow[]>([
    {
      id: 'appt-1',
      staffId: 'staff-1',
      staffName: 'Priya Sharma',
      serviceId: 'svc-1',
      serviceName: 'Haircut',
      startsAt: '2026-12-24T10:00:00+05:30',
      endsAt: '2026-12-24T10:30:00+05:30',
      status: 'booked',
      notes: '',
    },
    {
      id: 'appt-2',
      staffId: 'staff-2',
      staffName: 'Rohan Mehta',
      serviceId: 'svc-3',
      serviceName: 'Facial',
      startsAt: '2026-12-24T14:00:00+05:30',
      endsAt: '2026-12-24T15:00:00+05:30',
      status: 'hold',
      notes: 'First-time client',
    },
    {
      id: 'appt-3',
      staffId: 'staff-3',
      staffName: 'Anita Desai',
      serviceId: 'svc-4',
      serviceName: 'Full Body Massage',
      startsAt: '2026-12-25T11:00:00+05:30',
      endsAt: '2026-12-25T12:30:00+05:30',
      status: 'booked',
      notes: '',
    },
  ])

  const handleBook = (form: SalonAppointmentForm) => {
    // Validation already rejects empty fields; narrow for the typed row.
    if (!form.staffId) return
    const duration = services.find((s) => s.id === form.serviceId)?.durationMinutes ?? 30
    const startMinutes = timeToMinutes(form.time)
    const endMinutes = startMinutes + duration
    const newAppt: AppointmentRow = {
      id: `appt-${String(Date.now())}`,
      staffId: form.staffId,
      staffName: staff.find((s) => s.id === form.staffId)?.name ?? '',
      serviceId: form.serviceId,
      serviceName: services.find((s) => s.id === form.serviceId)?.name ?? null,
      startsAt: `${form.date}T${form.time}:00+05:30`,
      endsAt: `${form.date}T${minutesToTime(endMinutes)}:00+05:30`,
      status: 'booked',
      notes: form.notes,
    }
    setAppointments([...appointments, newAppt])
    setBookDialogOpen(false)
    setFormReset()
  }

  let formReset = () => {}
  const setFormReset = () => {
    formReset()
  }
  // reset form via key is not trivial; just clear via state in dialog close handled below

  const handleReschedule = (id: string) => {
    setRescheduleId(id)
    setRescheduleDialogOpen(true)
  }

  const handleCancel = (id: string) => {
    if (!confirm('Cancel this appointment?')) return
    setAppointments(appointments.filter((a) => a.id !== id))
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
            {t(locale, 'salon.title')}
          </h1>
          <p className="text-sm text-[var(--udbhav-foregroundSecondary,#57534e)]">
            Salon & spa scheduling for your customers
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" onClick={() => setBookDialogOpen(true)}>
            {t(locale, 'salon.book')}
          </Button>
        </div>
      </div>

      <Tabs
        ariaLabel="Salon & Spa tabs"
        items={[
          {
            id: 'services',
            label: t(locale, 'salon.services'),
            content: <SalonServiceList services={services} />,
          },
          {
            id: 'staff',
            label: t(locale, 'salon.staff'),
            content: <StaffList staff={staff} />,
          },
          {
            id: 'bookings',
            label: t(locale, 'salon.bookings'),
            content: (
              <AppointmentList
                appointments={appointments}
                locale={locale}
                onReschedule={handleReschedule}
                onCancel={handleCancel}
              />
            ),
          },
        ]}
        activeId={activeTab}
        onChange={(id) => setActiveTab(id as 'services' | 'staff' | 'bookings')}
      />

      <Dialog
        open={bookDialogOpen}
        title={t(locale, 'salon.bookAppointment')}
        onClose={() => setBookDialogOpen(false)}
      >
        <AppointmentBook
          locale={locale}
          services={services}
          staff={staff}
          onBook={handleBook}
        />
      </Dialog>

      <Dialog
        open={rescheduleDialogOpen}
        title={t(locale, 'salon.reschedule')}
        onClose={() => setRescheduleDialogOpen(false)}
      >
        <div className="text-sm text-[var(--udbhav-foregroundSecondary,#57534e)]">
          Reschedule appointment {rescheduleId ?? ''}. New slot selection coming in U05.
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={() => setRescheduleDialogOpen(false)}>
            {t(locale, 'common.close')}
          </Button>
        </div>
      </Dialog>
    </div>
  )
}

// Re-export validate helper used by the route/tests
export { validateSalonAppointmentForm } from './types'
