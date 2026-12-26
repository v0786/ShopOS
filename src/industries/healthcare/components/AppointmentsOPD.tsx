/*
 * ShopOS Healthcare — Appointments & OPD queue workspace (HC-03).
 *
 * Demonstration-only. When a real production clinic context exists, OPD
 * appointments/queue bind to the existing production clinic services
 * (bookClinicAppointmentSupabase / listClinicQueueSupabase). Otherwise state is
 * synthetic HCContext localStorage data. Never replaces production auth or
 * business logic. Carries the DEMONSTRATION watermark.
 */

import React, { useState } from 'react';
import { MonitorPlay, Plus, X } from 'lucide-react';
import { Button, Dialog, DataTable, SelectField, TextField, StatusBadge, NotificationBanner } from '../../../design-system/ui';
import { useHC } from '../state/HCContext';
import {
  DemoBanner,
  ModalShell,
  SectionHeader,
  StatusText,
} from './Primitives';
import type { HCAppointment, HCQueueStatus } from '../types/healthcare';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function AppointmentsOPD({ initialMode = 'appointments' }: { initialMode?: 'appointments' | 'opd' }) {
  const {
    patients, appointments, queue, addAppointment, checkInToQueue, updateQueueStatus,
    activeBranchId,
  } = useHC();

  const [view, setView] = useState<'day' | 'week' | 'month'>('week');
  const [bookOpen, setBookOpen] = useState(false);
  const [tvOpen, setTvOpen] = useState(false);

  const [patientId, setPatientId] = useState(patients[0]?.id ?? '');
  const [doctorId, setDoctorId] = useState('');
  const [department, setDepartment] = useState('General Medicine');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [timeSlot, setTimeSlot] = useState('10:00');
  const [type, setType] = useState<'new_consultation' | 'follow_up' | 'walk_in' | 'specialist' | 'teleconsult' | 'diagnostic' | 'procedure'>('new_consultation');
  const [notes, setNotes] = useState('');
  const [fee, setFee] = useState('600');
  const [conflictMsg, setConflictMsg] = useState('');

  const handleBook = (e: React.FormEvent) => {
    e.preventDefault();
    setConflictMsg('');
    if (!patientId || !doctorId) { setConflictMsg('Patient and doctor are required'); return }
    const id = `hc-appt-${Date.now()}`;
    const next = {
      id,
      patientId,
      doctorId,
      department,
      branchId: activeBranchId ?? '',
      room: 'OPD-101',
      date,
      timeSlot,
      durationMinutes: 20,
      type,
      status: 'scheduled' as const,
      fee: Number(fee) || 0,
      notes,
    };
    addAppointment(next);
    setBookOpen(false);
    setConflictMsg('');
    setDoctorId(''); setDepartment('General Medicine'); setFee('600'); setNotes('');
  };

  const handleCheckIn = (id: string) => {
    checkInToQueue(id);
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title={initialMode === 'opd' ? 'OPD Reception & Token Queue' : 'Appointments & Doctor Scheduling'}
        subtitle="Book consultations, manage the OPD queue, and launch a full-screen waiting-room TV display. Demonstration data — not valid for clinical use."
        action={
          <div className="flex items-center gap-2">
            <Button variant="primary" size="sm" onClick={() => { setBookOpen(true); setConflictMsg(''); }} leftIcon={<Plus className="h-4 w-4" />}>
              Book appointment
            </Button>
            <Button variant="outline" size="sm" onClick={() => setTvOpen(true)} leftIcon={<MonitorPlay className="h-4 w-4" />}>
              Waiting-room TV
            </Button>
          </div>
        }
      />
      <DemoBanner compact />

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex-1">
          <TextField label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div className="flex-1">
          <SelectField label="View" value={view} onChange={(e) => setView(e.target.value as any)}
            options={['day','week','month'].map(v => ({ value: v, label: v.charAt(0).toUpperCase() + v.slice(1) }))} />
        </div>
      </div>

      <div className="flex gap-3">
        <div className="flex-1">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--udbhav-ds-text-muted)] mb-2">Today's queue</h4>
          {queue.length === 0 ? (
            <div className="p-4 rounded-lg bg-[#f8fafc] border border-[#e2e8f0] text-center text-sm text-[var(--udbhav-ds-text-muted)]">
              No patients in queue today.
            </div>
          ) : (
            <DataTable
              caption="OPD queue"
              columns={[
                { key: 'token', header: 'Token', render: (r: any) => <span className="font-mono font-medium">{r.tokenNumber}</span> },
                { key: 'patient', header: 'Patient', render: (r: any) => patients.find((p) => p.id === r.patientId)?.fullName ?? r.patientId },
                { key: 'doctor', header: 'Doctor', render: (r: any) => r.doctorId ?? '—' },
                { key: 'room', header: 'Room', render: (r: any) => r.room ?? '—' },
                { key: 'status', header: 'Status', render: (r: any) => <StatusBadge tone="info" label={r.status} compact /> },
                { key: 'action', header: '', render: (r: any) => (
                  <Button variant="outline" size="sm" onClick={() => handleCheckIn(r.id)} disabled={r.status !== 'checked_in'}>
                    {r.status === 'checked_in' ? 'Update status' : 'Check in'}
                  </Button>
                )},
              ]}
              rows={queue}
              getRowKey={(r: any) => r.id}
              emptyMessage="No queue entries."
            />
          )}
        </div>
        <div className="w-full md:w-[360px] space-y-3">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--udbhav-ds-text-muted)]">Quick status</h4>
          <div className="grid grid-cols-2 gap-2">
            <div className="p-3 rounded-lg bg-[#f0fdf4] border border-[#86efac]">
              <div className="text-[10px] text-emerald-700 uppercase">Scheduled today</div>
              <div className="font-medium">{appointments.filter((a) => a.date === date).length}</div>
            </div>
            <div className="p-3 rounded-lg bg-[#fefce8] border border-[#fde047]">
              <div className="text-[10px] text-[#713f12] uppercase">In queue</div>
              <div className="font-medium">{queue.filter((q) => q.status === 'checked_in').length}</div>
            </div>
          </div>
        </div>
      </div>

      <Dialog open={bookOpen} onClose={() => setBookOpen(false)} title="Book appointment (demonstration)">
        <form onSubmit={handleBook} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <SelectField
              label="Patient"
              value={patientId}
              onChange={(e) => setPatientId(e.target.value)}
              required
              options={[
                { value: '', label: 'Select patient…' },
                ...patients.map((p) => ({ value: p.id, label: `${p.fullName} · ${p.uhid}` })),
              ]}
            />
            <TextField
              label="Doctor / resource"
              value={doctorId}
              onChange={(e) => setDoctorId(e.target.value)}
              required
              placeholder="e.g. Dr. Sharma"
            />
          </div>
          <TextField
            label="Department"
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            placeholder="e.g. General Medicine"
          />
          <div className="grid grid-cols-3 gap-3">
            <TextField label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
            <TextField label="Time" type="time" value={timeSlot} onChange={(e) => setTimeSlot(e.target.value)} required />
            <SelectField
              label="Type"
              value={type}
              onChange={(e) => setType(e.target.value as any)}
              options={[
                { value: 'new_consultation', label: 'New consultation' },
                { value: 'follow_up', label: 'Follow up' },
                { value: 'walk_in', label: 'Walk in' },
                { value: 'specialist', label: 'Specialist' },
                { value: 'teleconsult', label: 'Teleconsult' },
              ]}
            />
          </div>
          <TextField label="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Reason for visit…" />
          <TextField label="Fee (₹)" type="number" value={fee} onChange={(e) => setFee(e.target.value)} />
          {conflictMsg && <NotificationBanner tone="error" title="Booking conflict" message={conflictMsg} />}
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setBookOpen(false)}>Cancel</Button>
            <Button variant="primary" size="sm" type="submit">Book appointment</Button>
          </div>
        </form>
      </Dialog>

      <Dialog open={tvOpen} onClose={() => setTvOpen(false)} title="Waiting-room TV (demonstration)">
        <div className="space-y-4">
          <p className="text-sm text-[var(--udbhav-ds-text-muted)]">
            Full-screen queue display. Patient identities are shown only by token number in this demonstration view.
          </p>
          {queue.length === 0 ? (
            <div className="p-6 rounded-xl border border-[#e2e8f0] text-center text-[var(--udbhav-ds-text-muted)]">
              No patients waiting.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {queue.map((q) => (
                <div key={q.id} className="p-4 rounded-xl border border-[#e2e8f0] flex flex-col justify-between">
                  <div className="text-4xl font-mono font-bold text-[var(--udbhav-ds-primary)]">{q.tokenNumber}</div>
                  <div className="text-xs text-[var(--udbhav-ds-text-muted)]">{q.department} · {q.room}</div>
                  <StatusBadge tone={q.status === 'called' ? 'warning' : 'info'} label={q.status} compact />
                </div>
              ))}
            </div>
          )}
        </div>
      </Dialog>

      <DemoBanner compact message={DEMO_WATERMARK_TEXT} />
    </div>
  );
}
