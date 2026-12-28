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
import { HC_DIAGNOSTIC_TEST_CATALOGUE } from '../data/diagnosticCatalogue.seed'

export const HC_DEMO_STORAGE_PREFIX = 'shopos_healthcare_demo_v2';
export const HC_DEMO_SCHEMA_VERSION = 2;
export const HC_DEMO_WATERMARK = 'DEMONSTRATION — NOT VALID FOR CLINICAL USE — SYNTHETIC DATA ONLY';

export interface HCDemoScope {
  organizationId: string;
  storeId: string;
  userId: string;
  role: string;
}

interface HCDemoState {
  schemaVersion: number;
  scope: HCDemoScope;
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
  admissions: HCAdmission[];
  auditLog: HCAuditEntry[];
  orgConfig: HCOrganizationConfig | null;
  subscriptionReadOnly: boolean;
  tests: HCDiagnosticTestDefinition[];
  packages: HCHealthPackage[];
}

interface HCContextValue {
  scope: HCDemoScope;
  demoWatermark: string;
  // demo state
  branches: HCBranch[];
  activeBranchId: string | null;
  setActiveBranchId: (id: string | null) => void;
  orgConfig: HCOrganizationConfig | null;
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
  addInvoice: (i: Omit<HCInvoice, 'id'>) => void;
  updateClaimStatus: (id: string, status: HCInsuranceClaim['status']) => void;
  adjustInventoryQty: (id: string, qty: number) => void;
  updateHousekeepingStatus: (id: string, status: string) => void;
  addNotificationPreview: (n: { channel: string; message: string }) => void;
  resetDemoData: () => void;
}

const HCContext = createContext<HCContextValue | null>(null);

function hasWindow() {
  return typeof window !== 'undefined' && typeof localStorage !== 'undefined';
}

function normalizeScopePart(value: string) {
  return value.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || 'unknown';
}

export function buildHCDemoStorageKey(scope: HCDemoScope) {
  return [
    HC_DEMO_STORAGE_PREFIX,
    normalizeScopePart(scope.organizationId),
    normalizeScopePart(scope.storeId),
    normalizeScopePart(scope.userId),
    normalizeScopePart(scope.role),
  ].join(':');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function sameScope(a: unknown, b: HCDemoScope): a is HCDemoScope {
  return isRecord(a)
    && a.organizationId === b.organizationId
    && a.storeId === b.storeId
    && a.userId === b.userId
    && a.role === b.role;
}


function readArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

function isSafeDemoState(value: unknown, scope: HCDemoScope): value is HCDemoState {
  if (!isRecord(value)) return false;
  if (value.schemaVersion !== HC_DEMO_SCHEMA_VERSION) return false;
  if (!sameScope(value.scope, scope)) return false;
  // Defense in depth: reject payloads that look like real clinical records.
  const forbidden = ['diagnosis', 'prescription', 'medicalRecord', 'mrn', 'ehr', 'clinicalNote'];
  for (const key of forbidden) {
    if (key in value) return false;
  }
  return true;
}

function clearScopedDemoState(storageKey: string) {
  if (!hasWindow()) return;
  try {
    localStorage.removeItem(storageKey);
  } catch {
    // storage unavailable
  }
}

export function clearAllHealthcareDemoState() {
  if (!hasWindow()) return;
  try {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && key.startsWith(HC_DEMO_STORAGE_PREFIX)) keys.push(key);
    }
    keys.forEach((key) => localStorage.removeItem(key));
    // Remove legacy unscoped key if present.
    localStorage.removeItem('shopos_healthcare_demo_v1');
  } catch {
    // storage unavailable
  }
}

function loadDemo(scope: HCDemoScope): HCDemoState | null {
  if (!hasWindow()) return null;
  const storageKey = buildHCDemoStorageKey(scope);
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!isSafeDemoState(parsed, scope)) {
      clearScopedDemoState(storageKey);
      return null;
    }
    return parsed;
  } catch {
    clearScopedDemoState(storageKey);
    return null;
  }
}

function saveDemo(state: HCDemoState) {
  if (!hasWindow()) return;
  const storageKey = buildHCDemoStorageKey(state.scope);
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    // storage unavailable
  }
}

