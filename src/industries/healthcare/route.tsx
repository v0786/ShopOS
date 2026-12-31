/*
 * ShopOS Healthcare — DEV-only synthetic demo route.
 *
 * C06.01: healthcare demo is mounted only through App.tsx behind
 * import.meta.env.DEV && authenticated clinic workspace && active access.
 * This route is defensive as well and renders only synthetic local demo state
 * scoped to tenant/branch/user/role in HCContext (no production clinical
 * records, no unscoped browser persistence).
 */

import { useState } from 'react'
import { useWorkspace } from '../../app/providers/workspace-provider'
import { useNavigate } from '../../app/router'
import { Button } from '../../shared/ui'
import { StatePanel } from '../../shared/patterns'
import { HCProvider, HC_DEMO_WATERMARK } from './state/HCContext'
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
import type { HCDemoScope } from './state/HCContext'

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

export function HealthcareRoute() {
  const context = useWorkspace() as any
  const navigate = useNavigate()
  const organization = context?.workspace?.organization
  const store = context?.store
  const workspace = context?.workspace
  const userId = context?.userId ?? context?.user?.id ?? ''
  const [active, setActive] = useState<string>('command')

  const canRender =
    import.meta.env.DEV &&
    !!organization &&
    !!store &&
    !!workspace &&
    !!userId &&
    workspace.industry === 'clinic' &&
    workspace.access.has_access

  if (!canRender || !organization || !store || !workspace || !userId) {
    return (
      <div className="space-y-4">
        <StatePanel
          kind="permissionDenied"
          title="Healthcare demo unavailable"
          description="The synthetic healthcare demo is only available in non-production builds for an authenticated clinic workspace with active access. No clinical data is shown."
        />
        <div className="flex justify-end">
          <Button variant="primary" size="sm" onClick={() => navigate('/onboarding')}>
            Go to onboarding
          </Button>
        </div>
      </div>
    )
  }

  const scope: HCDemoScope = {
    organizationId: organization.id,
    storeId: store.id,
    userId,
    role: workspace.role,
  }

  return (
    <HCProvider scope={scope}>
      <div className="space-y-5">
        <SectionHeader
          title="ShopOS Healthcare (DEV synthetic demo)"
          subtitle={`${organization.name} · ${store.name} · ${HC_DEMO_WATERMARK}`}
        />
        <DemoBanner />

        <div className="flex gap-2 overflow-x-auto pb-2 border-b border-[#e2e8f0]">
          {WORKSPACES.map((w) => (
            <button
              key={w.id}
              type="button"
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

        <DemoBanner compact message={HC_DEMO_WATERMARK} />
      </div>
    </HCProvider>
  )
}
