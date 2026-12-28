/*
 * ShopOS Healthcare — Diagnostic Test Master & Marketplace (HC-05 / HC-06).
 *
 * Demonstration-only. Test catalogue seeded from the healthcare archive
 * (configurable definitions, pending professional review of reference ranges
 * and prep instructions). Booking cart and family-member selection are demo
 * local state. No automated diagnosis. Carries the DEMONSTRATION watermark.
 */

import { useMemo, useState } from 'react';
import { Search, ShoppingCart } from 'lucide-react';
import { Button, DataTable, TextField, StatusBadge, SelectField } from '../../../design-system/ui';
import type { DataTableColumn } from '../../../design-system/ui/DataTable';
import { useHC } from '../state/HCContext';
import { DemoBanner, SectionHeader } from './Primitives';
import { HC_DEMO_WATERMARK } from '../state/HCContext';
import type { HCDiagnosticTestDefinition } from '../types/healthcare';

export function DiagnosticCatalogue() {
  const { tests, packages: pkgs, addRadiologyOrder } = useHC();

  const [query, setQuery] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [cart, setCart] = useState<string[]>([]);

  const departments = useMemo(() => {
    const set = new Set<string>();
    tests.forEach((t) => set.add(t.department));
    return ['all', ...Array.from(set).sort()];
  }, [tests]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tests.filter((t) => {
      const matchText = [t.id, t.code, t.name, t.shortName, t.department, t.category, t.specimen, ...t.aliases].join(' ').toLowerCase().includes(q);
      const matchDept = departmentFilter === 'all' || t.department === departmentFilter;
      return matchText && matchDept;
    });
  }, [tests, query, departmentFilter]);

  const inCart = (id: string) => cart.includes(id);
  const toggleCart = (id: string) => setCart((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));

  const total = cart.reduce((sum, id) => sum + (tests.find((t) => t.id === id)?.price ?? 0), 0);

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Diagnostic Test Master"
        subtitle={`Searchable catalogue of ${tests.length} configurable test & radiology definitions. Reference ranges and prep instructions require professional review.`}
        action={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" disabled={cart.length === 0} onClick={() => { addRadiologyOrder({ patientId: '', testId: '', modality: '', investigationName: '', orderedByDoctorId: '', scheduledDate: '', scheduledTime: '', status: 'scheduled', technicianName: '', radiologistName: '', findingsDraft: '', impressionDraft: '', confidential: false, price: total }); setCart([]); }}>
              <ShoppingCart className="h-4 w-4" /> Book cart ({cart.length}) — ₹{total}
            </Button>
          </div>
        }
      />
      <DemoBanner compact />

      <div className="flex gap-3">
        <div className="flex-1">
          <TextField
            label="Search tests, aliases (Hb, Sugar, CBC, SGPT…)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search…"
            leftAdornment={<Search className="h-4 w-4" />}
          />
        </div>
        <div className="w-full sm:w-[220px]">
          <SelectField
            label="Department"
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            options={departments.map((d) => ({ value: d, label: d }))}
          />
        </div>
      </div>

      <div className="bg-[#fff] border border-[#e2e8f0] rounded-xl overflow-hidden">
        <DataTable<HCDiagnosticTestDefinition>
          caption="Diagnostic test catalogue"
          columns={([
            { key: 'code', header: 'Code', render: (r: HCDiagnosticTestDefinition) => <span className="font-mono text-xs text-[var(--udbhav-ds-text-muted)]">{r.code}</span> },
            { key: 'name', header: 'Test', render: (r: HCDiagnosticTestDefinition) => <div className="font-medium">{r.name}{r.shortName ? ` (${r.shortName})` : ''}</div> },
            { key: 'department', header: 'Department', render: (r: HCDiagnosticTestDefinition) => r.department },
            { key: 'specimen', header: 'Specimen', render: (r: HCDiagnosticTestDefinition) => r.specimen },
            { key: 'format', header: 'Format', render: (_r: HCDiagnosticTestDefinition) => <StatusBadge tone="info" label="Configurable" /> },
            { key: 'price', header: 'Price (₹)', render: (r: HCDiagnosticTestDefinition) => String(r.price) },
            { key: 'tat', header: 'TAT', render: (r: HCDiagnosticTestDefinition) => `${r.tatHours} hrs` },
            { key: 'action', header: '', render: (r: HCDiagnosticTestDefinition) => (
              <Button variant="outline" size="sm" onClick={() => toggleCart(r.id)} disabled={inCart(r.id)}>
                {inCart(r.id) ? 'In cart' : 'Add'}
              </Button>
            )},
          ] as DataTableColumn<HCDiagnosticTestDefinition>[])}
          rows={filtered}
          rowKey={(r: HCDiagnosticTestDefinition) => r.id}
          emptyDescription="No tests match search."
        />
      </div>

      <div className="flex items-end justify-between gap-3">
        <div className="text-sm">
          <span className="font-semibold">{cart.length} item(s) in cart</span>{' · '}
          <span className="text-[var(--udbhav-ds-text-muted)]">Estimated ₹{total}</span>
        </div>
        <div className="text-xs text-[var(--udbhav-ds-text-muted)]">
          Configuration placeholders pending lab review — not valid for clinical use.
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {pkgs.map((pkg) => (
          <div key={pkg.id} className="p-4 rounded-xl border border-[#e2e8f0] bg-[#f8fafc]">
            <div className="font-medium">{pkg.name}</div>
            <div className="text-xs text-[var(--udbhav-ds-text-muted)]">{pkg.description}</div>
            <div className="text-sm font-semibold mt-1">₹{pkg.price}</div>
            <div className="text-[10px] text-[var(--udbhav-ds-text-muted)] mt-1">{pkg.tests.length} tests</div>
          </div>
        ))}
      </div>

      <DemoBanner compact message={HC_DEMO_WATERMARK} />
    </div>
  );
}

