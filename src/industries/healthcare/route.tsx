/*
 * ShopOS Healthcare — route.
 *
 * Mounts the healthcare demonstration workspaces behind the production
 * workspace/entitlement layer. All healthcare surfaces are demonstration-only
 * (synthetic localStorage state, DEMONSTRATION watermarks, role-gated records).
 * Real clinical operations require an approved backend + compliance review.
 *
 * This route is additive to production and does not replace any existing
 * industry route, auth, or business logic.
 */

import { useState } from 'react'
import { useWorkspace } from '../../app/providers/workspace-provider'
import { useNavigate } from '../../app/router'
import { Button, StatePanel, DataTable, StatusBadge } from '../../design-system/ui'
import { useHC, HCProvider } from './state/HCContext'
import {
  CommandCentre,
  PatientsEMR,
  AppointmentsOPD,
  DiagnosticCatalogue,
  DiagnosticMarketplace,
  LaboratoryIS,
  RadiologyIS,
  PatientPortal,
} from './index'
import { DemoBanner, SectionHeader } from './components/Primitives'

const WORKSPACES = [
  { id: 'command', label: 'Command Centre', component: CommandCentre },
  { id: 'patients', label: 'Patients & EMR', component: PatientsEMR },
  { id: 'appointments', label: 'Appointments & OPD', component: AppointmentsOPD },
  { id: 'catalogue', label: 'Diagnostic Catalogue', component: DiagnosticCatalogue },
  { id: 'marketplace', label: 'Book Diagnostics', component: DiagnosticMarketplace },
  { id: 'lab', label: 'Laboratory (LIS)', component: LaboratoryIS },
  { id: 'radiology', label: 'Radiology (RIS)', component: RadiologyIS },
  { id: 'patient_portal', label: 'Patient Portal', component: PatientPortal },
] as const

export function HealthcareRoute({ locale }: { locale: string }) {
  const context = useWorkspace()
  const navigate = useNavigate()
  const organization = context?.workspace?.organization
  const store = context?.store
  const [active, setActive] = useState<string>('command')

  if (!organization || !store) {
    return (
      <div className="space-y-4">
        <StatePanel
          kind="permissionDenied"
          title="Healthcare workspace"
          description="Select a healthcare organization and branch before using the demonstration module."
        />
        <div className="flex justify-end">
          <Button variant="primary" size="sm" onClick={() => navigate('/onboarding')}>
            Go to onboarding
          </Button>
        </div>
      </div>
    )
  }

  return (
    <HCProvider>
      <div className="space-y-5">
        <SectionHeader
          title="ShopOS Healthcare (demonstration)"
          subtitle={`${organization.name} · ${store.name} · Synthetic data — not valid for clinical use`}
        />
        <DemoBanner compact />

        <div className="flex gap-2 overflow-x-auto pb-2 border-b border-[#e2e8f0]">
          {WORKSPACES.map((w) => (
            <button
              key={w.id}
              onClick={() => setActive(w.id)}
              className={`px-3 py-2 text-xs font-medium rounded-md whitespace-nowrap transition ${
                active === w.id
                  ? 'bg-[#1f2937] text-white'
                  : 'bg-[#f8fafc] text-[var(--udbhav-ds-text-muted)] hover:bg-[#e2e8f0]'
              }`}
            >
              {w.label}
            </button>
          ))}
        </div>

        {active === 'command' && <CommandCentre />}
        {active === 'patients' && <PatientsEMR />}
        {active === 'appointments' && <AppointmentsOPD />}
        {active === 'catalogue' && <DiagnosticCatalogue />}
        {active === 'marketplace' && <DiagnosticMarketplace />}
        {active === 'lab' && <LaboratoryIS />}
        {active === 'radiology' && <RadiologyIS />}
        {active === 'patient_portal' && <PatientPortal />}

        <DemoBanner compact message="DEMONSTRATION — NOT VALID FOR CLINICAL USE" />
      </div>
    </HCProvider>
  )
}
