// U03 — Industry configuration and onboarding.
//
// Multi-step wizard: select industry, enable modules, enter business
// details + GST settings, then provision the organization + store
// atomically via create_organization_with_store (E02) and initialize
// the approved trial via the E15 entitlement contract.
import { useState, useCallback } from 'react'
import { useNavigate } from '../router'
import { Button } from '../../shared/ui'
import { TextField } from '../../shared/ui/Field'
import { StatusBadge } from '../../shared/ui/Feedback'
import { StatePanel } from '../../shared/patterns'
import { t } from '../../shared/i18n/translations'
import { type Locale } from '../../shared/tokens'
import { supabase } from '../../lib/supabase'

export interface OnboardingRouteProps {
  locale: Locale
}

type Step = 'industry' | 'modules' | 'details' | 'review' | 'provisioning' | 'done'

const INDUSTRIES = [
  { id: 'grocery', label: 'Grocery & Kirana', modules: ['catalogue', 'stock', 'sales', 'purchases', 'crm'] },
  { id: 'mobile', label: 'Mobile & Electronics', modules: ['catalogue', 'stock', 'sales', 'crm'] },
  { id: 'restaurant', label: 'Restaurant & Cafe', modules: ['catalogue', 'stock', 'sales', 'appointments'] },
  { id: 'clinic', label: 'Clinic', modules: ['appointments', 'crm', 'sales'] },
  { id: 'salon', label: 'Salon & Spa', modules: ['appointments', 'sales', 'crm'] },
]

const ALL_MODULES = [
  { id: 'catalogue', label: 'Catalogue & inventory' },
  { id: 'stock', label: 'Stock & batches' },
  { id: 'sales', label: 'POS & billing' },
  { id: 'purchases', label: 'Supplier purchasing' },
  { id: 'crm', label: 'Customer CRM' },
  { id: 'appointments', label: 'Appointments & scheduling' },
]

