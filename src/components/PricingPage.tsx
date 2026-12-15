import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Check, LoaderCircle, ShieldCheck } from 'lucide-react'
import { calculatePlanTax, subscriptionPlanService, type PlanPublication, type SubscriptionPlan } from '../features/billing/planService'
import { PlatformBillingAdmin } from './PlatformBillingAdmin'
import './pricing.css'

type PricingPageProps = { onBack: () => void }

const money = (amount: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 }).format(amount)

export function PricingPage({ onBack }: PricingPageProps) {
  const [plans, setPlans] = useState<SubscriptionPlan[]>([])
  const [isAdmin, setIsAdmin] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [savingPlan, setSavingPlan] = useState<string | null>(null)
  const [notice, setNotice] = useState('')

  const refresh = async (showLoading = false) => {
    if (showLoading) setLoading(true)
    setError('')
    try {
      const [catalog, admin] = await Promise.all([
        subscriptionPlanService.getCatalog(),
        subscriptionPlanService.isPlatformAdmin().catch(() => false),
      ])
      setPlans(catalog)
      setIsAdmin(admin)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Subscription plans could not be loaded.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void refresh() }, [])

  const orderedPlans = useMemo(
    () => plans.filter(plan => isAdmin || plan.plan_id === 'startup').sort((a, b) => a.display_order - b.display_order),
    [plans, isAdmin],
  )

  const saveAnnualPrice = async (plan: SubscriptionPlan, formData: FormData) => {
    const annualAmount = Number(formData.get('annual_base_amount'))
    const gstRate = Number(formData.get('gst_rate'))
    if (!Number.isFinite(annualAmount) || annualAmount < 0 || !Number.isFinite(gstRate) || gstRate < 0 || gstRate > 100) {
      setError('Enter a valid annual amount and GST rate from 0 to 100.')
      return
    }
    const version = plan.version
    let includedApplications: string[]
    let featureEntitlements: Record<string, string | boolean | number | object>
    let usageLimits: Record<string, number | null>
    try {
      const apps = JSON.parse(String(formData.get('included_applications'))) as unknown
      const features = JSON.parse(String(formData.get('feature_entitlements'))) as unknown
      const limits = JSON.parse(String(formData.get('usage_limits'))) as unknown
      if (!Array.isArray(apps) || !apps.every(item => typeof item === 'string') || !features || typeof features !== 'object' || Array.isArray(features) || !limits || typeof limits !== 'object' || Array.isArray(limits)) throw new Error()
      includedApplications = apps
      featureEntitlements = features as Record<string, string | boolean | number | object>
      usageLimits = limits as Record<string, number | null>
    } catch {
      setError('Applications, feature entitlements and usage limits must be valid JSON arrays/objects.')
      return
    }
    const monthlyCheckoutEnabled = formData.get('monthly_checkout_enabled') === 'on'
    const monthlyCheckoutAmount = monthlyCheckoutEnabled ? Number(formData.get('monthly_checkout_amount')) : null
    if (monthlyCheckoutEnabled && (!Number.isFinite(monthlyCheckoutAmount) || Number(monthlyCheckoutAmount) <= 0)) {
      setError('Enter a positive monthly checkout price when enabling monthly billing.')
      return
    }
    const payload: PlanPublication = {
      ...version,
      plan_id: plan.plan_id,
      name: plan.name,
      description: plan.description,
      is_active: formData.get('is_active') === 'on',
      display_order: plan.display_order,
      monthly_equivalent_amount: Math.round((annualAmount / 12) * 100) / 100,
      annual_base_amount: annualAmount,
      gst_rate: gstRate,
      gst_treatment: String(formData.get('gst_treatment')) as 'exclusive' | 'inclusive',
      billing_interval: 'annual',
      minimum_commitment_months: Math.max(12, Number(formData.get('minimum_commitment_months')) || version.minimum_commitment_months),
      monthly_checkout_enabled: monthlyCheckoutEnabled,
      monthly_checkout_amount: monthlyCheckoutAmount,
      included_applications: includedApplications,
      feature_entitlements: featureEntitlements,
      usage_limits: usageLimits,
      user_limit: formData.get('user_limit') === '' ? null : Number(formData.get('user_limit')),
      workspace_limit: formData.get('workspace_limit') === '' ? null : Number(formData.get('workspace_limit')),
      storage_limit_bytes: formData.get('storage_limit_bytes') === '' ? null : Number(formData.get('storage_limit_bytes')),
      api_limit: formData.get('api_limit') === '' ? null : Number(formData.get('api_limit')),
      support_level: String(formData.get('support_level') || 'standard'),
      custom_pricing: false,
    }
    setSavingPlan(plan.plan_id)
    setError('')
    setNotice('')
    try {
      await subscriptionPlanService.publish(payload)
      await refresh(true)
      setNotice(`${plan.name} pricing published as a new version.`)
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Pricing could not be saved.')
    } finally {
      setSavingPlan(null)
    }
  }

  return (
    <main className="pricing-page">
      <header className="pricing-header">
        <button className="pricing-back" onClick={onBack}><ArrowLeft size={17} /> Back</button>
        <span className="pricing-brand">Universal OS <i>Plans</i></span>
        {isAdmin && <span className="pricing-admin-badge"><ShieldCheck size={15} /> Platform admin</span>}
      </header>
      <section className="pricing-intro">
        <p className="eyebrow">One workspace, the right operating foundation</p>
        <h1>Choose how your business runs.</h1>
        <p>New workspaces start with a 3-month free trial. Startup costs ₹499 per month equivalent, billed as ₹5,988 upfront for 12 months plus applicable GST.</p>
      </section>

      {loading && <p className="pricing-state" role="status"><LoaderCircle className="pricing-spinner" size={18} /> Loading plans…</p>}
      {error && <p className="pricing-alert" role="alert">{error}</p>}
      {notice && <p className="pricing-notice" role="status">{notice}</p>}

      {!loading && !error && <section className="pricing-grid" aria-label="Subscription plans">
        {orderedPlans.map(plan => {
          const version = plan.version
          const tax = version.annual_base_amount === null ? null : calculatePlanTax(version.annual_base_amount, version.gst_rate, version.gst_treatment)
          return <article className={`pricing-card ${plan.plan_id === 'startup' ? 'pricing-card-featured' : ''}`} key={plan.plan_id}>
            <div className="pricing-card-heading"><div><h2>{plan.name}</h2><p>{plan.description}</p></div>{plan.plan_id === 'startup' && <span className="pricing-popular">Most popular</span>}</div>
            <div className="pricing-price">
              {version.custom_pricing ? <strong>Custom</strong> : version.monthly_equivalent_amount === null ? <strong>Pricing configured by admin</strong> : <><strong>{money(version.monthly_equivalent_amount)}</strong><span>/ month equivalent</span></>}
            </div>
            <p className="pricing-billing">
              {version.billing_interval === 'none' ? 'No payment required' : version.billing_interval === 'contract' ? 'Contract-based billing' : version.annual_base_amount === null ? `Annual billing · ${version.minimum_commitment_months}-month minimum` : `Billed annually · ${version.minimum_commitment_months}-month commitment`}
            </p>
            {tax && <dl className="pricing-tax">
              <div><dt>Annual base</dt><dd>{money(tax.taxableAmount)}</dd></div>
              <div><dt>GST{version.gst_rate === null ? '' : ` (${version.gst_rate}%)`}</dt><dd>{money(tax.gstAmount)}</dd></div>
              <div className="pricing-total"><dt>Total payable annually</dt><dd>{money(tax.totalAmount)}</dd></div>
            </dl>}
            {version.billing_interval === 'contract' && <p className="pricing-contract">Custom limits, integrations and terms arranged for your organization.</p>}
            <ul className="pricing-features">{Object.entries(version.feature_entitlements).slice(0, 6).map(([feature, access]) => <li key={feature}><Check size={15} /><span>{feature.replaceAll('_', ' ')} <b>{String(access)}</b></span></li>)}</ul>
            <div className="pricing-limits">
              <span>{version.user_limit === null ? 'Configurable users' : `${version.user_limit} users`}</span>
              <span>{version.workspace_limit === null ? 'Configurable workspaces' : `${version.workspace_limit} workspaces`}</span>
            </div>
            {plan.plan_id === 'enterprise' ? <button className="pricing-action pricing-action-secondary" disabled aria-describedby={`enterprise-contact-${plan.plan_id}`}>Enterprise enquiry</button> : <button className={`pricing-action ${plan.plan_id === 'startup' ? '' : 'pricing-action-secondary'}`} disabled>{version.billing_interval === 'none' ? 'Included to explore' : 'Upgrade available in workspace billing'}</button>}
            {plan.plan_id === 'enterprise' && <p className="pricing-contact-note" id={`enterprise-contact-${plan.plan_id}`}>Enterprise enquiries are not configured yet. Contact details will appear here when available.</p>}
            {isAdmin && ['startup', 'professional', 'business'].includes(plan.plan_id) && <details className="pricing-admin-editor"><summary>Configure plan and entitlements</summary><form onSubmit={event => { event.preventDefault(); void saveAnnualPrice(plan, new FormData(event.currentTarget)) }}><label>Annual base price<input name="annual_base_amount" type="number" min="0" step="0.01" defaultValue={version.annual_base_amount ?? ''} required disabled={plan.plan_id === 'startup'} /></label><label>GST rate (%)<input name="gst_rate" type="number" min="0" max="100" step="0.01" defaultValue={version.gst_rate ?? 18} required /></label><label>GST treatment<select name="gst_treatment" defaultValue={version.gst_treatment}><option value="exclusive">Added to base price</option><option value="inclusive">Included in base price</option></select></label><label>Minimum commitment (months)<input name="minimum_commitment_months" type="number" min="12" max="120" defaultValue={Math.max(12, version.minimum_commitment_months)} required /></label><label className="pricing-admin-check"><input name="monthly_checkout_enabled" type="checkbox" defaultChecked={version.monthly_checkout_enabled} disabled={plan.plan_id === 'startup'} />Enable monthly checkout (admin exception)</label><label>Monthly checkout price<input name="monthly_checkout_amount" type="number" min="0.01" step="0.01" defaultValue={version.monthly_checkout_amount ?? ''} /></label><label>Users<input name="user_limit" type="number" min="1" defaultValue={version.user_limit ?? ''} /></label><label>Workspaces<input name="workspace_limit" type="number" min="1" defaultValue={version.workspace_limit ?? ''} /></label><label>Storage limit (bytes)<input name="storage_limit_bytes" type="number" min="1" defaultValue={version.storage_limit_bytes ?? ''} /></label><label>API limit<input name="api_limit" type="number" min="1" defaultValue={version.api_limit ?? ''} /></label><label>Support level<input name="support_level" defaultValue={version.support_level} required /></label><label className="pricing-admin-check"><input name="is_active" type="checkbox" defaultChecked={plan.is_active} />Plan available for new subscriptions</label><label className="pricing-admin-json">Included application IDs<textarea name="included_applications" rows={4} defaultValue={JSON.stringify(version.included_applications, null, 2)} required /></label><label className="pricing-admin-json">Feature entitlements JSON<textarea name="feature_entitlements" rows={6} defaultValue={JSON.stringify(version.feature_entitlements, null, 2)} required /></label><label className="pricing-admin-json">Usage limits JSON<textarea name="usage_limits" rows={6} defaultValue={JSON.stringify(version.usage_limits, null, 2)} required /></label><button disabled={savingPlan === plan.plan_id}>{savingPlan === plan.plan_id ? 'Publishing…' : 'Publish new plan version'}</button></form></details>}
          </article>
        })}
      </section>}
      {isAdmin && <PlatformBillingAdmin />}
      <footer className="pricing-footnote">Prices are shown in INR. Monthly amounts are comparisons only; annual plans are charged upfront. Applicable tax is calculated from each plan’s configured tax treatment.</footer>
    </main>
  )
}
