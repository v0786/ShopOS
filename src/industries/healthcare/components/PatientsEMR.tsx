/*
 * ShopOS Healthcare — Patients & EMR workspace (HC-02).
 *
 * Demonstration-only. Synthetic patient data held in HCContext localStorage
 * state; never written to production tables. Confidential clinical records are
 * role-gated. Every screen carries the DEMONSTRATION watermark.
 */

import { useMemo, useState, type FormEvent } from 'react';
import { Search, UserPlus } from 'lucide-react';
import { Button, Dialog, DataTable, TextField, StatusBadge, NotificationBanner, SelectField } from '../../../design-system/ui';
import { StatePanel } from '../../../shared/patterns';
import { useHC } from '../state/HCContext';
import {
  DemoBanner,
  SectionHeader,
  UHIDBadge,
  RestrictedScreen,
  PrintAction,
  DownloadAction,
} from './Primitives';
import { HC_DEMO_WATERMARK } from '../state/HCContext';
import type { HCPatient, HCConsultation } from '../types/healthcare';

const EMR_TABS = [
  'Overview', 'Demographics', 'Medical history', 'Allergies', 'Current medications',
  'Previous surgeries', 'Consultations', 'Vitals', 'Prescriptions', 'Laboratory investigations',
  'Radiology investigations', 'Admissions', 'Nursing notes', 'Procedures', 'Discharge summaries',
  'Documents', 'Billing', 'Insurance', 'Follow-ups', 'Consent', 'Activity history',
] as const;
type EmrTab = (typeof EMR_TABS)[number];