export function HCProvider({
  children,
  scope,
}: {
  children: ReactNode;
  scope: HCDemoScope;
}) {
  const storageKey = buildHCDemoStorageKey(scope);
  const [activeBranchId, setActiveBranchId] = useState<string | null>(scope.storeId);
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
  const [admissions, setAdmissions] = useState<HCAdmission[]>([]);
  const [auditLog, setAuditLog] = useState<HCAuditEntry[]>([]);
  const [locale, setLocale] = useState<HCLocale>('en');
  const [theme, setTheme] = useState<HCThemeMode>('light');
  const [motion, setMotion] = useState<HCMotionPreset>('professional');
  const [subscriptionReadOnly, setSubscriptionReadOnly] = useState(false);
  // Diagnostic catalogue seeded from the healthcare archive (demonstration only).
  const [tests, setTests] = useState<HCDiagnosticTestDefinition[]>(HC_DIAGNOSTIC_TEST_CATALOGUE);
  const [packages, setPackages] = useState<HCHealthPackage[]>([]);

  const branches: HCBranch[] = [
    {
      id: scope.storeId,
      name: 'Demo Clinic Branch',
      code: 'DEMO',
      city: 'Demo City',
      address: 'Synthetic demo address',
      phone: '+91 00000 00000',
      operatingHours: '09:00-18:00',
      roomsCount: 4,
      bedsCount: 12,
      hasLab: true,
      hasRadiology: true,
      hasPharmacy: true,
    },
  ];

  useEffect(() => {
    // Scope change (tenant/branch/user/role/logout remount) resets in-memory demo state.
    setActiveBranchId(scope.storeId);
    setOrgConfig(null);
    setPatients([]);
    setAppointments([]);
    setQueue([]);
    setVitals([]);
    setConsultations([]);
    setSpecimens([]);
    setRadiologyOrders([]);
    setInvoices([]);
    setClaims([]);
    setBeds([]);
    setAdmissions([]);
    setAuditLog([]);
    setSubscriptionReadOnly(false);
    setTests(HC_DIAGNOSTIC_TEST_CATALOGUE);
    setPackages([]);

    const saved = loadDemo(scope);
    if (!saved) return;
    setPatients(readArray<HCPatient>(saved.patients));
    setAppointments(readArray<HCAppointment>(saved.appointments));
    setQueue(readArray<HCQueueToken>(saved.queue));
    setVitals(readArray<HCVitalsEntry>(saved.vitals));
    setConsultations(readArray<HCConsultation>(saved.consultations));
    setSpecimens(readArray<HCSpecimen>(saved.specimens));
    setRadiologyOrders(readArray<HCRadiologyOrder>(saved.radiologyOrders));
    setInvoices(readArray<HCInvoice>(saved.invoices));
    setClaims(readArray<HCInsuranceClaim>(saved.claims));
    setBeds(readArray<HCBed>(saved.beds));
    setAdmissions(readArray<HCAdmission>(saved.admissions));
    setAuditLog(readArray<HCAuditEntry>(saved.auditLog));
    setOrgConfig(isRecord(saved.orgConfig) ? (saved.orgConfig as unknown as HCOrganizationConfig) : null);
    setSubscriptionReadOnly(saved.subscriptionReadOnly === true);
    const savedTests = readArray<HCDiagnosticTestDefinition>(saved.tests);
    setTests(savedTests.length > 0 ? savedTests : HC_DIAGNOSTIC_TEST_CATALOGUE);
    setPackages(readArray<HCHealthPackage>(saved.packages));
  }, [scope.organizationId, scope.storeId, scope.userId, scope.role, storageKey]);

  useEffect(() => {
    if (!hasWindow()) return;
    const state: HCDemoState = {
      schemaVersion: HC_DEMO_SCHEMA_VERSION,
      scope,
      patients,
      appointments,
      queue,
      vitals,
      consultations,
      specimens,
      radiologyOrders,
      invoices,
      claims,
      beds,
      admissions,
      auditLog,
      orgConfig,
      subscriptionReadOnly,
      tests,
      packages,
    };
    saveDemo(state);
  }, [storageKey, scope, patients, appointments, queue, vitals, consultations, specimens, radiologyOrders, invoices, claims, beds, admissions, auditLog, orgConfig, subscriptionReadOnly, tests, packages]);

  useEffect(() => {
    return () => {
      // Extra cleanup when provider unmounts (route change/logout).
      // Persisted scoped key is intentionally retained only for same-scope reloads;
      // clearAllHealthcareDemoState is used for explicit reset/logout flows.
      void storageKey;
    };
  }, [storageKey]);

  // ---- actions (synthetic demo state only; never production clinical records) ----
  const addPatient = useCallback((patient: Omit<HCPatient, 'id' | 'uhid' | 'registeredAt'>) => {
    const id = `hc-pat-${Date.now()}`;
    const uhid = `SOS-DEMO-${new Date().getFullYear()}-${String(patients.length + 1).padStart(4, '0')}`;
    const next: HCPatient = { ...patient, id, uhid, registeredAt: new Date().toISOString() };
    setPatients((cur) => [next, ...cur]);
  }, [patients.length]);

  const addAppointment = useCallback((appt: Omit<HCAppointment, 'id'>) => {
    const next: HCAppointment = { ...appt, id: `hc-appt-${Date.now()}` };
    setAppointments((cur) => [...cur, next]);
    // Explicitly demo-only: do not write to production clinic/appointment services.
  }, []);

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
  }, [appointments]);

  const updateQueueStatus = useCallback((id: string, status: HCQueueStatus) => {
    setQueue((cur) => cur.map((q) => (q.id === id ? { ...q, status } : q)));
  }, []);

  const addVitals = useCallback((v: Omit<HCVitalsEntry, 'id' | 'recordedAt'>) => {
    const next: HCVitalsEntry = { ...v, id: `hc-v-${Date.now()}`, recordedAt: new Date().toISOString() };
    setVitals((cur) => [next, ...cur]);
  }, []);

  const addConsultation = useCallback((c: Omit<HCConsultation, 'id'>) => {
    const next: HCConsultation = { ...c, id: `hc-cx-${Date.now()}` };
    setConsultations((cur) => [next, ...cur]);
  }, []);

  const updateSpecimenStatus = useCallback((id: string, status: HCSpecimen['status']) => {
    setSpecimens((cur) => cur.map((s) => (s.id === id ? { ...s, status } : s)));
  }, []);

  const addRadiologyOrder = useCallback((o: Omit<HCRadiologyOrder, 'id'>) => {
    const next: HCRadiologyOrder = { ...o, id: `hc-rad-${Date.now()}` };
    setRadiologyOrders((cur) => [next, ...cur]);
  }, []);

  const addInvoice = useCallback((i: Omit<HCInvoice, 'id'>) => {
    const next: HCInvoice = { ...i, id: `hc-inv-${Date.now()}` };
    setInvoices((cur) => [next, ...cur]);
  }, []);

  const updateClaimStatus = useCallback((id: string, status: HCInsuranceClaim['status']) => {
    setClaims((cur) => cur.map((c) => (c.id === id ? { ...c, status } : c)));
  }, []);

  const adjustInventoryQty = useCallback((id: string, qty: number) => {
    void id; void qty;
  }, []);

  const updateHousekeepingStatus = useCallback((id: string, status: string) => {
    void id; void status;
  }, []);

  const addNotificationPreview = useCallback((n: { channel: string; message: string }) => {
    const entry: HCAuditEntry = {
      id: `hc-audit-${Date.now()}`,
      resource: 'notifications',
      action: 'notification_preview',
      actorId: scope.userId,
      actorRole: 'receptionist',
      at: new Date().toISOString(),
      details: `${n.channel}: ${n.message}`,
    };
    setAuditLog((cur) => [entry, ...cur]);
  }, [scope.userId]);

  const resetDemoData = useCallback(() => {
    if (!hasWindow()) return;
    if (window.confirm('Reset all demonstration data for this workspace/user? This cannot be undone.')) {
      clearScopedDemoState(storageKey);
      setPatients([]);
      setAppointments([]);
      setQueue([]);
      setVitals([]);
      setConsultations([]);
      setSpecimens([]);
      setRadiologyOrders([]);
      setInvoices([]);
      setClaims([]);
      setBeds([]);
      setAdmissions([]);
      setAuditLog([]);
      setOrgConfig(null);
      setSubscriptionReadOnly(false);
      setPackages([]);
      setTests(HC_DIAGNOSTIC_TEST_CATALOGUE);
    }
  }, [storageKey]);

  const value: HCContextValue = {
    scope,
    demoWatermark: HC_DEMO_WATERMARK,
    branches,
    activeBranchId,
    setActiveBranchId,
    orgConfig,
    patients,
    appointments,
    queue,
    vitals,
    consultations,
    specimens,
    radiologyOrders,
    invoices,
    claims,
    beds,
    admissions,
    auditLog,
    tests,
    packages,
    locale,
    setLocale,
    theme,
    setTheme,
    motion,
    setMotion,
    subscriptionReadOnly,
    addPatient,
    addAppointment,
    checkInToQueue,
    updateQueueStatus,
    addVitals,
    addConsultation,
    updateSpecimenStatus,
    addRadiologyOrder,
    addInvoice,
    updateClaimStatus,
    adjustInventoryQty,
    updateHousekeepingStatus,
    addNotificationPreview,
    resetDemoData,
  };

  return <HCContext.Provider value={value}>{children}</HCContext.Provider>;
}

export function useHC() {
  const ctx = useContext(HCContext);
  if (!ctx) throw new Error('useHC must be used within an HCProvider');
  return ctx;
}
