/*
 * ShopOS Healthcare — Command Centre dashboard (HC-01).
 *
 * Clinic owner / reception dashboard. Shows real clinic dashboard stats when a
 * production clinic context exists (getClinicDashboardStatsSupabase), otherwise
 * synthetic HCContext demo data. Demonstration-only; carries the watermark.
 */

import { useCallback, useEffect, useState } from 'react';
import { Activity } from 'lucide-react';
import { Button, DataTable, StatusBadge, KpiCard, NotificationBanner } from '../../../design-system/ui';
import { useHC } from '../state/HCContext';
import { getClinicDashboardStatsSupabase } from '../../clinic/service.supabase';
import { DemoBanner, SectionHeader } from './Primitives';
import { DEMO_WATERMARK_TEXT } from '../types/healthcare';

export function CommandCentre() {
  const {
    patients, appointments, queue, activeBranchId,
    subscriptionReadOnly,
  } = useHC();

  const [stats, setStats] = useState<{ patientsToday: number; visitsToday: number; pendingQueue: number; completedToday: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadStats = useCallback(async () => {
    if (!activeBranchId) return;
    setLoading(true); setError(null);
    try {
      const s = await getClinicDashboardStatsSupabase(activeBranchId, activeBranchId);
      setStats(s);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load clinic stats');
    } finally {
      setLoading(false);
    }
  }, [activeBranchId]);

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
        subtitle="Owner/reception dashboard — real clinic stats when backed by production clinic services, otherwise demonstration data."
        action={
          <Button variant="outline" size="sm" onClick={() => void loadStats()} loading={loading} leftIcon={<Activity className="h-4 w-4" />}>
            Refresh
          </Button>
        }
      />
      <DemoBanner compact />

      {error && <NotificationBanner tone="error" title="Stats unavailable" description={error} />}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard label="Patients today" value={String(patientsToday)} delta="+0" deltaTone="neutral" />
        <KpiCard label="Visits today" value={String(visitsToday)} delta="+0" deltaTone="neutral" />
        <KpiCard label="Pending queue" value={String(pendingQueue)} delta="+0" deltaTone="neutral" />
        <KpiCard label="Completed today" value={String(completedToday)} delta="+0" deltaTone="neutral" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <div className="lg:col-span-2">
          <div className="bg-[#fff] border border-[#e2e8f0] rounded-xl p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--udbhav-ds-text-muted)] mb-3">Today's appointments</h3>
            <DataTable
              caption="Appointments today"
              columns={[
                { key: 'time', header: 'Time', render: (r: any) => r.timeSlot },
                { key: 'patient', header: 'Patient', render: (r: any) => patients.find((p) => p.id === r.patientId)?.fullName ?? r.patientId },
                { key: 'doctor', header: 'Doctor', render: (r: any) => r.doctorId ?? '—' },
                { key: 'room', header: 'Room', render: (r: any) => r.room ?? '—' },
                { key: 'status', header: 'Status', render: (r: any) => <StatusBadge tone="info" label={r.status} compact /> },
              ]}
              rows={appointments.filter((a) => a.date === new Date().toISOString().slice(0, 10))}
              rowKey={(r: any) => r.id}
              emptyTitle="No appointments scheduled today."
            />
          </div>
        </div>
        <div>
          <div className="bg-[#fff] border border-[#e2e8f0] rounded-xl p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--udbhav-ds-text-muted)] mb-3">Queue</h3>
            <DataTable
              caption="Queue"
              columns={[
                { key: 'token', header: 'Token', render: (r: any) => <span className="font-mono text-xs">{r.tokenNumber}</span> },
                { key: 'patient', header: 'Patient', render: (r: any) => patients.find((p) => p.id === r.patientId)?.fullName ?? r.patientId },
                { key: 'status', header: 'Status', render: (r: any) => <StatusBadge tone="info" label={r.status} compact /> },
              ]}
              rows={queue}
              rowKey={(r: any) => r.id}
              emptyTitle="No queue entries."
            />
          </div>
          {subscriptionReadOnly && (
            <NotificationBanner tone="warning" title="Read-only" description="Subscription read-only preview active — modifications are temporarily disabled." />
          )}
        </div>
      </div>

      <DemoBanner compact message={DEMO_WATERMARK_TEXT} />
    </div>
  );
}