export function PatientsEMR() {
  const {
    patients, addPatient, vitals, consultations, activeBranchId,
  } = useHC();

  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState<EmrTab>('Overview');
  const [regOpen, setRegOpen] = useState(false);
  const [selectedPatientId, setSelectedPatientId] = useState<string | undefined>(undefined);

  // Registration form state
  const [fullName, setFullName] = useState('');
  const [dob, setDob] = useState('1992-05-14');
  const [gender, setGender] = useState<HCPatient['gender']>('Female');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [bloodGroup, setBloodGroup] = useState<HCPatient['bloodGroup']>('Unknown');
  const [allergiesText, setAllergiesText] = useState('');
  const [conditionsText, setConditionsText] = useState('');
  const [emergencyName, setEmergencyName] = useState('');
  const [emergencyPhone, setEmergencyPhone] = useState('');
  const [regError, setRegError] = useState('');

  const filteredPatients = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return patients;
    return patients.filter((p) =>
      `${p.fullName} ${p.uhid} ${p.phone} ${p.email}`.toLowerCase().includes(q)
    );
  }, [patients, query]);

  const patient = patients.find((p) => p.id === selectedPatientId) ?? patients[0];
  const canViewClinical = !!patient && (patient.confidentialFlag === false || selectedPatientId === undefined);

  const handleRegSubmit = (e: FormEvent) => {
    e.preventDefault();
    setRegError('');
    if (!fullName?.trim() || !phone?.trim()) { setRegError('Name and phone are required'); return }
    addPatient({
      fullName: fullName.trim(), dob, age: 0, gender, phone: phone.trim(), email: email.trim(),
      address: address.trim(), preferredLanguage: 'en',
      emergencyContactName: emergencyName.trim(), emergencyContactPhone: emergencyPhone.trim(),
      guardianOrDependant: '', bloodGroup, allergies: allergiesText ? allergiesText.split(',').map(s => s.trim()).filter(Boolean) : [],
      existingConditions: conditionsText ? conditionsText.split(',').map(s => s.trim()).filter(Boolean) : [],
      previousSurgeries: [], currentMedications: [], insuranceProvider: 'Self Pay', policyNumber: '',
      referralSource: 'walk-in', branchId: activeBranchId ?? '', assignedDoctorId: '',
      confidentialFlag: false, familyLinks: [], consents: [],
    });
    setRegOpen(false);
    setFullName(''); setPhone(''); setEmail(''); setAddress(''); setAllergiesText(''); setConditionsText(''); setEmergencyName(''); setEmergencyPhone('');
  };

  if (!patient) {
    return (
      <div className="space-y-4">
        <SectionHeader title="Patients & EMR" subtitle="Register and view patient records (demonstration data)." />
        <DemoBanner compact />
        <StatePanel kind="empty" title="No patients" description="Register your first patient to begin." />
      </div>
    );
  }

  const pVitals = vitals.filter((v) => v.patientId === patient.id);
  const pConsults = consultations.filter((c) => c.patientId === patient.id);

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Patients & Electronic Medical Record"
        subtitle="Search, register, and view patient EMR (demonstration data — not valid for clinical use)."
        action={
          <Button variant="primary" size="sm" onClick={() => { setRegOpen(true); setRegError(''); }} leftIcon={<UserPlus className="h-4 w-4" />}>
            Register Patient
          </Button>
        }
      />
      <DemoBanner compact />
      {!canViewClinical && <RestrictedScreen title="Restricted Clinical Record" description="Your demonstration role cannot view confidential medical records for this patient." />}
      <div className="flex gap-3">
        <div className="flex-1">
          <TextField
            label="Search patients (name, UHID, phone)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search…"
            leftAdornment={<Search className="h-4 w-4" />}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Button variant="outline" size="sm" onClick={() => setActiveTab('Overview')} className={activeTab === 'Overview' ? 'bg-[#1f2937] text-white' : ''}>Overview</Button>
          <Button variant="outline" size="sm" onClick={() => setActiveTab('Consultations')} className={activeTab === 'Consultations' ? 'bg-[#1f2937] text-white' : ''}>Consultations</Button>
          <Button variant="outline" size="sm" onClick={() => setActiveTab('Vitals')} className={activeTab === 'Vitals' ? 'bg-[#1f2937] text-white' : ''}>Vitals</Button>
        </div>
      </div>

      <div className="bg-[#fff] border border-[#e2e8f0] rounded-xl overflow-hidden">
        <DataTable<HCPatient>
          caption="Patient directory"
          columns={[
            { key: 'uhid', header: 'UHID', render: (r: HCPatient) => <UHIDBadge uhid={r.uhid} compact /> },
            { key: 'name', header: 'Name', render: (r: HCPatient) => <div className="font-medium">{r.fullName}</div> },
            { key: 'phone', header: 'Phone', render: (r: HCPatient) => r.phone ?? '—' },
            { key: 'gender', header: 'Gender', render: (r: HCPatient) => r.gender ?? '—' },
            { key: 'branch', header: 'Branch', render: (_r: HCPatient) => activeBranchId ?? '—' },
          ]}
          rows={filteredPatients}
          rowKey={(r: HCPatient) => r.id}
          onRowClick={(r) => setSelectedPatientId(r.id)}
          emptyDescription="No patients match search."
        />
      </div>

      {canViewClinical && patient && (
        <>
          <div className="flex gap-4">
            <div className="flex-1 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--udbhav-ds-text-muted)]">Patient Summary</h3>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-lg bg-[#f8fafc] border border-[#e2e8f0]">
                  <div className="text-[10px] text-[var(--udbhav-ds-text-muted)] uppercase">UHID</div>
                  <div className="font-mono text-sm font-medium">{patient.uhid}</div>
                </div>
                <div className="p-3 rounded-lg bg-[#f8fafc] border border-[#e2e8f0]">
                  <div className="text-[10px] text-[var(--udbhav-ds-text-muted)] uppercase">Age / Gender</div>
                  <div className="font-medium">{patient.age} · {patient.gender}</div>
                </div>
                <div className="p-3 rounded-lg bg-[#f8fafc] border border-[#e2e8f0]">
                  <div className="text-[10px] text-[var(--udbhav-ds-text-muted)] uppercase">Blood group</div>
                  <div className="font-medium">{patient.bloodGroup}</div>
                </div>
                <div className="p-3 rounded-lg bg-[#f8fafc] border border-[#e2e8f0]">
                  <div className="text-[10px] text-[var(--udbhav-ds-text-muted)] uppercase">Consultations</div>
                  <div className="font-medium">{pConsults.length}</div>
                </div>
              </div>
              <div className="mt-4">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--udbhav-ds-text-muted)]">Recent consultations</h4>
                {pConsults.length === 0 ? (
                  <StatePanel kind="empty" title="No consultations" description="Create a consultation from the doctor workspace." />
                ) : (
                  <DataTable<HCConsultation>
                    caption="Consultations"
                    columns={[
                      { key: 'date', header: 'Date', render: (r: HCConsultation) => r.date },
                      { key: 'status', header: 'Status', render: (r: HCConsultation) => <StatusBadge tone="info" label={r.status} /> },
                      { key: 'complaint', header: 'Chief complaint', render: (r: HCConsultation) => r.chiefComplaint ?? '—' },
                    ]}
                    rows={pConsults}
                    rowKey={(r: HCConsultation) => r.id}
                    emptyDescription="No consultations."
                  />
                )}
              </div>
            </div>
            <div className="w-full md:w-[420px] space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--udbhav-ds-text-muted)]">Recent vitals</h3>
              {pVitals.length === 0 ? (
                <StatePanel kind="empty" title="No vitals" description="Record vitals from the nurse workspace." />
              ) : (
                <div className="space-y-2">
                  {pVitals.slice(0, 5).map((v) => (
                    <div key={v.id} className="flex items-center justify-between p-2.5 rounded-lg bg-[#fff] border border-[#e2e8f0] text-sm">
                      <span className="text-[var(--udbhav-ds-text-muted)]">{new Date(v.recordedAt).toLocaleDateString()}</span>
                      <span className="font-mono text-[var(--udbhav-ds-text)]">
                        {v.systolicBp != null && v.diastolicBp != null ? `${v.systolicBp}/${v.diastolicBp}` : '—'} · {v.pulseBpm != null ? `${v.pulseBpm} bpm` : '—'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              <div className="mt-4">
                <PrintAction onPrint={() => window.print()} label="Print record summary" />
                <DownloadAction onDownload={() => { /* demo only */ }} label="Export summary" />
              </div>
            </div>
          </div>
        </>
      )}

      <Dialog open={regOpen} onClose={() => setRegOpen(false)} title="Register patient (synthetic demonstration)">
        <form onSubmit={handleRegSubmit} className="space-y-3">
          <TextField label="Full name" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
          <div className="grid grid-cols-2 gap-3">
            <TextField label="Date of birth" type="date" value={dob} onChange={(e) => setDob(e.target.value)} />
            <SelectField
              label="Gender"
              value={gender}
              onChange={(e) => setGender(e.target.value as HCPatient['gender'])}
              options={['Female','Male','Other','Prefer not to say'].map(g => ({ value: g, label: g }))}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <TextField label="Phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required />
            <SelectField label="Blood group" value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value as HCPatient['bloodGroup'])} options={['Unknown','A+','A-','B+','B-','AB+','AB-','O+','O-'].map(v => ({value:v,label:v}))} />
          </div>
          <TextField label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <TextField label="Address" value={address} onChange={(e) => setAddress(e.target.value)} />
          <TextField label="Allergies (comma separated)" value={allergiesText} onChange={(e) => setAllergiesText(e.target.value)} placeholder="e.g. Penicillin, Dust" />
          <TextField label="Existing conditions (comma separated)" value={conditionsText} onChange={(e) => setConditionsText(e.target.value)} placeholder="e.g. Diabetes, Hypertension" />
          <div className="grid grid-cols-2 gap-3">
            <TextField label="Emergency contact name" value={emergencyName} onChange={(e) => setEmergencyName(e.target.value)} />
            <TextField label="Emergency contact phone" value={emergencyPhone} onChange={(e) => setEmergencyPhone(e.target.value)} />
          </div>
          {regError && <NotificationBanner tone="error" title="Validation error" description={regError} />}
          <p className="text-xs text-[var(--udbhav-ds-text-muted)]">{HC_DEMO_WATERMARK}. Do not enter real patient clinical records.</p>
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => { setRegOpen(false); setRegError(''); }}>Cancel</Button>
            <Button variant="primary" size="sm" type="submit">Save patient</Button>
          </div>
        </form>
      </Dialog>

      <DemoBanner compact message={HC_DEMO_WATERMARK} />
    </div>
  );
}
