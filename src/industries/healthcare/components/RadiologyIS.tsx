/*
 * ShopOS Healthcare — Radiology Information System (RIS) (HC-08).
 *
 * Demonstration-only. Imaging investigation catalogue, scheduling, worklist,
 * technologist workspace, radiologist report drafting, verification, release,
 * and imaging viewer placeholder. No automated image interpretation. Carries
 * the DEMONSTRATION watermark. No real patient data.
 */

import { useState, type FormEvent } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import { Button, DataTable, StatusBadge, SelectField, TextField } from '../../../design-system/ui';
import type { DataTableColumn } from '../../../design-system/ui/DataTable';
import { useHC } from '../state/HCContext';
import { DemoBanner, SectionHeader, PrintAction } from './Primitives';
import { HC_DEMO_WATERMARK } from '../state/HCContext';
import type { HCRadiologyOrder } from '../types/healthcare';

export function RadiologyIS() {
  const { radiologyOrders, patients, tests, addRadiologyOrder } = useHC();

  const [selectedId, setSelectedId] = useState(radiologyOrders[0]?.id ?? '');
  const [newOpen, setNewOpen] = useState(false);
  const [newPatientId, setNewPatientId] = useState(patients[0]?.id ?? '');
  const [newTestId, setNewTestId] = useState('');
  const [newDate, setNewDate] = useState(new Date().toISOString().slice(0, 10));
  const [newTime, setNewTime] = useState('14:00');

  const radTests = tests.filter((t) => t.isRadiology);
  const active = radiologyOrders.find((r) => r.id === selectedId) ?? radiologyOrders[0];

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    const t = radTests.find((x) => x.id === newTestId) ?? radTests[0];
    if (!t || !newPatientId) return;
    addRadiologyOrder({
      patientId: newPatientId,
      testId: t.id,
      modality: t.category,
      investigationName: t.name,
      orderedByDoctorId: 'demo-doctor',
      scheduledDate: newDate,
      scheduledTime: newTime,
      status: 'scheduled',
      technicianName: 'Demo Technician',
      radiologistName: 'Demo Radiologist',
      findingsDraft: '',
      impressionDraft: '',
      confidential: !!t.confidential,
      price: t.price,
    });
    setNewOpen(false);
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Radiology Information System (RIS)"
        subtitle="Imaging investigations separated from laboratory specimens — modality schedule, DICOM viewer placeholder, manual radiologist drafting, verification, and release. No automated image interpretation."
        action={
          <Button variant="primary" size="sm" onClick={() => setNewOpen(true)} leftIcon={<ImageIcon className="h-4 w-4" />}>
            Book imaging study
          </Button>
        }
      />
      <DemoBanner compact />

      {newOpen && (
        <form onSubmit={handleCreate} className="p-4 border border-[#e2e8f0] rounded-xl bg-[#f8fafc] space-y-3">
          <h3 className="text-sm font-medium">Book imaging study (synthetic demo)</h3>
          <div className="grid grid-cols-2 gap-3">
            <SelectField label="Patient" value={newPatientId} onChange={(e) => setNewPatientId(e.target.value)} options={[{ value: '', label: 'Select patient…' }, ...patients.map((p) => ({ value: p.id, label: `${p.fullName} · ${p.uhid}` }))]} />
            <SelectField label="Test" value={newTestId} onChange={(e) => setNewTestId(e.target.value)} options={[{ value: '', label: 'Select test…' }, ...radTests.map((t) => ({ value: t.id, label: t.name }))]} />
            <TextField label="Date" type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} />
            <TextField label="Time" type="time" value={newTime} onChange={(e) => setNewTime(e.target.value)} />
          </div>
          <div className="flex gap-2 justify-end">
            <Button variant="ghost" size="sm" onClick={() => setNewOpen(false)}>Cancel</Button>
            <Button variant="primary" size="sm" type="submit">Save</Button>
          </div>
        </form>
      )}

      <div className="bg-[#fff] border border-[#e2e8f0] rounded-xl overflow-hidden">
        <DataTable<HCRadiologyOrder>
          caption="Radiology worklist"
          columns={([
            { key: 'name', header: 'Investigation', render: (r: HCRadiologyOrder) => <div className="font-medium">{r.investigationName}</div> },
            { key: 'modality', header: 'Modality', render: (r: HCRadiologyOrder) => r.modality },
            { key: 'patient', header: 'Patient', render: (r: HCRadiologyOrder) => patients.find((p) => p.id === r.patientId)?.fullName ?? r.patientId },
            { key: 'scheduled', header: 'Scheduled', render: (r: HCRadiologyOrder) => `${r.scheduledDate} ${r.scheduledTime}` },
            { key: 'status', header: 'Status', render: (r: HCRadiologyOrder) => <StatusBadge tone="info" label={r.status.replace(/_/g, ' ')} /> },
            { key: 'action', header: '', render: (r: HCRadiologyOrder) => (
              <Button variant="outline" size="sm" onClick={() => setSelectedId(r.id)}>Open</Button>
            )},
          ] as DataTableColumn<HCRadiologyOrder>[])}
          rows={radiologyOrders}
          rowKey={(r: HCRadiologyOrder) => r.id}
          emptyDescription="No radiology orders."
        />
      </div>

      {active && (
        <div className="mt-4 bg-[#fff] border border-[#e2e8f0] rounded-xl p-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--udbhav-ds-text-muted)] mb-3">Radiology report — {active.investigationName}</h3>
          <div className="grid grid-cols-2 gap-4">
            <div className="p-3 rounded-lg border border-[#e2e8f0]">
              <div className="text-[10px] text-[var(--udbhav-ds-text-muted)] uppercase">Patient</div>
              <div className="font-medium">{patients.find((p) => p.id === active.patientId)?.fullName ?? '—'}</div>
            </div>
            <div className="p-3 rounded-lg border border-[#e2e8f0]">
              <div className="text-[10px] text-[var(--udbhav-ds-text-muted)] uppercase">Status</div>
              <StatusBadge tone="info" label={active.status.replace(/_/g, ' ')} />
            </div>
            <div className="col-span-2 p-3 rounded-lg border border-[#e2e8f0]">
              <div className="text-[10px] text-[var(--udbhav-ds-text-muted)] uppercase">Radiologist impression (draft)</div>
              <textarea className="w-full text-sm text-[var(--udbhav-ds-text)]" rows={3} defaultValue={active.impressionDraft} readOnly />
            </div>
            <div className="col-span-2 p-3 rounded-lg border border-[#e2e8f0] flex items-center gap-2">
              <div className="w-24 h-24 border border-dashed rounded flex items-center justify-center text-[var(--udbhav-ds-text-muted)] text-[10px]">
                <ImageIcon className="h-8 w-8 mx-auto mb-1" /> DICOM viewer placeholder
              </div>
              <span className="text-xs text-[var(--udbhav-ds-text-muted)]">No automated image interpretation (demo)</span>
            </div>
          </div>
          <div className="mt-4">
            <PrintAction onPrint={() => window.print()} label="Print radiology report" />
          </div>
        </div>
      )}

      <DemoBanner compact message={HC_DEMO_WATERMARK} />
    </div>
  );
}
