// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { HealthcareRoute } from './route'
import { HCProvider, buildHCDemoStorageKey, clearAllHealthcareDemoState } from './state/HCContext'

const workspaceMocks = vi.hoisted(() => ({
  useWorkspace: vi.fn(),
  navigate: vi.fn(),
}))

vi.mock('../../app/providers/workspace-provider', () => ({
  useWorkspace: workspaceMocks.useWorkspace,
}))

vi.mock('../../app/router', () => ({
  useNavigate: () => workspaceMocks.navigate,
}))

const clinicWorkspace = {
  workspace: {
    organization: { id: 'org-a', name: 'Clinic A' },
    role: 'owner',
    industry: 'clinic',
    modules: ['catalogue'],
    access: { has_access: true },
  },
  store: { id: 'store-a', name: 'Branch A' },
  userId: 'user-a',
}

function renderRoute() {
  return render(<HealthcareRoute />)
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  workspaceMocks.useWorkspace.mockReturnValue(clinicWorkspace)
  ;(import.meta.env as any).DEV = true
})

afterEach(() => {
  cleanup()
  ;(import.meta.env as any).DEV = true
})

describe('HealthcareRoute C06.01 guard', () => {
  it('renders synthetic demo only for DEV + authenticated clinic workspace with active access', async () => {
    renderRoute()
    expect(await screen.findByText(/ShopOS Healthcare \(DEV synthetic demo\)/i)).toBeInTheDocument()
    expect(screen.getAllByText(/DEMONSTRATION — NOT VALID FOR CLINICAL USE/i).length).toBeGreaterThan(0)
  })

  it('blocks non-clinic workspace', () => {
    workspaceMocks.useWorkspace.mockReturnValue({
      ...clinicWorkspace,
      workspace: { ...clinicWorkspace.workspace, industry: 'grocery' },
    })
    renderRoute()
    expect(screen.getByText('Healthcare demo unavailable')).toBeInTheDocument()
    expect(screen.queryByText(/Command Centre/i)).not.toBeInTheDocument()
  })

  it('blocks when active access is missing', () => {
    workspaceMocks.useWorkspace.mockReturnValue({
      ...clinicWorkspace,
      workspace: { ...clinicWorkspace.workspace, access: { has_access: false } },
    })
    renderRoute()
    expect(screen.getByText('Healthcare demo unavailable')).toBeInTheDocument()
  })

  it('blocks when workspace/store context is missing', () => {
    workspaceMocks.useWorkspace.mockReturnValue({ workspace: null, store: null, userId: 'user-a' })
    renderRoute()
    expect(screen.getByText('Healthcare demo unavailable')).toBeInTheDocument()
  })

  it('blocks in non-DEV builds even for authorized clinic workspace', () => {
    ;(import.meta.env as any).DEV = false
    renderRoute()
    expect(screen.getByText('Healthcare demo unavailable')).toBeInTheDocument()
    expect(screen.queryByText(/DEV synthetic demo/i)).not.toBeInTheDocument()
  })
})

describe('HC demo storage scoping', () => {
  it('uses a tenant/branch/user/role scoped key (no global ./healthcare key)', () => {
    const key = buildHCDemoStorageKey({ organizationId: 'org-a', storeId: 'store-a', userId: 'user-a', role: 'owner' })
    expect(key).toContain('org-a')
    expect(key).toContain('store-a')
    expect(key).toContain('user-a')
    expect(key).toContain('owner')
    expect(key).not.toBe('./healthcare')
    expect(key.startsWith('shopos_healthcare_demo_v2:')).toBe(true)
  })

  it('does not read another tenant/branch scope and clears invalid payloads', () => {
    const scopeA = { organizationId: 'org-a', storeId: 'store-a', userId: 'user-a', role: 'owner' }
    const scopeB = { organizationId: 'org-b', storeId: 'store-b', userId: 'user-b', role: 'owner' }
    const keyA = buildHCDemoStorageKey(scopeA)
    const keyB = buildHCDemoStorageKey(scopeB)

    localStorage.setItem(keyA, JSON.stringify({
      schemaVersion: 2,
      scope: scopeA,
      patients: [{ id: 'p1', uhid: 'SOS-DEMO-1', fullName: 'Tenant A Patient', age: 1, gender: 'Other', branchId: 'store-a', confidentialFlag: false, familyLinks: [], consents: [], allergies: [], existingConditions: [], previousSurgeries: [], currentMedications: [], dob: '', phone: '', email: '', address: '', preferredLanguage: 'en', emergencyContactName: '', emergencyContactPhone: '', guardianOrDependant: '', bloodGroup: 'Unknown', insuranceProvider: '', policyNumber: '', referralSource: '', assignedDoctorId: '', registeredAt: new Date().toISOString() }],
      appointments: [], queue: [], vitals: [], consultations: [], specimens: [], radiologyOrders: [], invoices: [], claims: [], beds: [], admissions: [], auditLog: [], orgConfig: null, subscriptionReadOnly: false, tests: [], packages: [],
    }))
    // invalid shape for scope B (wrong scope inside payload)
    localStorage.setItem(keyB, JSON.stringify({ schemaVersion: 2, scope: scopeA, patients: [{ fullName: 'leak' }] }))

    render(<HCProvider scope={scopeB}><div data-testid="child" /></HCProvider>)
    expect(screen.getByTestId('child')).toBeInTheDocument()
    // invalid/mismatched payload must not leak another tenant's data.
    expect(localStorage.getItem(keyB)).not.toContain('leak')
    expect(localStorage.getItem(keyB)).not.toContain('org-a')
    const savedB = JSON.parse(localStorage.getItem(keyB) ?? '{}')
    expect(savedB.scope).toEqual(scopeB)
    // scope A data remains untouched
    expect(localStorage.getItem(keyA)).toContain('Tenant A Patient')
  })

  it('clearAllHealthcareDemoState removes scoped demo keys only by prefix', () => {
    localStorage.setItem(buildHCDemoStorageKey({ organizationId: 'o', storeId: 's', userId: 'u', role: 'r' }), '{"schemaVersion":2}')
    localStorage.setItem('shopos_healthcare_demo_v1', 'legacy')
    localStorage.setItem('unrelated', 'keep')
    clearAllHealthcareDemoState()
    expect(localStorage.getItem('unrelated')).toBe('keep')
    expect(localStorage.getItem('shopos_healthcare_demo_v1')).toBeNull()
    expect(localStorage.getItem(buildHCDemoStorageKey({ organizationId: 'o', storeId: 's', userId: 'u', role: 'r' }))).toBeNull()
  })
})
