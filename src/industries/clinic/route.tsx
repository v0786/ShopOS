// P10 C02/C03 — Clinic route.
//
// Entry point for clinic workflows: dashboard & patient queue, patient register,
// doctor register, visit history and prescriptions. Wired to shared E12
// appointments and the clinic service layer over Supabase. Clinical records are
// segregated from ordinary CRM and bounded to the clinic tenant/branch.
import { useState, useCallback, useEffect } from 'react'
import { useWorkspace } from '../../app/providers/workspace-provider'
import { useNavigate } from '../../app/router'
import {
  Button,
  TextField,
  SelectField,
  Dialog,
  DataTable,
  StatusBadge,
  NotificationBanner,
} from '../../shared/ui'
import { StatePanel, formatDateTimeIST, t } from '../../shared/patterns'
import { type Locale } from '../../shared/tokens'
import {
  getClinicDashboardStatsSupabase,
  listClinicQueueSupabase,
  listClinicPatientsSupabase,
  createClinicPatientSupabase,
  listClinicDoctorsSupabase,
  createClinicDoctorSupabase,
  listClinicVisitsSupabase,
  createClinicVisitSupabase,
  listClinicPrescriptionsSupabase,
  createClinicPrescriptionSupabase,
  type ClinicPatientInput,
  type ClinicDoctorInput,
  type ClinicVisitInput,
  type ClinicPrescriptionInput,
  type ClinicQueueEntry,
  type ClinicDashboardStats,
} from './index'
import { DIAGNOSTIC_TEST_CATALOGUE, DIAGNOSTIC_TEST_CATALOGUE_META } from './diagnosticCatalogue.seed'

function statusBadge(status: string) {
  const tone: 'success' | 'warning' | 'error' | 'info' =
    status === 'completed' ? 'success'
    : status === 'in_progress' ? 'warning'
    : status === 'cancelled' || status === 'no_show' ? 'error'
    : 'info'
  return <StatusBadge tone={tone} label={status} />
}

