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

// Annual plans (pre-GST, ₹). Matches S07 subscription plan versions.
const PLANS = [
  { id: 'essential', label: 'Essential', price: 1499, description: 'Complete safe day-one business operation.' },
  { id: 'advance', label: 'Advance', price: 2599, description: 'Automation, analytics, advanced organisation and growth tooling.' },
  { id: 'enterprise_annual', label: 'Enterprise', price: 4999, description: 'Multi-branch central management, consolidated reporting, advanced approvals and forecasting.' },
]
const GST_RATE = 18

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
  const [consentGiven, setConsentGiven] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()
  const workspace = useWorkspace()
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus() }, [step])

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
      const id = await provisionWorkspace(input)
      workspace.refresh(id)
      // Create a pending subscription checkout order for the selected annual plan.
      // Amounts are derived server-side by the trusted RPC; no client money input.
      await supabase.rpc('create_subscription_checkout_order', {
        p_organization_id: id,
        p_plan_id: selectedPlan,
        p_plan_version: 1,
        p_idempotency_key: crypto.randomUUID(),
      })
      navigate('/dashboard')
    } catch {
      setError('Unable to provision this workspace. Check your details and choose a unique business slug.')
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
              {PLANS.map((plan) => {
                const gst = Math.round((plan.price * GST_RATE) / 100)
                const total = plan.price + gst
                const selected = selectedPlan === plan.id
                return (
                  <div key={plan.id} className={`rounded-xl border p-3 ${selected ? 'border-[var(--udbhav-primary,#15803d)] ring-2 ring-[var(--udbhav-primary,#15803d)]/20 bg-[var(--udbhav-primary,#15803d)]/5' : 'border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surface,#ffffff)]'}`}>
                    <h4 className="text-sm font-semibold">{plan.label}</h4>
                    <p className="text-xs text-[var(--udbhav-foregroundSecondary,#57534e)]">{plan.description}</p>
                    <div className="mt-2 space-y-1">
                      <div className="flex justify-between text-sm">
                        <span>{t(locale, 'plan.priceYear', { price: plan.price.toLocaleString() })}</span>
                        <span>₹{total.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between text-xs text-[var(--udbhav-foregroundSecondary,#57534e)]">
                        <span>{t(locale, 'plan.gst')}</span>
                        <span>₹{gst}</span>
                      </div>
                      <div className="flex justify-between text-sm font-semibold">
                        <span>{t(locale, 'plan.total')}</span>
                        <span>₹{total.toLocaleString()}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedPlan(plan.id)}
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
            <div className="flex items-start gap-2">
              <input
                type="checkbox"
                id="terms-consent"
                checked={consentGiven}
                onChange={(e) => setConsentGiven(e.target.checked)}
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