export function DiagnosticMarketplace() {
  const { tests, patients } = useHC();

  const [query, setQuery] = useState('');
  const [patientId, setPatientId] = useState(patients[0]?.id ?? '');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tests.filter((t) => [t.id, t.code, t.name, t.department, t.specimen].join(' ').toLowerCase().includes(q));
  }, [tests, query]);

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Book Diagnostics (Marketplace)"
        subtitle="Book diagnostic tests & health packages with family-member selection, home sample collection, and laboratory appointment booking. Demonstration data."
        action={
          <Button variant="primary" size="sm" disabled={!patientId}>
            Book selected
          </Button>
        }
      />
      <DemoBanner compact />

      <div className="flex gap-3">
        <div className="flex-1">
          <SelectField
            label="Patient / family member"
            value={patientId}
            onChange={(e) => setPatientId(e.target.value)}
            required
            options={[
              { value: '', label: 'Select patient…' },
              ...patients.map((p) => ({ value: p.id, label: `${p.fullName} · ${p.uhid}` })),
            ]}
          />
        </div>
        <div className="flex-1">
          <TextField label="Search tests & packages" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search…" leftAdornment={<Search className="h-4 w-4" />} />
        </div>
      </div>

      <div className="bg-[#fff] border border-[#e2e8f0] rounded-xl overflow-hidden">
        <DataTable<HCDiagnosticTestDefinition>
          caption="Bookable diagnostics"
          columns={([
            { key: 'name', header: 'Test / package', render: (r: HCDiagnosticTestDefinition) => <div className="font-medium">{r.name}</div> },
            { key: 'department', header: 'Department', render: (r: HCDiagnosticTestDefinition) => r.department },
            { key: 'specimen', header: 'Specimen', render: (r: HCDiagnosticTestDefinition) => r.specimen },
            { key: 'price', header: 'Price (₹)', render: (r: HCDiagnosticTestDefinition) => String(r.price) },
            { key: 'home', header: 'Home collection', render: (_r: HCDiagnosticTestDefinition) => <StatusBadge tone="neutral" label="Available" /> },
            { key: 'action', header: '', render: (_r: HCDiagnosticTestDefinition) => <Button variant="outline" size="sm">Book</Button> },
          ] as DataTableColumn<HCDiagnosticTestDefinition>[])}
          rows={filtered}
          rowKey={(r: HCDiagnosticTestDefinition) => r.id}
          emptyDescription="No tests match search."
        />
      </div>

      <DemoBanner compact message={HC_DEMO_WATERMARK} />
    </div>
  );
}
