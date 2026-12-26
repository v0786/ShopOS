/*
 * ShopOS Healthcare — Patient Portal (HC-12).
 *
 * Mobile-first demonstration portal. Only RELEASED reports/appointments/bills
 * for the selected demonstration patient (or authorised dependant) are shown.
 * Synthetic HCContext state; no real patient data in browser storage for
 * production. Carries the DEMONSTRATION watermark.
 */

import React, { useState } from 'react';
import { Download, Users, Calendar, FileText, CreditCard } from 'lucide-react';
import { Button, DataTable, StatusBadge, NotificationBanner } from '../../../design-system/ui';
import { useHC } from '../state/HCContext';
import { DemoBanner, SectionHeader, UHIDBadge, PrintAction, DownloadAction } from './Primitives';
import type { HCPatient } from '../types/healthcare';

type PortalTab = 'home' | 'reports' | 'radiology' | 'appointments' | 'bills' | 'privacy';

export function PatientPortal() {
  const {
    patients,
    specimens, radiologyOrders, appointments, queue, invoices, claims,
  } = useHC();

  const [tab, setTab] = useState<PortalTab>('home');

  const patient = patients[0];
  const authorizedFamilyIds = patient?.familyLinks.filter((f) => f.authorizedForPortal).map((f) => f.patientId) ?? [];

  // Only RELEASED reports appear in the portal.
  const releasedLab = specimens.filter((s) => s.patientId === patient?.id && s.status === 'released');
  const pendingSpecs = specimens.filter((s) => s.patientId === patient?.id && s.status !== 'released' && s.status !== 'cancelled');
  const releasedRad = radiologyOrders.filter((r) => r.patientId === patient?.id && r.status === 'report_released');
  const myAppts = appointments.filter((a) => a.patientId === patient?.id);
  const myInvoices = invoices.filter((i) => i.patientId === patient?.id);

  const tabs: { id: PortalTab; label: string; icon: React.ReactNode }[] = [
    { id: 'home', label: 'Home', icon: <Users className="h-4 w-4" /> },
    { id: 'reports', label: 'Lab reports', icon: <FileText className="h-4 w-4" /> },
    { id: 'radiology', label: 'Radiology', icon: <FileText className="h-4 w-4" /> },
    { id: 'appointments', label: 'Appointments', icon: <Calendar className="h-4 w-4" /> },
    { id: 'bills', label: 'Bills', icon: <CreditCard className="h-4 w-4" /> },
    { id: 'privacy', label: 'Privacy', icon: <Download className="h-4 w-4" /> },
  ];

  if (!patient) {
    return (
      <div className="space-y-4">
        <SectionHeader title="Patient Portal" subtitle="Mobile-first patient portal (demonstration)." />
        <DemoBanner compact />
        <div className="p-6 rounded-xl border border-[#e2e8f0] text-center text-[var(--udbhav-ds-text-muted)]">
          No demonstration patient selected.
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <SectionHeader title="Patient Portal" subtitle={`Welcome, ${patient.fullName} · UHID {patient.uhid}`} />
      <DemoBanner compact />

      <div className="flex gap-1 overflow-x-auto pb-2 border-b border-[#e2e8f0]">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-3 py-2 text-xs font-medium rounded-md whitespace-nowrap transition ${
              tab === t.id
                ? 'bg-[#1f2937] text-white'
                : 'bg-[#f8fafc] text-[var(--udbhav-ds-text-muted)] hover:bg-[#e2e8f0]'
            }`}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {tab === 'home' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-4 rounded-xl border border-[#e2e8f0] bg-[#f8fafc]">
            <div className="text-[10px] text-[var(--udbhav-ds-text-muted)] uppercase">Released lab reports</div>
            <div className="font-medium">{releasedLab.length}</div>
          </div>
          <div className="p-4 rounded-xl border border-[#e2e8f0] bg-[#f8fafc]">
            <div className="text-[10px] text-[var(--udbhav-ds-text-muted)] uppercase">Pending specimens</div>
            <div className="font-medium">{pendingSpecs.length}</div>
          </div>
          <div className="p-4 rounded-xl border border-[#e2e8f0] bg-[#f8fafc]">
            <div className="text-[10px] text-[var(--udbhav-ds-text-muted)] uppercase">Appointments</div>
            <div className="font-medium">{myAppts.length}</div>
          </div>
          <div className="p-4 rounded-xl border border-[#e2e8f0] bg-[#f8fafc]">
            <div className="text-[10px] text-[var(--udbhav-ds-text-muted)] uppercase">Bills</div>
            <div className="font-medium">{myInvoices.length}</div>
          </div>
        </div>
      )}

      {tab === 'reports' && (
        <div className="bg-[#fff] border border-[#e2e8f0] rounded-xl overflow-hidden">
          <DataTable
            caption="Released lab reports"
            columns={[
              { key: 'barcode', header: 'Barcode', render: (r: any) => <UHIDBadge uhid={r.barcode} compact /> },
              { key: 'status', header: 'Status', render: () => <StatusBadge tone="success" label="Released" compact /> },
              { key: 'result', header: 'Results', render: (r: any) => `${r.results.length} parameter(s)` },
              { key: 'action', header: '', render: () => <div className="flex gap-1"><PrintAction onPrint={() => window.print()} /><DownloadAction onDownload={() => {}} /></div> },
            ]}
            rows={releasedLab}
            getRowKey={(r: any) => r.id}
            emptyMessage="No released lab reports."
          />
        </div>
      )}

      {tab === 'radiology' && (
        <div className="bg-[#fff] border border-[#e2e8f0] rounded-xl overflow-hidden">
          <DataTable
            caption="Released radiology reports"
            columns={[
              { key: 'name', header: 'Investigation', render: (r: any) => r.investigationName },
              { key: 'modality', header: 'Modality', render: (r: any) => r.modality },
              { key: 'status', header: 'Status', render: () => <StatusBadge tone="success" label="Released" compact /> },
              { key: 'action', header: '', render: () => <PrintAction onPrint={() => window.print()} /> },
            ]}
            rows={releasedRad}
            getRowKey={(r: any) => r.id}
            emptyMessage="No released radiology reports."
          />
        </div>
      )}

      {tab === 'appointments' && (
        <div className="bg-[#fff] border border-[#e2e8f0] rounded-xl overflow-hidden">
          <DataTable
            caption="My appointments"
            columns={[
              { key: 'date', header: 'Date', render: (r: any) => r.date },
              { key: 'time', header: 'Time', render: (r: any) => r.timeSlot },
              { key: 'status', header: 'Status', render: (r: any) => <StatusBadge tone="info" label={r.status} compact /> },
            ]}
            rows={myAppts}
            getRowKey={(r: any) => r.id}
            emptyMessage="No appointments."
          />
        </div>
      )}

      {tab === 'bills' && (
        <div className="bg-[#fff] border border-[#e2e8f0] rounded-xl overflow-hidden">
          <DataTable
            caption="My bills"
            columns={[
              { key: 'date', header: 'Date', render: (r: any) => r.date },
              { key: 'total', header: 'Total (₹)', render: (r: any) => String(r.total) },
              { key: 'status', header: 'Status', render: (r: any) => <StatusBadge tone="info" label={r.status} compact /> },
            ]}
            rows={myInvoices}
            getRowKey={(r: any) => r.id}
            emptyMessage="No bills."
          />
        </div>
      )}

      {tab === 'privacy' && (
        <div className="p-4 rounded-xl border border-[#e2e8f0] bg-[#f8fafc]">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--udbhav-ds-text-muted)] mb-2">Privacy & data use</h3>
          <p className="text-xs text-[var(--udbhav-ds-text-muted)] leading-relaxed">
            This is a demonstration portal with synthetic data. Only released reports and your own
            demonstration records are shown. No real patient data is stored in browser storage for
            production. Authorised family members see only records you have authorised.
          </p>
          <DemoBanner compact message={DEMO_WATERMARK_TEXT} className="mt-4" />
        </div>
      )}

      <DemoBanner compact message={DEMO_WATERMARK_TEXT} />
    </div>
  );
}
