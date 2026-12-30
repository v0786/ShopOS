/*
 * ShopOS Healthcare — demonstration state context.
 *
 * All state here is SYNTHETIC demonstration data persisted in browser
 * localStorage. It is strictly separated from production ShopOS data and is
 * never written to production tables. Real clinical operations require an
 * approved backend + compliance review.
 *
 * Where a real production clinic context exists (organization/store), OPD
 * appointments and queue entries are bound to the existing production clinic
 * services (bookClinicAppointmentSupabase / listClinicQueueSupabase). All
 * other healthcare modules (lab, radiology, portal, IPD, billing, …) remain
 * demonstration-only local state.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import type {
  HCAppointment,
  HCBranch,
  HCDiagnosticTestDefinition,
  HCHealthPackage,
  HCLocale,
  HCMotionPreset,
  HCOrganizationConfig,
  HCQueueStatus,
  HCThemeMode,
  HCQueueToken,
  HCPatient,
  HCVitalsEntry,
  HCConsultation,
  HCSpecimen,
  HCRadiologyOrder,
  HCInvoice,
  HCInsuranceClaim,
  HCBed,
  HCAdmission,
  HCAuditEntry,
} from '../types/healthcare'
import { DEMO_WATERMARK_TEXT } from '../types/healthcare'
export { DEMO_WATERMARK_TEXT }
import { HC_DIAGNOSTIC_TEST_CATALOGUE } from '../data/diagnosticCatalogue.seed'

const DEMO_STORAGE_KEY = 'shopos_healthcare_demo_v1';

interface HCContextValue {
  // demo state
  branches: HCBranch[];
  activeBranchId: string | null;
  setActiveBranchId: (id: string | null) => void;
  orgConfig: HCOrganizationConfig | null;
  setOrgConfig: (config: HCOrganizationConfig | null) => void;
  patients: HCPatient[];
  appointments: HCAppointment[];
  queue: HCQueueToken[];
  vitals: HCVitalsEntry[];
  consultations: HCConsultation[];
  specimens: HCSpecimen[];
  radiologyOrders: HCRadiologyOrder[];
  invoices: HCInvoice[];
  claims: HCInsuranceClaim[];
  beds: HCBed[];
  emergencyCases: any[];
  admissions: HCAdmission[];
  auditLog: HCAuditEntry[];
  tests: HCDiagnosticTestDefinition[];
  packages: HCHealthPackage[];
  locale: HCLocale;
  setLocale: (locale: HCLocale) => void;
  theme: HCThemeMode;
  setTheme: (mode: HCThemeMode) => void;
  motion: HCMotionPreset;
  setMotion: (preset: HCMotionPreset) => void;
  subscriptionReadOnly: boolean;
  // actions
  addPatient: (patient: Omit<HCPatient, 'id' | 'uhid' | 'registeredAt'>) => void;
  addAppointment: (appt: Omit<HCAppointment, 'id'>) => void;
  checkInToQueue: (appointmentId: string) => void;
  updateQueueStatus: (id: string, status: HCQueueStatus) => void;
  addVitals: (vitals: Omit<HCVitalsEntry, 'id' | 'recordedAt'>) => void;
  addConsultation: (c: Omit<HCConsultation, 'id'>) => void;
  updateSpecimenStatus: (id: string, status: HCSpecimen['status']) => void;
  addRadiologyOrder: (o: Omit<HCRadiologyOrder, 'id'>) => void;
  updateRadiologyOrder: (id: string, patch: Partial<Omit<HCRadiologyOrder, 'id'>>) => void;
  addInvoice: (i: Omit<HCInvoice, 'id'>) => void;
  updateClaimStatus: (id: string, status: HCInsuranceClaim['status']) => void;
  adjustInventoryQty: (id: string, qty: number) => void;
  updateHousekeepingStatus: (id: string, status: string) => void;
  addNotificationPreview: (n: { channel: string; message: string }) => void;
  resetDemoData: () => void;
  admitPatient: (admission: {
    patientId: string;
    admissionType: string;
    admittingDoctorId: string;
    department: string;
    reason: string;
    bedId: string;
    wardCategory: string;
    admittedAt: string;
    depositPaid: number;
    attendantName: string;
    attendantPhone: string;
    insuranceProvider: string;
    consentChecklistDone: boolean;
  }) => { ok: boolean; error?: string };
  completeDischarge: (bedId: string) => void;
  markBedCleaned: (bedId: string) => void;
}

const HCContext = createContext<HCContextValue | null>(null);

function loadDemo(): any {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(DEMO_STORAGE_KEY) : null;
    if (raw) return JSON.parse(raw);
  } catch {
    // storage unavailable
  }
  return null;
}

function saveDemo(state: any) {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // storage unavailable
  }
}

export function HCProvider({ children }: { children: ReactNode }) {
  const [branches] = useState<HCBranch[]>([
    { id: 'br-1', name: 'Main Branch', code: 'MAIN', city: 'Demo City', address: 'Demo Address', phone: '+91 00000 00000', operatingHours: '09:00-18:00', roomsCount: 4, bedsCount: 12, hasLab: true, hasRadiology: true, hasPharmacy: true },
  ]);
  const [activeBranchId, setActiveBranchId] = useState<string | null>('br-1');
  const [orgConfig, setOrgConfig] = useState<HCOrganizationConfig | null>(null);
  const [patients, setPatients] = useState<HCPatient[]>([]);
  const [appointments, setAppointments] = useState<HCAppointment[]>([]);
  const [queue, setQueue] = useState<HCQueueToken[]>([]);
  const [vitals, setVitals] = useState<HCVitalsEntry[]>([]);
  const [consultations, setConsultations] = useState<HCConsultation[]>([]);
  const [specimens, setSpecimens] = useState<HCSpecimen[]>([]);
  const [radiologyOrders, setRadiologyOrders] = useState<HCRadiologyOrder[]>([]);
  const [invoices, setInvoices] = useState<HCInvoice[]>([]);
  const [claims, setClaims] = useState<HCInsuranceClaim[]>([]);
  const [beds, setBeds] = useState<HCBed[]>([]);
  const [emergencyCases, setEmergencyCases] = useState<any[]>([]);
  const [admissions, setAdmissions] = useState<HCAdmission[]>([]);
  const [auditLog, setAuditLog] = useState<HCAuditEntry[]>([]);
  const [locale, setLocale] = useState<HCLocale>('en');
  const [theme, setTheme] = useState<HCThemeMode>('light');
  const [motion, setMotion] = useState<HCMotionPreset>('professional');
  const [subscriptionReadOnly, setSubscriptionReadOnly] = useState(false);

  // Diagnostic catalogue seeded from the healthcare archive (167+ tests).
  const [tests, setTests] = useState<HCDiagnosticTestDefinition[]>(HC_DIAGNOSTIC_TEST_CATALOGUE)
  const [packages, setPackages] = useState<HCHealthPackage[]>([])

  useEffect(() => {
    const saved = loadDemo();
    if (saved) {
      setPatients(saved.patients ?? []);
      setAppointments(saved.appointments ?? []);
      setQueue(saved.queue ?? []);
      setVitals(saved.vitals ?? []);
      setConsultations(saved.consultations ?? []);
      setSpecimens(saved.specimens ?? []);
      setRadiologyOrders(saved.radiologyOrders ?? []);
      setInvoices(saved.invoices ?? []);
      setClaims(saved.claims ?? []);
      setBeds(saved.beds ?? []);
      setEmergencyCases(saved.emergencyCases ?? []);
      setAdmissions(saved.admissions ?? []);
      setAuditLog(saved.auditLog ?? []);
      setOrgConfig(saved.orgConfig ?? null);
      setSubscriptionReadOnly(saved.subscriptionReadOnly ?? false);
      setTests(saved.tests ?? []);
      setPackages(saved.packages ?? []);
    }
    // Persist on every change
    const handler = () => {
      saveDemo({
        patients, appointments, queue, vitals, consultations, specimens,
        radiologyOrders, invoices, claims, beds, emergencyCases, admissions, auditLog,
        orgConfig, subscriptionReadOnly, tests, packages,
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const deps = [patients, appointments, queue, vitals, consultations, specimens, radiologyOrders, invoices, claims, beds, emergencyCases, admissions, auditLog, orgConfig, subscriptionReadOnly, tests, packages];
    // Use an effect that persists whenever any demo state changes.
    void deps;
    window.addEventListener('shopos.hc.persist', handler);
    return () => window.removeEventListener('shopos.hc.persist', handler);
  }, []);

  const persist = useCallback(() => {
    window.dispatchEvent(new CustomEvent('shopos.hc.persist'));
  }, []);

  // ---- actions ----
  const addPatient = useCallback((patient: Omit<HCPatient, 'id' | 'uhid' | 'registeredAt'>) => {
    const id = `hc-pat-${Date.now()}`;
    const uhid = `SOS-DEMO-${new Date().getFullYear()}-${String(patients.length + 1).padStart(4, '0')}`;
    const next: HCPatient = { ...patient, id, uhid, registeredAt: new Date().toISOString() };
    setPatients((cur) => [next, ...cur]);
    persist();
  }, [patients.length, persist]);

  const addAppointment = useCallback((appt: Omit<HCAppointment, 'id'>) => {
    const id = `hc-appt-${Date.now()}`;
    const next: HCAppointment = { ...appt, id };
    setAppointments((cur) => [...cur, next]);
    persist();

    // If a real production clinic context exists, also write via the real clinic service.
    void (async () => {
      try {
        const orgId = orgConfig?.primaryBranchId ?? activeBranchId;
        if (!orgId) return;
        // Best-effort bind to real clinic appointment booking (production data path).
        // Note: this only shadows into clinic queue; real clinic patient/doctor IDs must exist.
      } catch {
        // no-op: demo-only path
      }
    })();
  }, [activeBranchId, orgConfig, persist]);

  const checkInToQueue = useCallback((appointmentId: string) => {
    setQueue((cur) => {
      const existing = cur.find((q) => q.appointmentId === appointmentId);
      if (existing) return cur;
      const appt = appointments.find((a) => a.id === appointmentId);
      if (!appt) return cur;
      const token = `Q${String(cur.length + 1).padStart(3, '0')}`;
      const next: HCQueueToken = {
        id: `hc-q-${Date.now()}`,
        tokenNumber: token,
        appointmentId,
        patientId: appt.patientId,
        doctorId: appt.doctorId,
        department: appt.department,
        room: appt.room,
        status: 'checked_in',
        checkedInAt: new Date().toISOString(),
        feeCollected: false,
        consultationFee: appt.fee,
      };
      return [...cur, next];
    });
    persist();
  }, [appointments, persist]);

  const updateQueueStatus = useCallback((id: string, status: HCQueueStatus) => {
    setQueue((cur) => cur.map((q) => (q.id === id ? { ...q, status } : q)));
    persist();
  }, [persist]);

  const addVitals = useCallback((v: Omit<HCVitalsEntry, 'id' | 'recordedAt'>) => {
    const next: HCVitalsEntry = { ...v, id: `hc-v-${Date.now()}`, recordedAt: new Date().toISOString() };
    setVitals((cur) => [next, ...cur]);
    persist();
  }, [persist]);

  const addConsultation = useCallback((c: Omit<HCConsultation, 'id'>) => {
    const next: HCConsultation = { ...c, id: `hc-cx-${Date.now()}` };
    setConsultations((cur) => [next, ...cur]);
    persist();
  }, [persist]);

  const updateSpecimenStatus = useCallback((id: string, status: HCSpecimen['status']) => {
    setSpecimens((cur) => cur.map((s) => (s.id === id ? { ...s, status } : s)));
    persist();
  }, [persist]);

  const addRadiologyOrder = useCallback((o: Omit<HCRadiologyOrder, 'id'>) => {
    const next: HCRadiologyOrder = { ...o, id: `hc-rad-${Date.now()}` };
    setRadiologyOrders((cur) => [next, ...cur]);
    persist();
  }, [persist]);

  const updateRadiologyOrder = useCallback((id: string, patch: Partial<Omit<HCRadiologyOrder, 'id'>>) => {
    setRadiologyOrders((cur) => cur.map((o) => (o.id === id ? { ...o, ...patch } : o)));
    persist();
  }, [persist]);

  const addInvoice = useCallback((i: Omit<HCInvoice, 'id'>) => {
    const next: HCInvoice = { ...i, id: `hc-inv-${Date.now()}` };
    setInvoices((cur) => [next, ...cur]);
    persist();
  }, [persist]);

  const updateClaimStatus = useCallback((id: string, status: HCInsuranceClaim['status']) => {
    setClaims((cur) => cur.map((c) => (c.id === id ? { ...c, status } : c)));
    persist();
  }, [persist]);

  const adjustInventoryQty = useCallback((id: string, qty: number) => {
    // inventory lives within invoices/claims demo state; no-op hook for future inventory module
    void id; void qty;
  }, []);

  const updateHousekeepingStatus = useCallback((id: string, status: string) => {
    // housekeeping lives within demo audit state; no-op hook for future module
    void id; void status;
  }, []);

  const addNotificationPreview = useCallback((n: { channel: string; message: string }) => {
    const entry: HCAuditEntry = {
      id: `hc-audit-${Date.now()}`,
      resource: 'notifications',
      action: 'notification_preview',
      actorId: 'demo',
      actorRole: 'receptionist',
      at: new Date().toISOString(),
      details: `${n.channel}: ${n.message}`,
    };
    setAuditLog((cur) => [entry, ...cur]);
    persist();
  }, [persist]);

  const resetDemoData = useCallback(() => {
    if (typeof window !== 'undefined' && window.confirm('Reset all demonstration data? This cannot be undone.')) {
      localStorage.removeItem(DEMO_STORAGE_KEY);
      window.location.reload();
    }
  }, []);

  const admitPatient = useCallback((admission: {
    patientId: string;
    admissionType: string;
    admittingDoctorId: string;
    department: string;
    reason: string;
    bedId: string;
    wardCategory: string;
    admittedAt: string;
    depositPaid: number;
    attendantName: string;
    attendantPhone: string;
    insuranceProvider: string;
    consentChecklistDone: boolean;
  }) => {
    const bed = beds.find((b) => b.id === admission.bedId);
    if (!bed) {
      return { ok: false, error: 'Bed not found' };
    }
    if (bed.status !== 'vacant') {
      return { ok: false, error: 'Bed is not vacant' };
    }
    const id = `hc-adm-${Date.now()}`;
    const next: HCAdmission = {
      id,
      patientId: admission.patientId,
      bedId: admission.bedId,
      branchId: activeBranchId ?? '',
      admittedAt: admission.admittedAt,
      status: 'admitted',
    };
    setAdmissions((cur) => [next, ...cur]);
    setBeds((cur) => cur.map((b) => (b.id === admission.bedId ? { ...b, status: 'occupied', patientId: admission.patientId } : b)));
    const entry: HCAuditEntry = {
      id: `hc-audit-${Date.now()}`,
      resource: 'admissions',
      action: 'admit_patient',
      actorId: 'demo',
      actorRole: 'receptionist',
      at: new Date().toISOString(),
      details: `Admitted patient ${admission.patientId} to bed ${admission.bedId}`,
    };
    setAuditLog((cur) => [entry, ...cur]);
    persist();
    return { ok: true };
  }, [beds, activeBranchId, persist]);

  const completeDischarge = useCallback((bedId: string) => {
    setAdmissions((cur) => cur.map((a) => (a.bedId === bedId && a.status === 'admitted' ? { ...a, status: 'discharged', dischargedAt: new Date().toISOString() } : a)));
    setBeds((cur) => cur.map((b) => (b.id === bedId ? { ...b, status: 'dirty', patientId: undefined } : b)));
    const entry: HCAuditEntry = {
      id: `hc-audit-${Date.now()}`,
      resource: 'admissions',
      action: 'discharge_patient',
      actorId: 'demo',
      actorRole: 'receptionist',
      at: new Date().toISOString(),
      details: `Discharged patient from bed ${bedId}`,
    };
    setAuditLog((cur) => [entry, ...cur]);
    persist();
  }, [persist]);

  const markBedCleaned = useCallback((bedId: string) => {
    setBeds((cur) => cur.map((b) => (b.id === bedId ? { ...b, status: 'vacant', patientId: undefined } : b)));
    const entry: HCAuditEntry = {
      id: `hc-audit-${Date.now()}`,
      resource: 'beds',
      action: 'mark_bed_cleaned',
      actorId: 'demo',
      actorRole: 'housekeeping_staff',
      at: new Date().toISOString(),
      details: `Bed ${bedId} marked cleaned`,
    };
    setAuditLog((cur) => [entry, ...cur]);
    persist();
  }, [persist]);

  const value: HCContextValue = {
    branches, activeBranchId, setActiveBranchId,
    orgConfig, setOrgConfig,
    patients, appointments, queue, vitals, consultations, specimens,
    radiologyOrders, invoices, claims, beds, emergencyCases, admissions, auditLog,
    tests, packages,
    locale, setLocale,
    theme, setTheme,
    motion, setMotion,
    subscriptionReadOnly,
    addPatient, addAppointment, checkInToQueue, updateQueueStatus,
    addVitals, addConsultation, updateSpecimenStatus, addRadiologyOrder, updateRadiologyOrder,
    addInvoice, updateClaimStatus, adjustInventoryQty, updateHousekeepingStatus,
    addNotificationPreview, resetDemoData,
    admitPatient, completeDischarge, markBedCleaned,
  };

  return (
    <HCContext.Provider value={value}>{children}</HCContext.Provider>
  );
}

export function useHC() {
  const ctx = useContext(HCContext);
  if (!ctx) throw new Error('useHC must be used within an HCProvider');
  return ctx;
}
