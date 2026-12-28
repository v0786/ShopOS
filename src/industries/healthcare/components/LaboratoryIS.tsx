/*
 * ShopOS Healthcare — Laboratory Information System (LIS) (HC-07).
 *
 * Demonstration-only. Specimen lifecycle, barcode accessioning, result entry,
 * pathologist verification, report release, rejection/recollection, QC.
 * No real patient data; synthetic HCContext state. Carries the DEMONSTRATION
 * watermark. No automated diagnosis.
 */

import { useState } from 'react';
import { Printer, Search } from 'lucide-react';
import { Button, DataTable, TextField, StatusBadge } from '../../../design-system/ui';
import type { DataTableColumn } from '../../../design-system/ui/DataTable';
import { useHC } from '../state/HCContext';
import { DemoBanner, SectionHeader, BarcodePreview, PrintAction } from './Primitives';
import { HC_DEMO_WATERMARK } from '../state/HCContext';
import type { HCSpecimen } from '../types/healthcare';

export function LaboratoryIS({ initialTab = 'reception' }: { initialTab?: 'reception' | 'results' | 'verify' }) {
  const { specimens, patients, updateSpecimenStatus } = useHC();

  const [tab, setTab] = useState<'reception' | 'results' | 'verify'>(
    initialTab === 'results' || initialTab === 'verify' ? initialTab : 'reception',
  );
  const [selectedId, setSelectedId] = useState(specimens[0]?.id ?? '');
  const [query, setQuery] = useState('');

  const active = specimens.find((s) => s.id === selectedId) ?? specimens[0];

  const filtered = specimens.filter((s) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    const patient = patients.find((p) => p.id === s.patientId);
    return [s.id, s.barcode, patient?.fullName, patient?.uhid]
      .join(' ')
      .toLowerCase()
      .includes(q);
  });

  const handleRelease = (id: string) => {
    updateSpecimenStatus(id, 'released');
  };

  const handleReject = (id: string) => {
    if (window.confirm('Reject this specimen? (demonstration)')) {
      updateSpecimenStatus(id, 'rejected');
    }
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Laboratory Information System (LIS)"
        subtitle="Specimen lifecycle, phlebotomy & barcode accessioning, home collection route preview, result entry, pathologist verification, and watermarked reports."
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
            label="Search specimen / barcode / patient"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search…"
            leftAdornment={<Search className="h-4 w-4" />}
          />
        </div>
        <div className="flex gap-2">
          {(['reception', 'results', 'verify'] as const).map((t) => (
            <Button
              key={t}
              variant={tab === t ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setTab(t)}
            >
              {t === 'reception' ? 'Reception' : t === 'results' ? 'Result entry' : 'Pathologist verify'}
            </Button>
          ))}
        </div>
      </div>

      <div className="bg-[#fff] border border-[#e2e8f0] rounded-xl overflow-hidden">
        <DataTable<HCSpecimen>
          caption="Specimen worklist"
          columns={([
            { key: 'barcode', header: 'Barcode', render: (r: HCSpecimen) => <BarcodePreview value={r.barcode} /> },
            { key: 'patient', header: 'Patient', render: (r: HCSpecimen) => patients.find((p) => p.id === r.patientId)?.fullName ?? r.patientId },
            { key: 'status', header: 'Status', render: (r: HCSpecimen) => <StatusBadge tone="info" label={r.status.replace(/_/g, ' ')} /> },
            { key: 'collected', header: 'Collected', render: (r: HCSpecimen) => r.collectedAt.slice(0, 16) },
            { key: 'action', header: '', render: (r: HCSpecimen) => (
              <div className="flex gap-1">
                <Button variant="outline" size="sm" onClick={() => setSelectedId(r.id)}>
                  Open
                </Button>
                {r.status === 'verified' && (
                  <Button variant="outline" size="sm" onClick={() => handleRelease(r.id)}>
                    Release
                  </Button>
                )}
                {r.status === 'collected' && (
                  <Button variant="outline" size="sm" onClick={() => handleReject(r.id)}>
                    Reject
                  </Button>
                )}
              </div>
            )},
          ] as DataTableColumn<HCSpecimen>[])}
          rows={filtered}
          rowKey={(r: HCSpecimen) => r.id}
          emptyDescription="No specimens match search."
        />
      </div>

      {active && (
        <div className="mt-4 bg-[#fff] border border-[#e2e8f0] rounded-xl p-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--udbhav-ds-text-muted)] mb-3">
            Specimen {active.barcode}
          </h3>
          <div className="grid grid-cols-2 gap-4">
            <div className="p-3 rounded-lg border border-[#e2e8f0]">
              <div className="text-[10px] text-[var(--udbhav-ds-text-muted)] uppercase">Patient</div>
              <div className="font-medium">
                {patients.find((p) => p.id === active.patientId)?.fullName ?? '—'}
              </div>
            </div>
            <div className="p-3 rounded-lg border border-[#e2e8f0]">
              <div className="text-[10px] text-[var(--udbhav-ds-text-muted)] uppercase">Status</div>
              <StatusBadge tone="info" label={active.status.replace(/_/g, ' ')} />
            </div>
            <div className="p-3 rounded-lg border border-[#e2e8f0]">
              <div className="text-[10px] text-[var(--udbhav-ds-text-muted)] uppercase">Results entered</div>
              <div className="font-medium">{active.results.length}</div>
            </div>
            <div className="p-3 rounded-lg border border-[#e2e8f0]">
              <div className="text-[10px] text-[var(--udbhav-ds-text-muted)] uppercase">QR verify</div>
              <div className="font-mono text-[10px]">{active.barcode}</div>
            </div>
          </div>
          <div className="mt-4">
            <PrintAction onPrint={() => window.print()} label="Print lab report" />
          </div>
        </div>
      )}

      <DemoBanner compact message={HC_DEMO_WATERMARK} />
    </div>
  );
}
