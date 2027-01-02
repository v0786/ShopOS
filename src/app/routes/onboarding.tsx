import { useState, useEffect, useRef } from 'react'
import { ALL_MODULES, INDUSTRIES, provisionWorkspace, resolveModules, type ProvisionInput } from '../../modules/workspace'
import { Button, SelectField, TextField, StatusBadge } from '../../shared/ui'
import { t } from '../../shared/i18n/translations'
import { validateGstin, validatePhoneIN } from '../../shared/patterns/validation'
import type { Locale } from '../../shared/tokens'
import { useWorkspace } from '../providers/workspace-provider'
import { useNavigate } from '../router'
import { supabase } from '../../lib/supabase'

const steps = ['Select your industry', 'Enable modules', 'Business details', 'Review & provision']
const payments = [
  ['cash', 'Cash'], ['upi', 'UPI'], ['card', 'Card'], ['credit', 'Credit'], ['bank_transfer', 'Bank transfer'],
]

interface PublishedPlan {
  plan_id: string
  name: string
  description: string
  version: number
  annual_base_amount: number
  gst_rate: number
  billing_interval: string
}

// Hardcoded fallback plans (pre-GST, ₹) used until published plans load from Supabase.
// Matches S07 subscription plan versions: Essential ₹1,499 / Advance ₹2,599 / Enterprise ₹4,999.
const FALLBACK_PLANS: PublishedPlan[] = [
  { plan_id: 'essential', name: 'Essential', description: 'Complete safe day-one business operation.', version: 1, annual_base_amount: 1499, gst_rate: 18, billing_interval: 'annual' },
  { plan_id: 'advance', name: 'Advance', description: 'Automation, analytics, advanced organisation and growth tooling.', version: 1, annual_base_amount: 2599, gst_rate: 18, billing_interval: 'annual' },
  { plan_id: 'enterprise_annual', name: 'Enterprise', description: 'Multi-branch central management, consolidated reporting, advanced approvals and forecasting.', version: 1, annual_base_amount: 4999, gst_rate: 18, billing_interval: 'annual' },
]

function rupeesToPaise(rupees: number) {
  return Math.round(rupees * 100)
}

function gstPaise(basePaise: number, gstRate: number) {
  return Math.round((basePaise * gstRate) / 100)
}

function formatInr(paise: number) {
  return (paise / 100).toLocaleString('en-IN')
}

function toggle(values: string[], id: string) {
  return values.includes(id) ? values.filter(value => value !== id) : [...values, id]
}