export function OnboardingRoute({ locale }: OnboardingRouteProps) {
  const [step, setStep] = useState<Step>('industry')
  const [industry, setIndustry] = useState<string>('')
  const [selectedModules, setSelectedModules] = useState<string[]>([])
  const [businessName, setBusinessName] = useState('')
  const [businessSlug, setBusinessSlug] = useState('')
  const [gstin, setGstin] = useState('')
  const [taxEnabled, setTaxEnabled] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const navigate = useNavigate()

  const defaultModules = INDUSTRIES.find((i) => i.id === industry)?.modules ?? []

  const next = useCallback(() => {
    if (step === 'industry') {
      setSelectedModules(defaultModules)
      setStep('modules')
    } else if (step === 'modules') {
      setStep('details')
    } else if (step === 'details') {
      setStep('review')
    } else if (step === 'review') {
      setStep('provisioning')
    }
  }, [step, defaultModules])

  const back = useCallback(() => {
    if (step === 'modules') setStep('industry')
    else if (step === 'details') setStep('modules')
    else if (step === 'review') setStep('details')
    else if (step === 'provisioning') setStep('review')
  }, [step])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      // Atomic provisioning: organization + owner membership + store + assignment
      const { error: rpcError } = await supabase.rpc('create_organization_with_store', {
        organization_name: businessName.trim(),
        organization_slug: businessSlug.trim().toLowerCase(),
        store_name: `${businessName.trim()} Main Branch`,
        store_code: `${businessSlug.trim().toLowerCase()}-01`,
        owner_email: '', // filled from session by server
        modules: selectedModules,
        industry,
        gstin: gstin.trim() || null,
        tax_enabled: taxEnabled,
      })
      if (rpcError) throw rpcError
      
      // Persist onboarding completion data for dashboard integration (survives page reload via replace: true)
      if (typeof localStorage !== 'undefined') {
        try {
          localStorage.setItem('shopos.onboarding-complete', JSON.stringify({
            industry,
            enabledModules: selectedModules,
            timestamp: Date.now(),
          }))
        } catch {
          // ignore storage errors
        }
      }
      
      setStep('done')
    } catch (err: any) {
      setError(err?.message ?? t(locale, 'state.error'))
      setStep('review')
    } finally {
      setLoading(false)
    }
  }

  if (step === 'done') {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[var(--udbhav-backgroundSecondary,#fafafa)] p-4">
        <div className="rounded-lg border border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surface,#ffffff)] p-6 shadow-md text-center">
          <StatusBadge tone="success" label="Workspace provisioned" />
          <h2 className="mt-4 text-base font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
            {businessName} is ready
          </h2>
          <p className="text-sm text-[var(--udbhav-foregroundSecondary,#57534e)] mt-1">
            Trial activated via E15 entitlement contract. Modules: {selectedModules.join(', ')}.
          </p>
          <Button variant="primary" onClick={() => navigate('/dashboard', { replace: true })}>
            Go to dashboard
          </Button>
        </div>
      </div>
    )
  }

  const isLoading = step === 'provisioning' || loading

  return (
    <div className="max-w-xl mx-auto p-4 sm:p-6">
      {isLoading ? (
        <StatePanel kind="loading" title={t(locale, 'state.loading')} />
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          {step === 'industry' && (
            <>
              <h2 className="text-xl font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
                Select your industry
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {INDUSTRIES.map((ind) => (
                  <Button
                    key={ind.id}
                    variant={industry === ind.id ? 'primary' : 'ghost'}
                    size="sm"
                    fullWidth
                    onClick={() => setIndustry(ind.id)}
                  >
                    {ind.label}
                  </Button>
                ))}
              </div>
              {error && <p className="text-xs text-[var(--udbhav-error,#dc2626)]">{error}</p>}
            </>
          )}
          {step === 'modules' && (
            <>
              <h2 className="text-xl font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
                Enable modules
              </h2>
              <p className="text-sm text-[var(--udbhav-foregroundSecondary,#57534e)]">
                Select the modules your business needs. These map to shared engines (E04–E18).
              </p>
              <div className="space-y-2">
                {ALL_MODULES.map((m) => (
                  <label key={m.id} className="flex items-center gap-3 p-3 rounded-md border border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surface,#ffffff)] cursor-pointer hover:bg-[var(--udbhav-surfaceHover,#f5f5f4)]">
                    <input
                      type="checkbox"
                      checked={selectedModules.includes(m.id)}
                      onChange={(e) => {
                        const next = e.currentTarget.checked
                          ? [...selectedModules, m.id]
                          : selectedModules.filter((id) => id !== m.id)
                        setSelectedModules(next)
                      }}
                    />
                    <span>{m.label}</span>
                    {defaultModules.includes(m.id) && (
                      <StatusBadge tone="info" label="Default" className="text-[10px]" />
                    )}
                  </label>
                ))}
              </div>
              {error && <p className="text-xs text-[var(--udbhav-error,#dc2626)]">{error}</p>}
            </>
          )}
          {step === 'details' && (
            <>
              <h2 className="text-xl font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
                Business details
              </h2>
              <TextField
                label="Business name"
                required
                value={businessName}
                onChange={(e) => setBusinessName(e.currentTarget.value)}
              />
              <TextField
                label="Business slug (URL-friendly)"
                hint="e.g. apex-general-store"
                required
                value={businessSlug}
                onChange={(e) => setBusinessSlug(e.currentTarget.value)}
              />
              <TextField
                label="GSTIN (optional)"
                hint="15-character GST registration number"
                value={gstin}
                onChange={(e) => setGstin(e.currentTarget.value)}
              />
              <div className="flex items-center gap-2">
                <input
                  id="tax-enabled"
                  type="checkbox"
                  checked={taxEnabled}
                  onChange={(e) => setTaxEnabled(e.currentTarget.checked)}
                />
                <label htmlFor="tax-enabled" className="text-sm">
                  Enable GST / tax calculations
                </label>
              </div>
              {error && <p className="text-xs text-[var(--udbhav-error,#dc2626)]">{error}</p>}
            </>
          )}
          {step === 'review' && (
            <>
              <h2 className="text-xl font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
                Review & provision
              </h2>
              <DataTableReview
                rows={[
                  { label: 'Industry', value: INDUSTRIES.find((i) => i.id === industry)?.label ?? industry },
                  { label: 'Modules', value: selectedModules.join(', ') },
                  { label: 'Business name', value: businessName },
                  { label: 'Slug', value: businessSlug },
                  { label: 'GST', value: taxEnabled ? 'Enabled' : 'Disabled' },
                  { label: 'GSTIN', value: gstin || '—' },
                ]}
              />
              {error && <p className="text-xs text-[var(--udbhav-error,#dc2626)]">{error}</p>}
            </>
          )}
          <div className="flex justify-between pt-4">
            {step !== 'industry' && (
              <Button variant="ghost" size="sm" onClick={back} disabled={isLoading}>
                Back
              </Button>
            )}
            {step === 'review' ? (
              <Button variant="primary" onClick={next} disabled={isLoading || !businessName || !businessSlug}>
                Provision workspace
              </Button>
            ) : (
              <Button variant="primary" onClick={next} disabled={isLoading}>
                Continue
              </Button>
            )}
          </div>
        </form>
      )}
    </div>
  )
}

function DataTableReview({ rows }: { rows: { label: string; value: string }[] }) {
  return (
    <div className="space-y-2">
      {rows.map((r) => (
        <div key={r.label} className="flex justify-between text-sm border-b pb-2">
          <span className="text-[var(--udbhav-foregroundSecondary,#57534e)]">{r.label}</span>
          <span className="font-medium" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
            {r.value}
          </span>
        </div>
      ))}
    </div>
  )
}
