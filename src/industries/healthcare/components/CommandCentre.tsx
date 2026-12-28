/*
 * ShopOS Healthcare — Command Centre dashboard (HC-01).
 *
 * Clinic owner / reception dashboard. Shows real clinic dashboard stats when a
 * production clinic context exists (getClinicDashboardStatsSupabase), otherwise
 * synthetic HCContext demo data. Demonstration-only; carries the watermark.
 */

import { useCallback, useEffect, useState } from 'react';
import { Activity } from 'lucide-react';
import { Button, DataTable, StatusBadge, NotificationBanner } from '../../../shared/ui';
import { StatCard } from '../../../components/StatCard';

import { useHC, HC_DEMO_WATERMARK } from '../state/HCContext';
import { DemoBanner, SectionHeader } from './Primitives';
import type { HCAppointment, HCQueueToken } from '../types/healthcare';

export function CommandCentre() {
  const {
    patients, appointments, queue,
    subscriptionReadOnly,
  } = useHC();

  const [stats, setStats] = useState<{ patientsToday: number; visitsToday: number; pendingQueue: number; completedToday: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadStats = useCallback(async () => {
    // DEMO ONLY: show local synthetic stats; do not call production clinic services.
    setLoading(true); setError(null);
    try {
      setStats(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStats();
  }, [loadStats]);

  const patientsToday = stats?.patientsToday ?? patients.filter((p) => p.registeredAt.slice(0, 10) === new Date().toISOString().slice(0, 10)).length;
  const visitsToday = stats?.visitsToday ?? appointments.filter((a) => a.date === new Date().toISOString().slice(0, 10)).length;
  const pendingQueue = stats?.pendingQueue ?? queue.filter((q) => q.status !== 'completed').length;
  const completedToday = stats?.completedToday ?? queue.filter((q) => q.status === 'completed').length;

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Clinic Command Centre"
        subtitle="Owner/reception dashboard — synthetic demonstration data only (no production clinical records)."
        action={
          <Button variant="secondary" size="sm" onClick={() => void loadStats()} className="flex items-center gap-1.5" disabled={loading}>
            <Activity className="h-4 w-4 shrink-0" aria-hidden="true" />
            Refresh
          </Button>
        }
      />
      <DemoBanner compact />

      {error && <NotificationBanner tone="error" title="Stats unavailable" message={error} />}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard label="Patients today" value={String(patientsToday)} tone="info" />
        <StatCard label="Visits today" value={String(visitsToday)} tone="info" />
        <StatCard label="Pending queue" value={String(pendingQueue)} tone="info" />
        <StatCard label="Completed today" value={String(completedToday)} tone="info" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <div className="lg:col-span-2">
          <div className="bg-[#fff] border border-[#e2e8f0] rounded-xl p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--udbhav-ds-text-muted)] mb-3">Today's appointments</h3>
            <DataTable<HCAppointment>
              caption="Appointments today"
              columns={[
                { key: 'time', header: 'Time', render: (r: HCAppointment) => r.timeSlot },
                { key: 'patient', header: 'Patient', render: (r: HCAppointment) => patients.find((p) => p.id === r.patientId)?.fullName ?? r.patientId },
                { key: 'doctor', header: 'Doctor', render: (r: HCAppointment) => r.doctorId ?? '—' },
                { key: 'room', header: 'Room', render: (r: HCAppointment) => r.room ?? '—' },
                { key: 'status', header: 'Status', render: (r: HCAppointment) => <StatusBadge tone="info" label={r.status} /> },
              ]}
              rows={appointments.filter((a) => a.date === new Date().toISOString().slice(0, 10))}
              getRowKey={(r: HCAppointment) => r.id}
              emptyMessage="No appointments scheduled today."
            />
          </div>
        </div>
        <div>
          <div className="bg-[#fff] border border-[#e2e8f0] rounded-xl p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--udbhav-ds-text-muted)] mb-3">Queue</h3>
            <DataTable<HCQueueToken>
              caption="Queue"
              columns={[
                { key: 'token', header: 'Token', render: (r: HCQueueToken) => <span className="font-mono text-xs">{r.tokenNumber}</span> },
                { key: 'patient', header: 'Patient', render: (r: HCQueueToken) => patients.find((p) => p.id === r.patientId)?.fullName ?? r.patientId },
                { key: 'status', header: 'Status', render: (r: HCQueueToken) => <StatusBadge tone="info" label={r.status} /> },
              ]}
              rows={queue}
              getRowKey={(r: HCQueueToken) => r.id}
              emptyMessage="No queue entries."
            />
          </div>
          {subscriptionReadOnly && (
            <NotificationBanner tone="warning" title="Read-only" message="Subscription read-only preview active — modifications are temporarily disabled." />
          )}
        </div>
      </div>

      <DemoBanner compact message={HC_DEMO_WATERMARK} />
    </div>
  );
}
