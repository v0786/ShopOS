// P11 L01 — Salon & Spa route.
//
// Entry point for salon/spa scheduling: services, staff, and appointment
// bookings. Wired to the shared E04 catalogue + E12 scheduling engines via
// the salon service layer. Uses typed fixtures for now; real API integration
// happens at U05 (onboarding/dashboard integrated gate).
//
import { useWorkspace } from '../../app/providers/workspace-provider'
import { useNavigate } from '../../app/router'
import { Button } from '../../shared/ui'
import { StatePanel } from '../../shared/patterns'
import { t } from '../../shared/i18n/translations'
import { type Locale } from '../../shared/tokens'
import { SalonApp } from './components'

export function SalonRoute({ locale }: { locale: Locale }) {
  // The workspace provider exposes { workspaces, workspace, store, select, refresh };
  // it renders its own loading/error StatePanel, so context is null only pre-load.
  const context = useWorkspace()
  const organization = context?.workspace?.organization
  const store = context?.store
  const navigate = useNavigate()

  if (!context) {
    return <StatePanel kind="loading" title={t(locale, 'state.loading')} />
  }
  if (!organization || !store) {
    return (
      <div className="space-y-4">
        <StatePanel
          kind="permissionDenied"
          title={t(locale, 'state.permissionDenied')}
          description="Select a workspace and branch before using Salon & Spa."
        />
        <div className="flex justify-end">
          <Button variant="primary" size="sm" onClick={() => navigate('/onboarding')}>
            {t(locale, 'common.submit')}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
            {t(locale, 'salon.title')}
          </h1>
          <p className="text-sm text-[var(--udbhav-foregroundSecondary,#57534e)]">
            {organization.name} · {store.name}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" onClick={() => navigate('/dashboard')}>
            {t(locale, 'common.close')}
          </Button>
        </div>
      </div>

      <SalonApp locale={locale} />
    </div>
  )
}
