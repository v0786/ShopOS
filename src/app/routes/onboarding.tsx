import { useState, useEffect, useRef } from 'react'
import { ALL_MODULES, INDUSTRIES, provisionWorkspace, resolveModules, type ProvisionInput } from '../../modules/workspace'
import { Button, SelectField, TextField, StatusBadge } from '../../shared/ui'
import { validateGstin, validatePhoneIN } from '../../shared/patterns/validation'
import type { Locale } from '../../shared/tokens'
import { useWorkspace } from '../providers/workspace-provider'
import { useNavigate } from '../router'

const steps = ['Select your industry', 'Enable modules', 'Business details', 'Review & provision']
const payments = [
  ['cash', 'Cash'], ['upi', 'UPI'], ['card', 'Card'], ['credit', 'Credit'], ['bank_transfer', 'Bank transfer'],
]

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
    setLoading(true)
    try {
      const id = await provisionWorkspace(input)
      workspace.refresh(id)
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