export function ClinicRoute({ locale }: { locale: Locale }) {
  const context = useWorkspace()
  const navigate = useNavigate()
  const organization = context?.workspace?.organization
  const store = context?.store
  const role = context?.workspace?.role

  const [tab, setTab] = useState<'dashboard' | 'patients' | 'doctors' | 'visits' | 'prescriptions' | 'diagnostics' | 'departments' | 'schedules'>('dashboard')
  const [diagnosticQuery, setDiagnosticQuery] = useState('')
  const [departments, setDepartments] = useState<any[]>([])
  const [departmentForm, setDepartmentForm] = useState<{ name: string; description: string }>({ name: '', description: '' })
  const [departmentError, setDepartmentError] = useState('')
  const [addDepartmentOpen, setAddDepartmentOpen] = useState(false)
  const [schedules, setSchedules] = useState<any[]>([])
  const [scheduleForm, setScheduleForm] = useState<{ doctorId: string; dayOfWeek: number; startTime: string; endTime: string }>({ doctorId: '', dayOfWeek: 1, startTime: '09:00', endTime: '17:00' })
  const [scheduleError, setScheduleError] = useState('')
  const [addScheduleOpen, setAddScheduleOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [stats, setStats] = useState<ClinicDashboardStats>({
    patientsToday: 0, visitsToday: 0, pendingQueue: 0, completedToday: 0,
  })
  const [queue, setQueue] = useState<ClinicQueueEntry[]>([])
  const [patients, setPatients] = useState<any[]>([])
  const [doctors, setDoctors] = useState<any[]>([])
  const [visits, setVisits] = useState<any[]>([])
  const [prescriptions, setPrescriptions] = useState<any[]>([])

  // Modals
  const [addPatientOpen, setAddPatientOpen] = useState(false)
  const [addDoctorOpen, setAddDoctorOpen] = useState(false)
  const [addVisitOpen, setAddVisitOpen] = useState(false)
  const [addPrescriptionOpen, setAddPrescriptionOpen] = useState(false)

  // Form state
  const [patientForm, setPatientForm] = useState<ClinicPatientInput>({ name: '' })
  const [patientError, setPatientError] = useState('')
  const [doctorForm, setDoctorForm] = useState<ClinicDoctorInput>({ name: '', resourceId: '' })
  const [doctorError, setDoctorError] = useState('')
  const [visitForm, setVisitForm] = useState<ClinicVisitInput>({ patientId: '' })
  const [visitError, setVisitError] = useState('')
  const [prescriptionForm, setPrescriptionForm] = useState<ClinicPrescriptionInput>({ visitId: '', patientId: '', doctorId: '', medicineName: '' })
  const [prescriptionError, setPrescriptionError] = useState('')

  const loadData = useCallback(async () => {
    if (!organization || !store) return
    setLoading(true)
    setError(null)
    try {
      const [s, q, p, d, v, rx] = await Promise.all([
        getClinicDashboardStatsSupabase(organization.id, store.id),
        listClinicQueueSupabase(organization.id, store.id),
        listClinicPatientsSupabase(organization.id, store.id),
        listClinicDoctorsSupabase(organization.id, store.id),
        listClinicVisitsSupabase(organization.id, store.id),
        listClinicPrescriptionsSupabase(organization.id, store.id),
      ])
      setStats(s)
      setQueue(q)
      setPatients(p)
      setDoctors(d)
      setVisits(v)
      setPrescriptions(rx)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load clinic data')
    } finally {
      setLoading(false)
    }
  }, [organization, store])

  useEffect(() => {
    loadData()
  }, [loadData])

  // Listen for workspace changes
  useEffect(() => {
    const h = () => loadData()
    window.addEventListener('shopos.workspace-changed', h)
    return () => window.removeEventListener('shopos.workspace-changed', h)
  }, [loadData])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <StatePanel kind="loading" title={t(locale, 'state.loading')} />
      </div>
    )
  }
  if (!organization || !store) {
    return (
      <div className="space-y-4">
        <StatePanel
          kind="permissionDenied"
          title={t(locale, 'state.permissionDenied')}
          description="Select a workspace and branch before using Clinic."
        />
        <div className="flex justify-end">
          <Button variant="primary" size="sm" onClick={() => navigate('/onboarding')}>
            {t(locale, 'common.submit')}
          </Button>
        </div>
      </div>
    )
  }

  const handleAddPatient = async () => {
    setPatientError('')
    if (!patientForm.name?.trim()) { setPatientError('Patient name is required'); return }
    try {
      await createClinicPatientSupabase(organization.id, store.id, patientForm)
      setAddPatientOpen(false)
      setPatientForm({ name: '' })
      await loadData()
    } catch (err) {
      setPatientError(err instanceof Error ? err.message : 'Failed to add patient')
    }
  }

  const handleAddDoctor = async () => {
    setDoctorError('')
    if (!doctorForm.name?.trim()) { setDoctorError('Doctor name is required'); return }
    if (!doctorForm.resourceId) { setDoctorError('Select a doctor resource'); return }
    try {
      await createClinicDoctorSupabase(organization.id, store.id, doctorForm)
      setAddDoctorOpen(false)
      setDoctorForm({ name: '', resourceId: '' })
      await loadData()
    } catch (err) {
      setDoctorError(err instanceof Error ? err.message : 'Failed to add doctor')
    }
  }

  const handleAddDepartment = async () => {
    setDepartmentError('')
    if (!departmentForm.name?.trim()) { setDepartmentError('Department name is required'); return }
    try {
      const next = { id: `dept-${Date.now()}`, name: departmentForm.name, description: departmentForm.description, organizationId: organization.id, storeId: store.id }
      setDepartments([...departments, next])
      setAddDepartmentOpen(false)
      setDepartmentForm({ name: '', description: '' })
    } catch (err) {
      setDepartmentError(err instanceof Error ? err.message : 'Failed to add department')
    }
  }

  const handleAddSchedule = async () => {
    setScheduleError('')
    if (!scheduleForm.doctorId) { setScheduleError('Select a doctor'); return }
    try {
      const next = { id: `sched-${Date.now()}`, doctorId: scheduleForm.doctorId, doctorName: doctors.find((d: any) => d.id === scheduleForm.doctorId)?.name, dayOfWeek: scheduleForm.dayOfWeek, startTime: scheduleForm.startTime, endTime: scheduleForm.endTime }
      setSchedules([...schedules, next])
      setAddScheduleOpen(false)
      setScheduleForm({ doctorId: '', dayOfWeek: 1, startTime: '09:00', endTime: '17:00' })
    } catch (err) {
      setScheduleError(err instanceof Error ? err.message : 'Failed to add schedule')
    }
  }

  const handleAddVisit = async () => {
    setVisitError('')
    if (!visitForm.patientId) { setVisitError('Patient is required'); return }
    try {
      await createClinicVisitSupabase(organization.id, store.id, visitForm)
      setAddVisitOpen(false)
      setVisitForm({ patientId: '' })
      await loadData()
    } catch (err) {
      setVisitError(err instanceof Error ? err.message : 'Failed to create visit')
    }
  }

  const handleAddPrescription = async () => {
    setPrescriptionError('')
    if (!prescriptionForm.visitId || !prescriptionForm.patientId || !prescriptionForm.doctorId || !prescriptionForm.medicineName?.trim()) {
      setPrescriptionError('Visit, patient, doctor and medicine are required')
      return
    }
    try {
      await createClinicPrescriptionSupabase(organization.id, store.id, prescriptionForm)
      setAddPrescriptionOpen(false)
      setPrescriptionForm({ visitId: '', patientId: '', doctorId: '', medicineName: '' })
      await loadData()
    } catch (err) {
      setPrescriptionError(err instanceof Error ? err.message : 'Failed to create prescription')
    }
  }

  const canWrite = ['owner', 'admin', 'doctor', 'receptionist'].includes(role ?? '')

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
            Clinic
          </h1>
          <p className="text-sm text-[var(--udbhav-foregroundSecondary,#57534e)]">
            {organization.name} · {store.name}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" onClick={() => setTab('dashboard')}>
            Dashboard
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setTab('patients')}>
            Patients
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setTab('doctors')}>
            Doctors
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setTab('visits')}>
            Visits
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setTab('prescriptions')}>
            Prescriptions
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setTab('diagnostics')}>
            Diagnostics
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setTab('departments')}>
            Departments
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setTab('schedules')}>
            Schedules
          </Button>
        </div>
      </div>

      {error && (
        <NotificationBanner tone="error" title="Error" message={error} />
      )}

      {tab === 'dashboard' && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="Patients today" value={stats.patientsToday} />
            <StatCard label="Visits today" value={stats.visitsToday} />
            <StatCard label="Pending queue" value={stats.pendingQueue} />
            <StatCard label="Completed today" value={stats.completedToday} />
          </div>
          <div className="mt-6">
            <h2 className="text-sm font-semibold mb-3" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
              Patient queue
            </h2>
            <DataTable
              caption="Clinic patient queue"
              columns={[
                { key: 'patientName', header: 'Patient', render: (r: ClinicQueueEntry) => r.patientName },
                { key: 'doctorName', header: 'Doctor', render: (r: ClinicQueueEntry) => r.doctorName ?? '—' },
                { key: 'startsAt', header: 'Time (IST)', render: (r: ClinicQueueEntry) => r.startsAt ? formatDateTimeIST(r.startsAt) : '—' },
                { key: 'status', header: 'Status', render: (r: ClinicQueueEntry) => statusBadge(r.status) },
              ]}
              rows={queue}
              getRowKey={(r: ClinicQueueEntry) => r.id}
              emptyMessage="No patients in queue today."
            />
          </div>
        </>
      )}

      {tab === 'patients' && (
        <>
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold mb-3" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
                Patient register
              </h2>
            </div>
            <div className="flex gap-2">
              {canWrite && (
                <Button variant="primary" size="sm" onClick={() => setAddPatientOpen(true)}>
                  Add patient
                </Button>
              )}
            </div>
          </div>
          <DataTable
            caption="Clinic patients"
            columns={[
              { key: 'name', header: 'Name', render: (r: any) => r.name },
              { key: 'phone', header: 'Phone', render: (r: any) => r.phone ?? '—' },
              { key: 'gender', header: 'Gender', render: (r: any) => r.gender ?? '—' },
            ]}
            rows={patients}
            getRowKey={(r: any) => r.id}
            emptyMessage="No patients registered."
          />
        </>
      )}

      {tab === 'doctors' && (
        <>
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold mb-3" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
                Doctors
              </h2>
            </div>
            <div className="flex gap-2">
              {canWrite && (
                <Button variant="primary" size="sm" onClick={() => setAddDoctorOpen(true)}>
                  Add doctor
                </Button>
              )}
            </div>
          </div>
          <DataTable
            caption="Clinic doctors"
            columns={[
              { key: 'name', header: 'Name', render: (r: any) => r.name },
              { key: 'specialization', header: 'Specialization', render: (r: any) => r.specialization ?? '—' },
              { key: 'phone', header: 'Phone', render: (r: any) => r.phone ?? '—' },
            ]}
            rows={doctors}
            getRowKey={(r: any) => r.id}
            emptyMessage="No doctors registered."
          />
        </>
      )}

      {tab === 'visits' && (
        <>
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold mb-3" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
                Visit history
              </h2>
            </div>
            <div className="flex gap-2">
              {canWrite && (
                <Button variant="primary" size="sm" onClick={() => setAddVisitOpen(true)}>
                  Add visit
                </Button>
              )}
            </div>
          </div>
          <DataTable
            caption="Clinic visits"
            columns={[
              { key: 'patientName', header: 'Patient', render: (r: any) => r.patient_name ?? r.patientName ?? '—' },
              { key: 'doctorName', header: 'Doctor', render: (r: any) => r.doctor_name ?? r.doctorName ?? '—' },
              { key: 'visitDate', header: 'Date (IST)', render: (r: any) => r.visit_date ? formatDateTimeIST(r.visit_date) : '—' },
              { key: 'status', header: 'Status', render: (r: any) => statusBadge(r.status) },
            ]}
            rows={visits}
            getRowKey={(r: any) => r.id}
            emptyMessage="No visits recorded."
          />
        </>
      )}

      {tab === 'prescriptions' && (
        <>
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold mb-3" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
                Prescriptions
              </h2>
            </div>
            <div className="flex gap-2">
              {canWrite && (
                <Button variant="primary" size="sm" onClick={() => setAddPrescriptionOpen(true)}>
                  Add prescription
                </Button>
              )}
            </div>
          </div>
          <DataTable
            caption="Clinic prescriptions"
            columns={[
              { key: 'medicineName', header: 'Medicine', render: (r: any) => r.medicine_name ?? r.medicineName ?? '—' },
              { key: 'dosage', header: 'Dosage', render: (r: any) => r.dosage ?? '—' },
              { key: 'issuedAt', header: 'Issued (IST)', render: (r: any) => r.issued_at ? formatDateTimeIST(r.issued_at) : '—' },
            ]}
            rows={prescriptions}
            getRowKey={(r: any) => r.id}
            emptyMessage="No prescriptions recorded."
          />
        </>
      )}

      {/* Add patient dialog */}
      <Dialog open={addPatientOpen} onClose={() => setAddPatientOpen(false)} title="Add patient">
        <TextField
          label="Full name"
          value={patientForm.name}
          onChange={(e) => setPatientForm({ ...patientForm, name: e.target.value })}
          error={patientError && 'Name is required'}
          required
        />
        <TextField
          label="Phone"
          value={patientForm.phone ?? ''}
          onChange={(e) => setPatientForm({ ...patientForm, phone: e.target.value })}
        />
        <TextField
          label="Email"
          value={patientForm.email ?? ''}
          onChange={(e) => setPatientForm({ ...patientForm, email: e.target.value })}
        />
        <SelectField
          label="Gender"
          value={patientForm.gender ?? ''}
          onChange={(e) => setPatientForm({ ...patientForm, gender: e.target.value || null })}
          options={[
            { value: 'male', label: 'Male' },
            { value: 'female', label: 'Female' },
            { value: 'other', label: 'Other' },
            { value: 'prefer_not_to_say', label: 'Prefer not to say' },
          ]}
        />
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={() => { setAddPatientOpen(false); setPatientError(''); setPatientForm({ name: '' }) }}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" onClick={handleAddPatient}>
            Save patient
          </Button>
        </div>
      </Dialog>

      {tab === 'diagnostics' && (
        <div className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
                Diagnostic Test Master (Demo Seed)
              </h2>
              <p className="text-xs text-[var(--udbhav-foregroundSecondary,#57534e)]">
                {DIAGNOSTIC_TEST_CATALOGUE_META.count} configurable tests · {DIAGNOSTIC_TEST_CATALOGUE_META.status}. Reference ranges/prep require professional review.
              </p>
            </div>
            <div className="w-full sm:max-w-xs">
              <TextField
                label="Search tests"
                value={diagnosticQuery}
                onChange={(e) => setDiagnosticQuery(e.target.value)}
                placeholder="Test name, department, specimen..."
              />
            </div>
          </div>
          <NotificationBanner
            tone="warning"
            title="Demonstration / configuration only"
            message="DEMONSTRATION — NOT VALID FOR CLINICAL USE. No authoritative clinical reference ranges or preparation instructions are included. Configure and professionally review before any real use."
          />
          <DataTable
            caption="Diagnostic test master"
            columns={[
              { key: 'name', header: 'Test', render: (r: any) => (<div className="min-w-[220px]"><div className="font-medium">{r.name}</div><div className="text-xs text-[var(--udbhav-foregroundSecondary,#57534e)]">{r.id}{r.aliases?.length ? ` · ${r.aliases.join(', ')}` : ''}</div></div>) },
              { key: 'department', header: 'Department', render: (r: any) => r.department },
              { key: 'specimen', header: 'Specimen', render: (r: any) => r.specimenType },
              { key: 'format', header: 'Format', render: (r: any) => r.resultFormat },
              { key: 'tat', header: 'Reporting', render: (r: any) => r.reportingTime },
              { key: 'review', header: 'Review', render: () => <StatusBadge tone="warning" label="Pending review" /> },
            ]}
            rows={DIAGNOSTIC_TEST_CATALOGUE.filter((item) => {
              const q = diagnosticQuery.trim().toLowerCase()
              if (!q) return true
              return [item.id, item.name, item.department, item.category, item.specimenType, ...(item.aliases || [])].join(' ').toLowerCase().includes(q)
            }).slice(0, 150)}
            getRowKey={(r: any) => r.id}
            emptyMessage="No tests match search."
          />
        </div>
      )}

      {tab === 'departments' && (
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
                Departments
              </h2>
              <p className="text-xs text-[var(--udbhav-foregroundSecondary,#57534e)]">
                Configure clinic departments. Demo state — persist to real backend when departments RPC is available.
              </p>
            </div>
            {canWrite && (
              <Button variant="primary" size="sm" onClick={() => { setAddDepartmentOpen(true); setDepartmentError(''); setDepartmentForm({ name: '', description: '' }) }}>
                + Department
              </Button>
            )}
          </div>
          <div className="bg-white rounded-xl border border-[#e5e7eb] overflow-hidden">
            <DataTable
              caption="Clinic departments"
              columns={[
                { key: 'name', header: 'Name', render: (r: any) => r.name },
                { key: 'description', header: 'Description', render: (r: any) => r.description ?? '—' },
              ]}
              rows={departments}
              getRowKey={(r: any) => r.id ?? r.name}
              emptyMessage="No departments configured."
            />
          </div>
        </div>
      )}

      {tab === 'schedules' && (
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
                Doctor Schedules
              </h2>
              <p className="text-xs text-[var(--udbhav-foregroundSecondary,#57534e)]">
                Configure recurring doctor availability. Demo state — bind to real schedule RPC when available.
              </p>
            </div>
            {canWrite && (
              <Button variant="primary" size="sm" onClick={() => { setAddScheduleOpen(true); setScheduleError(''); setScheduleForm({ doctorId: '', dayOfWeek: 1, startTime: '09:00', endTime: '17:00' }) }}>
                + Schedule
              </Button>
            )}
          </div>
          <div className="bg-white rounded-xl border border-[#e5e7eb] overflow-hidden">
            <DataTable
              caption="Doctor schedules"
              columns={[
                { key: 'doctor', header: 'Doctor', render: (r: any) => r.doctorName ?? r.doctor ?? '—' },
                { key: 'day', header: 'Day', render: (r: any) => ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][r.dayOfWeek ?? 0] ?? '—' },
                { key: 'start', header: 'Start', render: (r: any) => r.startTime ?? '—' },
                { key: 'end', header: 'End', render: (r: any) => r.endTime ?? '—' },
              ]}
              rows={schedules}
              getRowKey={(r: any) => r.id ?? `${r.doctor}-${r.dayOfWeek}`}
              emptyMessage="No schedules configured."
            />
          </div>
        </div>
      )}

      <Dialog open={addDepartmentOpen} onClose={() => setAddDepartmentOpen(false)} title="Add department">
        <TextField
          label="Department name"
          value={departmentForm.name}
          onChange={(e) => setDepartmentForm({ ...departmentForm, name: e.target.value })}
          error={departmentError && 'Name is required'}
          required
        />
        <TextField
          label="Description"
          value={departmentForm.description}
          onChange={(e) => setDepartmentForm({ ...departmentForm, description: e.target.value })}
        />
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={() => { setAddDepartmentOpen(false); setDepartmentError(''); setDepartmentForm({ name: '', description: '' }) }}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" onClick={handleAddDepartment}>
            Save department
          </Button>
        </div>
      </Dialog>

      <Dialog open={addScheduleOpen} onClose={() => setAddScheduleOpen(false)} title="Add doctor schedule">
        <SelectField
          label="Doctor"
          value={scheduleForm.doctorId}
          onChange={(e) => setScheduleForm({ ...scheduleForm, doctorId: e.target.value })}
          error={scheduleError && 'Select a doctor'}
          required
          options={[
            { value: '', label: 'Select doctor...' },
            ...doctors.map((d: any) => ({ value: d.id, label: d.name })),
          ]}
        />
        <div className="grid grid-cols-3 gap-3 mt-3">
          <TextField type="number" min="0" max="6" label="Day (0=Sun)" value={String(scheduleForm.dayOfWeek)} onChange={(e) => setScheduleForm({ ...scheduleForm, dayOfWeek: Number(e.target.value) || 0 })} />
          <TextField type="time" label="Start" value={scheduleForm.startTime} onChange={(e) => setScheduleForm({ ...scheduleForm, startTime: e.target.value })} />
          <TextField type="time" label="End" value={scheduleForm.endTime} onChange={(e) => setScheduleForm({ ...scheduleForm, endTime: e.target.value })} />
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={() => { setAddScheduleOpen(false); setScheduleError(''); setScheduleForm({ doctorId: '', dayOfWeek: 1, startTime: '09:00', endTime: '17:00' }) }}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" onClick={handleAddSchedule}>
            Save schedule
          </Button>
        </div>
      </Dialog>

      {/* Add doctor dialog */}
      <Dialog open={addDoctorOpen} onClose={() => setAddDoctorOpen(false)} title="Add doctor">
        <TextField
          label="Full name"
          value={doctorForm.name}
          onChange={(e) => setDoctorForm({ ...doctorForm, name: e.target.value })}
          error={doctorError && 'Name is required'}
          required
        />
        <TextField
          label="Specialization"
          value={doctorForm.specialization ?? ''}
          onChange={(e) => setDoctorForm({ ...doctorForm, specialization: e.target.value || null })}
        />
        <SelectField
          label="Doctor resource"
          value={doctorForm.resourceId}
          onChange={(e) => setDoctorForm({ ...doctorForm, resourceId: e.target.value })}
          options={doctors.length ? [{ value: '', label: 'Select...' }, ...doctors.map((d: any) => ({ value: d.id, label: d.name }))] : [{ value: '', label: 'No resources' }]}
          error={doctorError && 'Select a doctor resource'}
          required
        />
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={() => { setAddDoctorOpen(false); setDoctorError(''); setDoctorForm({ name: '', resourceId: '' }) }}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" onClick={handleAddDoctor}>
            Save doctor
          </Button>
        </div>
      </Dialog>

      {/* Add visit dialog */}
      <Dialog open={addVisitOpen} onClose={() => setAddVisitOpen(false)} title="Add visit">
        <SelectField
          label="Patient"
          value={visitForm.patientId}
          onChange={(e) => setVisitForm({ ...visitForm, patientId: e.target.value })}
          options={[
            { value: '', label: 'Select patient...' },
            ...patients.map((p: any) => ({ value: p.id, label: p.name })),
          ]}
          error={visitError && 'Patient is required'}
          required
        />
        <SelectField
          label="Doctor"
          value={visitForm.doctorId ?? ''}
          onChange={(e) => setVisitForm({ ...visitForm, doctorId: e.target.value || null })}
          options={[
            { value: '', label: 'Select doctor (optional)...' },
            ...doctors.map((d: any) => ({ value: d.id, label: d.name })),
          ]}
        />
        <TextField
          label="Reason"
          value={visitForm.reason ?? ''}
          onChange={(e) => setVisitForm({ ...visitForm, reason: e.target.value })}
        />
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={() => { setAddVisitOpen(false); setVisitError(''); setVisitForm({ patientId: '' }) }}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" onClick={handleAddVisit}>
            Save visit
          </Button>
        </div>
      </Dialog>

      {/* Add prescription dialog */}
      <Dialog open={addPrescriptionOpen} onClose={() => setAddPrescriptionOpen(false)} title="Add prescription">
        <SelectField
          label="Visit"
          value={prescriptionForm.visitId}
          onChange={(e) => setPrescriptionForm({ ...prescriptionForm, visitId: e.target.value })}
          options={[
            { value: '', label: 'Select visit...' },
            ...visits.map((v: any) => ({ value: v.id, label: `Visit ${v.id.slice(0, 8)}` })),
          ]}
          error={prescriptionError && 'Visit is required'}
          required
        />
        <SelectField
          label="Patient"
          value={prescriptionForm.patientId}
          onChange={(e) => setPrescriptionForm({ ...prescriptionForm, patientId: e.target.value })}
          options={[
            { value: '', label: 'Select patient...' },
            ...patients.map((p: any) => ({ value: p.id, label: p.name })),
          ]}
          error={prescriptionError && 'Patient is required'}
          required
        />
        <SelectField
          label="Doctor"
          value={prescriptionForm.doctorId}
          onChange={(e) => setPrescriptionForm({ ...prescriptionForm, doctorId: e.target.value })}
          options={[
            { value: '', label: 'Select doctor...' },
            ...doctors.map((d: any) => ({ value: d.id, label: d.name })),
          ]}
          error={prescriptionError && 'Doctor is required'}
          required
        />
        <TextField
          label="Medicine"
          value={prescriptionForm.medicineName}
          onChange={(e) => setPrescriptionForm({ ...prescriptionForm, medicineName: e.target.value })}
          error={prescriptionError && 'Medicine is required'}
          required
        />
        <TextField label="Dosage" value={prescriptionForm.dosage ?? ''} onChange={(e) => setPrescriptionForm({ ...prescriptionForm, dosage: e.target.value || undefined })} />
        <TextField label="Duration" value={prescriptionForm.duration ?? ''} onChange={(e) => setPrescriptionForm({ ...prescriptionForm, duration: e.target.value || undefined })} />
        <TextField label="Instructions" value={prescriptionForm.instructions ?? ''} onChange={(e) => setPrescriptionForm({ ...prescriptionForm, instructions: e.target.value || undefined })} />
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={() => { setAddPrescriptionOpen(false); setPrescriptionError(''); setPrescriptionForm({ visitId: '', patientId: '', doctorId: '', medicineName: '' }) }}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" onClick={handleAddPrescription}>
            Save prescription
          </Button>
        </div>
      </Dialog>
    </div>
  )
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md border border-[var(--udbhav-border,#e7e5e4)] p-4">
      <p className="text-xs text-[var(--udbhav-foregroundSecondary,#57534e)]">{label}</p>
      <p className="text-2xl font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>{value}</p>
    </div>
  )
}