export function OnboardingRoute({ locale }: { locale: Locale }) {
  const [step, setStep] = useState(0)
  const [industry, setIndustry] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [businessName, setBusinessName] = useState('')
  const [businessSlug, setBusinessSlug] = useState('')
  const [storeName, setStoreName] = useState('')
  const [ownerName, setOwnerName] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [invoicePrefix, setInvoicePrefix] = useState('INV')
  const [paymentMethods, setPaymentMethods] = useState(['cash'])
  const [gstin, setGstin] = useState('')
  const [taxEnabled, setTaxEnabled] = useState(false)
  const [priceTaxMode, setPriceTaxMode] = useState<'inclusive' | 'exclusive'>('inclusive')
  const [selectedPlan, setSelectedPlan] = useState<string>('essential')
  const [selectedPlanVersion, setSelectedPlanVersion] = useState<number>(1)
  const [plans, setPlans] = useState<PublishedPlan[]>(FALLBACK_PLANS)
  const [consentGiven, setConsentGiven] = useState(false)
  const [disclosure, setDisclosure] = useState<{ disclosure_id: string; disclosure_hash: string; terms_url?: string; privacy_url?: string; refund_url?: string; renewal_url?: string } | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [provisionedOrgId, setProvisionedOrgId] = useState<string | null>(null)
  const [checkoutIdempotencyKey, setCheckoutIdempotencyKey] = useState<string | null>(null)
  const navigate = useNavigate()
  const workspace = useWorkspace()
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus() }, [step])

  // Load published plans from Supabase for plan/terms review.
  useEffect(() => {
    let cancelled = false
    async function loadPlans() {
      try {
        const { data, error } = await supabase.rpc('get_published_subscription_plans')
        if (error) throw error
        const rows = (data as any) ?? []
        if (!cancelled && Array.isArray(rows) && rows.length > 0) {
          setPlans(rows as PublishedPlan[])
        }
      } catch {
        // Keep fallback plans on error.
      }
    }
    loadPlans()
    return () => { cancelled = true }
  }, [])

  // Load the current disclosure for the selected plan/version whenever it changes.
  // Resets consent when the disclosure changes so the merchant re-accepts.
  useEffect(() => {
    let cancelled = false
    async function loadDisclosure() {
      try {
        const { data, error } = await supabase.rpc('get_current_merchant_disclosure', {
          p_plan_id: selectedPlan,
          p_plan_version: selectedPlanVersion,
        })
        if (error) throw error
        const rows = (data as any) ?? []
        if (!cancelled) {
          setDisclosure(Array.isArray(rows) && rows.length > 0 ? rows[0] : null)
          setConsentGiven(false)
          setProvisionedOrgId(null)
          setCheckoutIdempotencyKey(null)
        }
      } catch {
        if (!cancelled) {
          setDisclosure(null)
          setConsentGiven(false)
          setProvisionedOrgId(null)
          setCheckoutIdempotencyKey(null)
        }
      }
    }
    loadDisclosure()
    return () => { cancelled = true }
  }, [selectedPlan, selectedPlanVersion])

  const preset = INDUSTRIES.find(i => i.id === industry)
  const modules = resolveModules(selected, industry)
  const gstError = taxEnabled ? validateGstin(gstin, locale) : undefined
  const phoneError = phone ? validatePhoneIN(phone, locale) : undefined
  const input: ProvisionInput = {
    industry, modules, businessName: businessName.trim(), businessSlug: businessSlug.trim().toLowerCase(),
    storeName: storeName.trim(), ownerName: ownerName.trim(), phone: phone.trim(), address: address.trim(),
    invoicePrefix: invoicePrefix.trim().toUpperCase(), currency: 'INR', paymentMethods,
    taxEnabled, gstin: taxEnabled ? gstin.trim().toUpperCase() : '', priceTaxMode,
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (loading) return
    setError('')
    if (step === 2 && (!input.businessName || !input.storeName || phoneError || gstError || !paymentMethods.length)) {
      setError('Check business and branch names, contact and GST details and select a payment method.')
      return
    }
    if (step < 3) {
      setStep(step + 1)
      return
    }
    if (!workspace) return
    if (step === 3 && !consentGiven) {
      setError(t(locale, 'consent.required'))
      return
    }
    setLoading(true)
    try {
      // Reuse a previously provisioned org if we're retrying after a failed checkout.
      let id = provisionedOrgId
      if (!id) {
        const provisioned = await provisionWorkspace(input)
        workspace.refresh(provisioned)
        setProvisionedOrgId(provisioned)
        id = provisioned
      }
      // Record merchant consent for the current disclosure before checkout.
      if (disclosure) {
        const { data: consentData, error: consentError } = await supabase.rpc('record_merchant_consent', {
          p_organization_id: id,
          p_disclosure_id: disclosure.disclosure_id,
          p_acceptance_hash: disclosure.disclosure_hash,
        }) as { data: string; error: any }
        if (consentError) throw consentError
        if (!consentData) throw new Error('Merchant consent was not recorded')
      }
      // Stable idempotency key scoped per org + plan + version, preserved across retries.
      let idempotencyKey = checkoutIdempotencyKey
      if (!idempotencyKey) {
        idempotencyKey = crypto.randomUUID()
        setCheckoutIdempotencyKey(idempotencyKey)
      }
      // Create a pending subscription checkout order for the selected annual plan.
      // Amounts are derived server-side by the trusted RPC; no client money input.
      const { data: checkoutData, error: checkoutError } = await supabase.rpc(
        'create_subscription_checkout_order',
        {
          p_organization_id: id,
          p_plan_id: selectedPlan,
          p_plan_version: selectedPlanVersion,
          p_idempotency_key: idempotencyKey,
        },
      ) as { data: { order_id?: string; status?: string }; error: any }
      if (checkoutError) throw checkoutError
      if (!checkoutData?.order_id) throw new Error('Checkout order was not created')
      navigate('/dashboard')
    } catch {
      setError('Unable to provision this workspace or create a checkout order. Check your details and choose a unique business slug.')
      setLoading(false)
    }
  }

  return (
    <form className="max-w-xl mx-auto space-y-5" onSubmit={submit} aria-busy={loading}>
      <div>
        <p className="text-sm">Step {step + 1} of {steps.length}</p>
        <h1 ref={heading} tabIndex={-1} className="text-xl font-semibold">{steps[step]}</h1>
      </div>
      {step === 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {INDUSTRIES.map(item => (
            <Button key={item.id} variant={industry === item.id ? 'primary' : 'secondary'}
              aria-pressed={industry === item.id} onClick={() => {
                if (industry !== item.id) setSelected(item.modules)
                setIndustry(item.id)
              }}>{item.label}</Button>
          ))}
        </div>
      )}
      {step === 1 && (
        <div className="space-y-2">
          <p className="text-sm">Purchasing requires stock. Stock requires catalogue. Appointment scheduling requires CRM.
            {['mobile', 'grocery', 'restaurant'].includes(industry) && ' Billing requires stock for this industry.'}</p>
          {ALL_MODULES.map(item => {
            const required = resolveModules(selected.filter(id => id !== item.id), industry).includes(item.id)
            return (
              <label key={item.id} className="flex flex-wrap items-center gap-2 p-3 rounded-md border border-[var(--udbhav-border)]">
                <input type="checkbox" checked={modules.includes(item.id)} disabled={required}
                  onChange={() => setSelected(toggle(selected, item.id))} />
                {item.label}
                {required ? <StatusBadge tone="info" label="Required" />
                  : preset?.modules.includes(item.id) && <StatusBadge tone="info" label="Default" />}
              </label>
            )
          })}
        </div>
      )}
      {step === 2 && (
        <>
          <TextField label="Business name" required value={businessName} onChange={e => setBusinessName(e.target.value)} />
          <TextField label="Business slug (URL-friendly)" hint="e.g. apex-general-store" required
            pattern="[a-z0-9]+(-[a-z0-9]+)*" value={businessSlug} onChange={e => setBusinessSlug(e.target.value.toLowerCase())} />
          <TextField label="Branch name" required value={storeName} onChange={e => setStoreName(e.target.value)} />
          <TextField label="Owner name" value={ownerName} onChange={e => setOwnerName(e.target.value)} />
          <TextField label="Business phone" type="tel" value={phone} error={phoneError} onChange={e => setPhone(e.target.value)} />
          <TextField label="Address" value={address} onChange={e => setAddress(e.target.value)} />
          <label className="flex gap-2 items-center min-h-11">
            <input type="checkbox" checked={taxEnabled} onChange={e => setTaxEnabled(e.target.checked)} />
            Enable GST / tax calculations
          </label>
          {taxEnabled && (
            <>
              <TextField label="GSTIN" hint="15-character GST registration number" required value={gstin}
                error={gstError} onChange={e => setGstin(e.target.value.toUpperCase())} />
              <SelectField label="Price tax mode" value={priceTaxMode}
                options={[{ value: 'inclusive', label: 'Tax inclusive' }, { value: 'exclusive', label: 'Tax exclusive' }]}
                onChange={e => setPriceTaxMode(e.target.value === 'inclusive' ? 'inclusive' : 'exclusive')} />
            </>
          )}
          <TextField label="Invoice prefix" required pattern="[A-Z0-9\\-]+" value={invoicePrefix}
            onChange={e => setInvoicePrefix(e.target.value.toUpperCase())} />
          <fieldset>
            <legend>Payment methods (INR)</legend>
            <div className="flex flex-wrap gap-3">
              {payments.map(([value, label]) => (
                <label key={value} className="flex gap-2 items-center min-h-11">
                  <input type="checkbox" checked={paymentMethods.includes(value)}
                    onChange={() => setPaymentMethods(toggle(paymentMethods, value))} />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
        </>
      )}
      {step === 3 && (
        <>
          <dl className="space-y-3">
            {[
              ['Industry', preset?.label],
              ['Modules', ALL_MODULES.filter(item => modules.includes(item.id)).map(item => item.label).join(', ')],
              ['Business name', input.businessName], ['Slug', input.businessSlug], ['Branch name', input.storeName],
              ['Owner', input.ownerName], ['Phone', input.phone], ['Address', input.address],
              ['GST', taxEnabled ? input.gstin + ' · ' + priceTaxMode : 'Disabled'],
              ['Invoice prefix', input.invoicePrefix], ['Payment methods (INR)', paymentMethods.join(', ')],
            ].map(([label, value]) => (
              <div key={label} className="grid grid-cols-2 gap-2 text-sm">
                <dt>{label}</dt><dd className="font-medium">{value || '—'}</dd>
              </div>
            ))}
          </dl>

          {/* Plan & terms review */}
          <section className="space-y-4">
            <h3 className="text-sm font-medium">{t(locale, 'plan.title')}</h3>
            <p className="text-xs text-[var(--udbhav-foregroundSecondary,#57534e)]">{t(locale, 'plan.subtitle')}</p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {plans.map((plan) => {
                const basePaise = rupeesToPaise(plan.annual_base_amount)
                const gst = gstPaise(basePaise, plan.gst_rate)
                const total = basePaise + gst
                const selected = selectedPlan === plan.plan_id
                return (
                  <div key={plan.plan_id} className={`rounded-xl border p-3 ${selected ? 'border-[var(--udbhav-primary,#15803d)] ring-2 ring-[var(--udbhav-primary,#15803d)]/20 bg-[var(--udbhav-primary,#15803d)]/5' : 'border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surface,#ffffff)]'}`}>
                    <h4 className="text-sm font-semibold">{plan.name}</h4>
                    <p className="text-xs text-[var(--udbhav-foregroundSecondary,#57534e)]">{plan.description}</p>
                    <div className="mt-2 space-y-1">
                      <div className="flex justify-between text-sm">
                        <span>{t(locale, 'plan.priceYear', { price: formatInr(basePaise) })}</span>
                        <span>₹{formatInr(total)}</span>
                      </div>
                      <div className="flex justify-between text-xs text-[var(--udbhav-foregroundSecondary,#57534e)]">
                        <span>{t(locale, 'plan.gst')}</span>
                        <span>₹{formatInr(gst)}</span>
                      </div>
                      <div className="flex justify-between text-sm font-semibold">
                        <span>{t(locale, 'plan.total')}</span>
                        <span>₹{formatInr(total)}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => { setSelectedPlan(plan.plan_id); setSelectedPlanVersion(plan.version) }}
                      aria-pressed={selected}
                      className="w-full min-h-10 rounded border text-sm transition-opacity disabled:opacity-60"
                      disabled={selected}
                    >
                      {selected ? t(locale, 'common.selected') : 'Select'}
                    </button>
                  </div>
                )
              })}
            </div>
          </section>

          <section className="border rounded-lg p-4 space-y-3">
            <h3 className="text-sm font-medium">{t(locale, 'terms.title')}</h3>
            <p className="text-sm text-[var(--udbhav-foregroundSecondary,#57534e)]">{t(locale, 'terms.body')}</p>
            {disclosure && (
              <div className="space-y-2 text-xs text-[var(--udbhav-foregroundSecondary,#57534e)]">
                <p>{t(locale, 'terms.currentVersion')}</p>
                {disclosure.terms_url && <p>Terms: {disclosure.terms_url}</p>}
                {disclosure.privacy_url && <p>Privacy: {disclosure.privacy_url}</p>}
                {disclosure.refund_url && <p>Refund: {disclosure.refund_url}</p>}
                {disclosure.renewal_url && <p>Renewal: {disclosure.renewal_url}</p>}
                <p>Hash: {disclosure.disclosure_hash}</p>
              </div>
            )}
            {!disclosure && (
              <p className="text-xs text-[var(--udbhav-foregroundSecondary,#57534e)]">{t(locale, 'terms.loading')}</p>
            )}
            <div className="flex items-start gap-2">
              <input
                type="checkbox"
                id="terms-consent"
                checked={consentGiven}
                onChange={(e) => setConsentGiven(e.target.checked)}
                disabled={!disclosure}
              />
              <label htmlFor="terms-consent" className="text-sm cursor-pointer">
                {t(locale, 'consent.label')}
              </label>
            </div>
            <p className="text-xs text-[var(--udbhav-foregroundSecondary,#57534e)]">{t(locale, 'checkout.noBypass')}</p>
          </section>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="flex flex-wrap gap-3 justify-between">
        {step > 0 && <Button variant="ghost" onClick={() => { setError(''); setStep(step - 1) }} disabled={loading}>Back</Button>}
        <Button type="submit" loading={loading} loadingText="Provisioning workspace…"
          disabled={!industry || (step === 1 && !modules.length)}>
          {step === 3 ? 'Provision workspace' : 'Continue'}
        </Button>
      </div>
    </form>
  )
}
