import type React from 'react'
import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Smartphone, Store } from 'lucide-react'
import type { ShopBusinessProfile } from './MobileShopSection'
import { indianStates } from './mobileShopData'
import { configurationService } from '../features/workspace-config/configurationService'
import { getDefaultWorkspaceSelection, validateWorkspaceSelection } from '../features/workspace-config/validation'
import type { WorkspaceConfigurationSelection, WorkspaceRegistry } from '../features/workspace-config/types'
import './mobile-shop.css'
import './workspace-config.css'

type OnboardingProfile = ShopBusinessProfile & {
  ownerPhone: string
  businessType: string
  discoverySource: string
  city: string
  pincode: string
  firstStoreName: string
  firstStoreCode: string
  gstRegistered: boolean
  paymentMethods: string[]
}

const blankProfile = (shopName: string): OnboardingProfile => ({
  shopName: shopName || '', legalName: '', gstin: '', address: '', phone: '', email: '', state: '', stateCode: '', invoicePrefix: 'MS',
  ownerPhone: '', businessType: 'Mobile phones & accessories', city: '', pincode: '', firstStoreName: '', firstStoreCode: '',
  discoverySource: '',
  gstRegistered: false, paymentMethods: [],
})

export function ShopOnboarding({
  initialShopName,
  requireFirstStore = false,
  onComplete,
}: {
  initialShopName: string
  requireFirstStore?: boolean
  onComplete: (profile: OnboardingProfile, selection: WorkspaceConfigurationSelection) => void | Promise<void>
}) {
  const [step, setStep] = useState(1)
  const [profile, setProfile] = useState<OnboardingProfile>(() => blankProfile(initialShopName))
  const [registry, setRegistry] = useState<WorkspaceRegistry | null>(null)
  const [registryError, setRegistryError] = useState('')
  const [industryId, setIndustryId] = useState('mobile_shop')
  const [selection, setSelection] = useState<WorkspaceConfigurationSelection>({ industryId: 'mobile_shop', moduleIds: [], widgetIds: [] })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    void configurationService.getRegistry()
      .then(data => {
        if (!active) return
        const availableIndustry = data.industries.find(industry => industry.industry_id === 'mobile_shop' && industry.lifecycle === 'available')
          || data.industries.find(industry => industry.lifecycle === 'available')
        if (!availableIndustry) {
          setRegistryError('No business profiles are available for setup yet.')
          return
        }
        setRegistry(data)
        setIndustryId(availableIndustry.industry_id)
        setSelection(getDefaultWorkspaceSelection(data, availableIndustry.industry_id))
      })
      .catch(cause => {
        if (active) setRegistryError(cause instanceof Error ? cause.message : 'Workspace setup options could not be loaded.')
      })
    return () => { active = false }
  }, [])

  const selectedModules = useMemo(() => new Set(selection.moduleIds), [selection.moduleIds])
  const validationErrors = useMemo(
    () => registry ? validateWorkspaceSelection(registry, selection) : [],
    [registry, selection],
  )
  const update = (field: keyof OnboardingProfile, value: string) => setProfile(current => ({ ...current, [field]: value }))

  const toggleModule = (moduleId: string, checked: boolean) => {
    if (!registry) return
    const moduleIds = checked
      ? [...selection.moduleIds, moduleId]
      : selection.moduleIds.filter(id => id !== moduleId)
    const enabled = new Set(moduleIds)
    const widgetIds = selection.widgetIds.filter(widgetId => {
      const widget = registry.dashboardWidgets.find(item => item.widget_id === widgetId)
      return widget && enabled.has(widget.module_id)
    })
    setSelection({ ...selection, moduleIds, widgetIds })
    setError('')
  }

  const continueToModules = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setStep(2)
  }

  const continueToBilling = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (validationErrors.length) {
      setError(validationErrors[0])
      return
    }
    setError('')
    setStep(3)
  }

  const finishSetup = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!registry || validationErrors.length) {
      setError(validationErrors[0] || 'Workspace configuration is not ready.')
      return
    }
    if (profile.gstin && !/^[0-9]{2}[A-Z0-9]{13}$/.test(profile.gstin.toUpperCase())) {
      setError('Enter a valid 15-character GSTIN or leave the field blank.')
      return
    }
    if (profile.gstRegistered && !profile.gstin) {
      setError('Enter your GSTIN or mark the business as not registered.')
      return
    }
    if (!profile.paymentMethods.length) {
      setError('Choose at least one payment method for this workspace.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await onComplete(profile, selection)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not finish business setup. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const currentIndustry = registry?.industries.find(industry => industry.industry_id === industryId)
  const industryModules = registry?.industryModules
    .filter(item => item.industry_id === industryId)
    .sort((left, right) => left.sort_order - right.sort_order) || []
  const moduleById = new Map(registry?.modules.map(module => [module.module_id, module]) || [])

  return <main className="shop-onboarding-screen">
    <a className="shop-onboarding-brand" href="#dashboard"><span><Smartphone size={21} /></span>ShopOS</a>
    <div className="shop-onboarding-card">
      <section className="shop-onboarding-intro">
        <span className="shop-onboarding-mark"><Store size={21} /></span>
        <small>BUSINESS WORKSPACE SETUP</small>
        <h1>Make your business workspace ready.</h1>
        <p>Set your business details, choose available workspace areas, and prepare your invoice profile.</p>
        <div><Smartphone size={17} /> Your business data stays in its own workspace</div>
      </section>
      <form className="shop-onboarding-form" onSubmit={step === 1 ? continueToModules : step === 2 ? continueToBilling : finishSetup}>
        <div className="shop-onboarding-stepper">
          <span className={step >= 1 ? 'complete' : ''}><i>{step > 1 ? <Check size={14} /> : '1'}</i>Business basics</span><b />
          <span className={step >= 2 ? 'complete' : ''}><i>{step > 2 ? <Check size={14} /> : '2'}</i>Workspace areas</span><b />
          <span className={step >= 3 ? 'complete' : ''}><i>3</i>Invoice details</span>
        </div>

        {registryError && <p className="shop-onboarding-error" role="alert">{registryError}</p>}
        {!registry && !registryError && <p role="status">Loading available workspace options…</p>}

        {registry && step === 1 && <>
          <small className="shop-onboarding-eyebrow">STEP 1 OF 3</small><h2>Tell us about your business</h2>
          <p>This name is used for your workspace and branch records.</p>
          <label>Business name<input required autoFocus value={profile.shopName} onChange={event => update('shopName', event.target.value)} placeholder="e.g. City Mobile Hub" /></label>
          <label>Owner or manager mobile<input required type="tel" minLength={10} maxLength={18} pattern="[0-9+() -]{10,18}" value={profile.ownerPhone} onChange={event => update('ownerPhone', event.target.value)} placeholder="+91 98765 43210" /></label>
          {requireFirstStore && <>
            <label>Where did you hear about ShopOS?<select required value={profile.discoverySource} onChange={event => update('discoverySource', event.target.value)}>
              <option value="">Choose one</option>
              <option value="search">Google or another search engine</option>
              <option value="social">Social media</option>
              <option value="friend">Friend or business contact</option>
              <option value="video">Video or online content</option>
              <option value="other">Somewhere else</option>
            </select></label>
            <div className="shop-onboarding-fields">
              <label>First store name<input required value={profile.firstStoreName} onChange={event => update('firstStoreName', event.target.value)} placeholder="e.g. Main Market" /></label>
              <label>Store code<input required maxLength={20} value={profile.firstStoreCode} onChange={event => update('firstStoreCode', event.target.value.toUpperCase())} placeholder="e.g. MAIN" /></label>
            </div>
          </>}
          <button className="primary shop-onboarding-next">Continue to workspace areas <ArrowRight size={17} /></button>
        </>}

        {registry && step === 2 && <>
          <small className="shop-onboarding-eyebrow">STEP 2 OF 3</small><h2>Choose your workspace profile</h2>
          <p>Only profiles marked available can be selected. Other industries are still being prepared.</p>
          <label>Type of store or business<select value={industryId} onChange={event => {
            const nextIndustry = event.target.value
            setIndustryId(nextIndustry)
            setSelection(getDefaultWorkspaceSelection(registry, nextIndustry))
            setError('')
          }}>{registry.industries.map(industry => <option key={industry.industry_id} value={industry.industry_id} disabled={industry.lifecycle !== 'available'}>
            {industry.name}{industry.lifecycle === 'planned' ? ' · planned' : ''}
          </option>)}</select></label>
          {currentIndustry && <p className="shop-onboarding-industry-description">{currentIndustry.description}</p>}
          <div className="workspace-config-options">
            {industryModules.map(industryModule => {
              const module = moduleById.get(industryModule.module_id)
              if (!module) return null
              const checked = selectedModules.has(module.module_id)
              const selectedDependents = registry.moduleDependencies.some(dependency => dependency.dependency_module_id === module.module_id && selectedModules.has(dependency.module_id))
              const disabled = industryModule.is_required || module.lifecycle === 'planned' || (selectedDependents && checked)
              const badge = industryModule.is_required ? 'Required' : module.lifecycle === 'planned' ? 'Planned' : module.lifecycle === 'demo' ? 'Demo data' : 'Available'
              return <label className={`workspace-config-option${disabled ? ' disabled' : ''}`} key={module.module_id}>
                <input type="checkbox" checked={checked} disabled={disabled} onChange={event => toggleModule(module.module_id, event.target.checked)} />
                <span><strong>{module.name}</strong><small>{module.description}</small></span>
                <span className={`workspace-config-badge ${module.lifecycle}`}>{badge}</span>
              </label>
            })}
          </div>
          <p className="workspace-config-note">Demo areas use browser-local demonstration data. Selecting one does not make it a production business record.</p>
          {error && <p className="shop-onboarding-error" role="alert">{error}</p>}
          {validationErrors.length > 0 && <p className="workspace-config-validation" role="status">{validationErrors[0]}</p>}
          <div className="shop-onboarding-actions">
            <button type="button" className="outline" onClick={() => { setError(''); setStep(1) }}><ArrowLeft size={16} /> Back</button>
            <button className="primary" disabled={validationErrors.length > 0}>Continue to invoice details <ArrowRight size={17} /></button>
          </div>
        </>}

        {registry && step === 3 && <>
          <small className="shop-onboarding-eyebrow">STEP 3 OF 3</small><h2>Set up invoice details</h2>
          <p>These details are saved to your workspace. GST registration does not set tax rates or calculate tax.</p>
          <label>Legal business name <span>(optional)</span><input value={profile.legalName} onChange={event => update('legalName', event.target.value)} placeholder="Name on registration documents" /></label>
          <label>Shop address<input required autoFocus value={profile.address} onChange={event => update('address', event.target.value)} placeholder="Street, building or market" /></label>
          <div className="shop-onboarding-fields"><label>City<input required value={profile.city} onChange={event => update('city', event.target.value)} placeholder="City" /></label><label>PIN code<input required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={profile.pincode} onChange={event => update('pincode', event.target.value)} placeholder="6 digits" /></label></div>
          <label>State or union territory<select required value={profile.stateCode} onChange={event => { const match = indianStates.find(([, code]) => code === event.target.value); setProfile(current => ({ ...current, state: match?.[0] || '', stateCode: event.target.value })) }}><option value="">Choose state or union territory</option>{indianStates.map(([name, code]) => <option key={code} value={code}>{name}</option>)}</select></label>
          <div className="shop-onboarding-fields"><label>Contact email <span>(optional)</span><input type="email" value={profile.email} onChange={event => update('email', event.target.value)} placeholder="business@example.in" /></label><label>Invoice prefix<input required maxLength={12} value={profile.invoicePrefix} onChange={event => update('invoicePrefix', event.target.value.toUpperCase())} /></label></div>
          <fieldset className="shop-onboarding-payment-methods">
            <legend>GST registration status</legend>
            <label><input type="radio" name="gst-registration" checked={profile.gstRegistered} onChange={() => setProfile(current => ({ ...current, gstRegistered: true }))} /> Registered</label>
            <label><input type="radio" name="gst-registration" checked={!profile.gstRegistered} onChange={() => setProfile(current => ({ ...current, gstRegistered: false, gstin: '' }))} /> Not registered</label>
          </fieldset>
          {profile.gstRegistered && <label>GSTIN<input required maxLength={15} pattern="[0-9]{2}[A-Z0-9]{13}" value={profile.gstin} onChange={event => update('gstin', event.target.value.toUpperCase())} placeholder="15-character GST identification number" /></label>}
          <fieldset className="shop-onboarding-payment-methods">
            <legend>Payment methods you plan to accept</legend>
            <p>These are workspace preferences. Selecting UPI or card does not connect a payment provider.</p>
            {[
              ['cash', 'Cash'], ['upi', 'UPI'], ['card', 'Card'],
              ['bank_transfer', 'Bank transfer'], ['customer_credit', 'Customer credit'],
            ].map(([value, label]) => <label key={value}>
              <input type="checkbox" checked={profile.paymentMethods.includes(value)} onChange={event => setProfile(current => ({
                ...current,
                paymentMethods: event.target.checked
                  ? [...current.paymentMethods, value]
                  : current.paymentMethods.filter(method => method !== value),
              }))} /> {label}
            </label>)}
          </fieldset>
          <small className="shop-onboarding-currency-note">Workspace currency: INR (₹)</small>
          {error && <p className="shop-onboarding-error" role="alert">{error}</p>}
          <div className="shop-onboarding-actions">
            <button type="button" className="outline" onClick={() => { setError(''); setStep(2) }}><ArrowLeft size={16} /> Back</button>
            <button className="primary" disabled={saving}>{saving ? 'Saving workspace…' : 'Finish business setup'} <Check size={17} /></button>
          </div>
        </>}
        <small className="shop-onboarding-local-note">Business and branch details are saved to your workspace.</small>
      </form>
    </div>
  </main>
}
