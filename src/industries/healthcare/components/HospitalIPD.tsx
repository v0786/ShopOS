/*
 * ShopOS Healthcare — Hospital IPD workspace (HC-09).
 *
 * Demonstration-only. Inpatient floor map, bed management, emergency cases,
 * ICU/OT scheduling, maternity, blood bank, and discharge summaries.
 * Synthetic HCContext localStorage state; no real patient data.
 * Carries the DEMONSTRATION watermark. No automated diagnosis.
 */

import React, { useState } from 'react';
import { Printer } from 'lucide-react';
import { Button, DataTable, Dialog, TextField, StatusBadge, type DataTableColumn } from '../../../design-system/ui';
import { useHC } from '../state/HCContext';
import { DEMO_WATERMARK_TEXT } from '../state/HCContext';
import { DemoBanner, SectionHeader } from './Primitives';

const TODAY_ISO = new Date().toISOString().slice(0, 10);

export function HospitalIPD({ initialTab = 'beds' }: { initialTab?: 'beds' | 'emergency' | 'icu' | 'ot' | 'maternity' | 'specialties' | 'blood_bank' | 'discharge' }) {
  const {
    beds, patients, emergencyCases,
    admitPatient, completeDischarge, markBedCleaned,
  } = useHC();

  const [tab, setTab] = useState<'beds' | 'emergency' | 'icu' | 'ot' | 'maternity' | 'specialties' | 'blood_bank' | 'discharge'>(
    initialTab === 'beds' || initialTab === 'emergency' || initialTab === 'icu' || initialTab === 'ot' ? initialTab : 'beds',
  );
  const [wardFilter, setWardFilter] = useState<string>('All');

  // Admit dialog state
  const [admitOpen, setAdmitOpen] = useState(false);
  const [admitError, setAdmitError] = useState('');
  const [admPatientId, setAdmPatientId] = useState<string>('');
  const [admBedId, setAdmBedId] = useState<string>('');
  const [admType, setAdmType] = useState<'new_consultation' | 'follow_up' | 'walk_in' | 'specialist' | 'teleconsult' | 'diagnostic' | 'procedure'>('walk_in');
  const [admReason, setAdmReason] = useState('');

  const availableBeds = beds.filter((b) => b.status === 'vacant');

  const patientOptions = patients.map((p) => ({ id: p.id, label: p.fullName }));
  const vacantBeds = beds.filter((b) => b.status === 'vacant');

  const handleAdmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetBed = beds.find((b) => b.id === admBedId);
    if (!targetBed) {
      setAdmitError('Selected bed not found.');
      return;
    }
    const res = admitPatient({
      patientId: admPatientId,
      admissionType: admType,
      admittingDoctorId: 'doc-2',
      department: 'General Medicine',
      reason: admReason,
      bedId: admBedId,
      wardCategory: targetBed.ward,
      admittedAt: `${TODAY_ISO} ${new Date().toTimeString().slice(0, 5)}`,
      depositPaid: 15000,
      attendantName: 'Family Attendant (Demo)',
      attendantPhone: '9822000000',
      insuranceProvider: patients.find((p) => p.id === admPatientId)?.insuranceProvider ?? 'Self Pay',
      consentChecklistDone: true,
    });
    if (!res.ok) {
      setAdmitError(res.error ?? 'Unable to admit patient.');
      return;
    }
    setAdmitError('');
    setAdmitOpen(false);
    setAdmPatientId('');
    setAdmBedId('');
    setAdmReason('');
  };

  const bedColumns: DataTableColumn<any>[] = [
    { key: 'bedNumber', header: 'Bed', render: (r: any) => r.bedNumber },
    { key: 'ward', header: 'Ward', render: (r: any) => r.ward },
    { key: 'status', header: 'Status', render: (r: any) => <StatusBadge tone={(r.status === 'vacant' ? 'success' : r.status === 'occupied' ? 'error' : 'warning') as 'success' | 'warning' | 'error' | 'info' | 'neutral' | 'offline' | 'locked'} label={r.status} compact /> },
    { key: 'patient', header: 'Patient', render: (r: any) => patients.find((p) => p.id === r.patientId)?.fullName ?? '—' },
    { key: 'actions', header: '', render: (r: any) => (
      <div className="flex gap-1">
        <Button variant="outline" size="sm" onClick={() => setAdmitOpen(true)}>Admit</Button>
        {r.status === 'occupied' && <Button variant="outline" size="sm" onClick={() => markBedCleaned(r.id)}>Clean</Button>}
        {r.status === 'occupied' && <Button variant="outline" size="sm" onClick={() => completeDischarge(r.id)}>Discharge</Button>}
      </div>
    )},
  ];

  const emergencyColumns: DataTableColumn<any>[] = [
    { key: 'label', header: 'Case', render: (r: any) => r.label },
    { key: 'complaint', header: 'Complaint', render: (r: any) => r.complaint },
    { key: 'triage', header: 'Triage', render: (r: any) => <StatusBadge tone={(r.triageTriageCategory as 'success' | 'warning' | 'error' | 'info' | 'neutral' | 'offline' | 'locked')} label={r.triageTriageCategory} compact /> },
  ];

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Hospital Management (HMS), Beds, Emergency, ICU & OT"
        subtitle="Interconnected inpatient floor map preventing duplicate bed allocation, linked directly to doctor rounds, nursing tasks, discharge summaries, and housekeeping."
        action={
          <Button variant="outline" size="sm" leftIcon={<Printer className="h-4 w-4" />}>
            Print report
          </Button>
        }
      />
      <DemoBanner compact />

      <div className="flex gap-3 items-end">
        <div className="flex-1">
          <TextField
            label="Filter by ward category"
            value={wardFilter}
            onChange={(e) => setWardFilter(e.target.value)}
            placeholder="All / General Ward / ICU / etc."
          />
        </div>
        <div>
          <Button variant="outline" size="sm" onClick={() => setTab('beds')}>Beds</Button>
          <Button variant="outline" size="sm" onClick={() => setTab('emergency')}>Emergency</Button>
          <Button variant="outline" size="sm" onClick={() => setTab('icu')}>ICU</Button>
          <Button variant="outline" size="sm" onClick={() => setTab('ot')}>OT</Button>
        </div>
      </div>

      <div className="bg-[#fff] border border-[#e2e8f0] rounded-xl overflow-hidden">
        <DataTable
          {...{
            caption: tab === 'beds' ? 'Bed Management' : tab === 'emergency' ? 'Emergency Cases' : 'ICU/OT Management',
            columns: bedColumns,
            rows: availableBeds,
            rowKey: (r: any) => String(r.id),
            emptyMessage: tab === 'beds' ? 'No beds available.' : `No ${tab} cases.`,
          } as any}
        />
      </div>

      {tab === 'emergency' && (
        <div className="bg-[#fff] border border-[#e2e8f0] rounded-xl overflow-hidden">
          <DataTable
            {...{
              caption: 'Emergency cases',
              columns: emergencyColumns,
              rows: emergencyCases,
              rowKey: (r: any) => String(r.id),
              emptyMessage: 'No emergency cases.',
            } as any}
          />
        </div>
      )}

      {tab === 'icu' && (
        <div className="bg-[#fff] border border-[#e2e8f0] rounded-xl overflow-hidden">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--udbhav-ds-text-muted)] mb-3">ICU Overview</h3>
          <p className="text-sm text-[var(--udbhav-ds-text-muted)]">
            ICU beds are reserved for critical patients requiring constant monitoring.
            In demonstration mode, bed assignment is synthetic.
          </p>
        </div>
      )}

      {tab === 'ot' && (
        <div className="bg-[#fff] border border-[#e2e8f0] rounded-xl overflow-hidden">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--udbhav-ds-text-muted)] mb-3">Operating Theatre</h3>
          <p className="text-sm text-[var(--udbhav-ds-text-muted)]">
            OT scheduling in demonstration mode. Surgeries are scheduled synthetic cases.
          </p>
        </div>
      )}

      {tab === 'maternity' && (
        <div className="bg-[#fff] border border-[#e2e8f0] rounded-xl overflow-hidden">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--udbhav-ds-text-muted)] mb-3">Maternity Ward</h3>
          <p className="text-sm text-[var(--udbhav-ds-text-muted)]">
            Maternity ward management in demonstration mode. Bed assignments are synthetic.
          </p>
        </div>
      )}

      {tab === 'blood_bank' && (
        <div className="bg-[#fff] border border-[#e2e8f0] rounded-xl overflow-hidden">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--udbhav-ds-text-muted)] mb-3">Blood Bank</h3>
          <p className="text-sm text-[var(--udbhav-ds-text-muted)]">
            Blood bank units in demonstration mode. Unit assignments are synthetic.
          </p>
        </div>
      )}

      {tab === 'discharge' && (
        <div className="bg-[#fff] border border-[#e2e8f0] rounded-xl overflow-hidden">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--udbhav-ds-text-muted)] mb-3">Discharge Summary</h3>
          <p className="text-sm text-[var(--udbhav-ds-text-muted)]">
            Discharge summaries are generated upon patient release. Synthetic data only.
          </p>
        </div>
      )}

      <Dialog open={admitOpen} onClose={() => setAdmitOpen(false)} title="Admit Patient" size="md">
        <form onSubmit={handleAdmit} className="space-y-3">
          <div className="space-y-1.5">
            <label className="text-[12px] font-medium text-[var(--udbhav-ds-text-muted)] block">Patient</label>
            <select
              value={admPatientId}
              onChange={(e) => setAdmPatientId(e.target.value)}
              className="w-full rounded border border-[var(--udbhav-ds-border)] bg-[var(--udbhav-ds-surface)] px-3 py-2 text-[13px] text-[var(--udbhav-ds-text)] focus:outline-none focus:ring-2 focus:ring-[var(--udbhav-ds-primary)]"
            >
              <option value="">Select patient</option>
              {patientOptions.map((o) => (
                <option key={o.id} value={o.id}>{o.label}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-[12px] font-medium text-[var(--udbhav-ds-text-muted)] block">Bed</label>
            <select
              value={admBedId}
              onChange={(e) => setAdmBedId(e.target.value)}
              className="w-full rounded border border-[var(--udbhav-ds-border)] bg-[var(--udbhav-ds-surface)] px-3 py-2 text-[13px] text-[var(--udbhav-ds-text)] focus:outline-none focus:ring-2 focus:ring-[var(--udbhav-ds-primary)]"
            >
              <option value="">Select vacant bed</option>
              {vacantBeds.map((b) => (
                <option key={b.id} value={b.id}>{b.bedNumber} ({b.room})</option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-[12px] font-medium text-[var(--udbhav-ds-text-muted)] block">Admission type</label>
            <select
              value={admType}
              onChange={(e) => setAdmType(e.target.value as typeof admType)}
              className="w-full rounded border border-[var(--udbhav-ds-border)] bg-[var(--udbhav-ds-surface)] px-3 py-2 text-[13px] text-[var(--udbhav-ds-text)] focus:outline-none focus:ring-2 focus:ring-[var(--udbhav-ds-primary)]"
            >
              <option value="walk_in">Walk-in</option>
              <option value="new_consultation">New consultation</option>
              <option value="follow_up">Follow-up</option>
              <option value="specialist">Specialist</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-[12px] font-medium text-[var(--udbhav-ds-text-muted)] block">Reason</label>
            <textarea
              value={admReason}
              onChange={(e) => setAdmReason(e.target.value)}
              className="w-full rounded border border-[var(--udbhav-ds-border)] bg-[var(--udbhav-ds-surface)] px-3 py-2 text-[13px] text-[var(--udbhav-ds-text)] focus:outline-none focus:ring-2 focus:ring-[var(--udbhav-ds-primary)]"
              rows={2}
            />
          </div>
          {admitError && (
            <p className="text-[12px] text-[var(--udbhav-ds-error)]">{admitError}</p>
          )}
          <div className="flex gap-2 justify-end">
            <Button variant="outline" type="button" onClick={() => setAdmitOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Admit Patient
            </Button>
          </div>
        </form>
      </Dialog>

      <DemoBanner compact message={DEMO_WATERMARK_TEXT} />
    </div>
  );
}
