import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowLeft, CreditCard, LoaderCircle, Plus, RefreshCw, ShieldCheck } from 'lucide-react'
import { calculatePlanTax, subscriptionPlanService, type SubscriptionPlan } from '../features/billing/planService'
import { subscriptionService, type WorkspacePlanState } from '../features/billing/subscriptionService'
import { workspaceLogoService } from '../features/workspace-branding/workspaceLogoService'
import { supabase } from '../lib/supabase'
import './workspace-billing.css'

type Props = { organizationId: string; organizationName: string; canManage: boolean; onBack: () => void; onWorkspaceCreated: (organizationId: string) => void }
type CheckoutOptions = { key: string; order_id: string; amount: number; currency: string; name: string; description: string; handler: (result: { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }) => void; modal: { ondismiss: () => void } }
type RazorpayConstructor = new (options: CheckoutOptions) => { open: () => void }
declare global { interface Window { Razorpay?: RazorpayConstructor } }

const inr = (amount: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 }).format(amount)
const date = (value: string | null) => value ? new Date(value).toLocaleDateString('en-IN') : '—'

async function loadRazorpay() {
  if (window.Razorpay) return
  await new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-razorpay-checkout]')
    if (existing) { existing.addEventListener('load', () => resolve(), { once: true }); existing.addEventListener('error', () => reject(new Error('Payment checkout could not load.')), { once: true }); return }
    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.async = true
    script.dataset.razorpayCheckout = 'true'
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('Payment checkout could not load.'))
    document.head.append(script)
  })
  if (!window.Razorpay) throw new Error('Payment checkout is unavailable.')
}

export function WorkspaceBilling({ organizationId, organizationName, canManage, onBack, onWorkspaceCreated }: Props) {
  const [plans, setPlans] = useState<SubscriptionPlan[]>([])
  const [subscription, setSubscription] = useState<WorkspacePlanState | null>(null)
  const [renderTime] = useState(() => Date.now())
  const [history, setHistory] = useState<{ invoices: Array<Record<string, unknown>>; payments: Array<Record<string, unknown>>; usage: Array<{ metric: string; quantity: number; period_start: string }>; attempts: Array<{ id: string; plan_id: string; status: string; amount_paise: number; created_at: string }> }>({ invoices: [], payments: [], usage: [], attempts: [] })
  const [accounts, setAccounts] = useState<Array<{ account_id: string; account_name: string; role: string }>>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [promotionCode, setPromotionCode] = useState('')
  const [billingProfile, setBillingProfile] = useState({ legal_name: '', gstin: '', address: '', state_code: '' })
  const [workspaceLogo, setWorkspaceLogo] = useState<{ path: string | null; signedUrl: string; promptCompletedAt: string | null }>({ path: null, signedUrl: '', promptCompletedAt: null })
  const [logoBusy, setLogoBusy] = useState(false)

  const refresh = useCallback(async () => {
    const [catalog, plan, billingHistory, accountRows, profileResult] = await Promise.all([
      subscriptionPlanService.getCatalog(), subscriptionService.getWorkspacePlan(organizationId),
      subscriptionService.getBillingHistory(organizationId), subscriptionService.getAccounts(),
      supabase.from('organization_business_settings').select('legal_name,gstin,address,state_code,logo_path,logo_prompt_completed_at').eq('organization_id', organizationId).maybeSingle(),
    ])
    if (profileResult.error) throw profileResult.error
    setPlans(catalog); setSubscription(plan); setHistory(billingHistory)
    setBillingProfile({ legal_name: profileResult.data?.legal_name || '', gstin: profileResult.data?.gstin || '', address: profileResult.data?.address || '', state_code: profileResult.data?.state_code || '' })
    const logoPath = profileResult.data?.logo_path || null
    let signedUrl = ''
    if (logoPath) {
      try { signedUrl = await workspaceLogoService.createSignedUrl(logoPath) }
      catch { signedUrl = '' }
    }
    setWorkspaceLogo({ path: logoPath, signedUrl, promptCompletedAt: profileResult.data?.logo_prompt_completed_at || null })
    setAccounts([...new Map(accountRows.map(row => [row.account_id, row])).values()])
  }, [organizationId])
  useEffect(() => { void refresh().catch(reason => setError(reason instanceof Error ? reason.message : 'Billing information could not be loaded.')) }, [refresh])

  const openCheckout = async (order: { attempt_id: string; order_id: string; amount: number; currency: string; key_id: string }, description: string) => {
    try {
      await loadRazorpay()
      const Razorpay = window.Razorpay
      if (!Razorpay) throw new Error('Payment checkout is unavailable.')
      const dialog = new Razorpay({
        key: order.key_id, order_id: order.order_id, amount: order.amount, currency: order.currency,
        name: 'Universal OS', description,
        handler: result => { void subscriptionService.verifyCheckout(organizationId, order.attempt_id, result)
          .then(async () => { setNotice('Payment verified. This workspace plan is active.'); await refresh() })
          .catch(reason => setError(reason instanceof Error ? reason.message : 'Payment verification is pending.'))
          .finally(() => setBusy(false)) },
        modal: { ondismiss: () => setBusy(false) },
      })
      dialog.open()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Checkout could not be started.')
      setBusy(false)
    }
  }

  const checkout = async (plan: SubscriptionPlan) => {
    setBusy(true); setError(''); setNotice('')
    try { await openCheckout(await subscriptionService.invokeCheckout(organizationId, plan.plan_id, promotionCode), `${plan.name} annual subscription`) }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Checkout could not be started.'); setBusy(false) }
  }

  const resumeCheckout = async (attempt: { id: string; plan_id: string }) => {
    setBusy(true); setError(''); setNotice('')
    try {
      const plan = plans.find(item => item.plan_id === attempt.plan_id)
      await openCheckout(await subscriptionService.resumeCheckout(organizationId, attempt.id), `${plan?.name || 'Workspace'} subscription`)
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Pending checkout could not be resumed.'); setBusy(false) }
  }

  const cancelAtRenewal = async () => {
    setBusy(true); setError(''); setNotice('')
    try {
      const { data, error: rpcError } = await supabase.rpc('request_subscription_cancellation', { p_organization_id: organizationId })
      if (rpcError) throw rpcError
      setNotice(`Cancellation is scheduled for ${date(data as string)}. Workspace data remains available.`)
      await refresh()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Cancellation could not be scheduled.') }
    finally { setBusy(false) }
  }

  const scheduleDowngrade = async (planId: string) => {
    setBusy(true); setError(''); setNotice('')
    try {
      const { error: rpcError } = await supabase.rpc('schedule_workspace_downgrade', { p_organization_id: organizationId, p_plan_id: planId })
      if (rpcError) throw rpcError
      setNotice('Your plan change is scheduled for renewal. Existing workspace data remains available.')
      await refresh()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Plan change could not be scheduled.') }
    finally { setBusy(false) }
  }

  const createWorkspace = async (form: HTMLFormElement) => {
    setBusy(true); setError('')
    const values = new FormData(form)
    const name = String(values.get('name') || '').trim()
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
    try {
      const result = await subscriptionService.createWorkspace({ accountId: String(values.get('account_id')), name, slug: `${slug}-${Math.random().toString(36).slice(2, 6)}`, storeName: String(values.get('store_name')).trim(), storeCode: 'MAIN' })
      onWorkspaceCreated(result.organization_id)
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Workspace could not be created.') }
    finally { setBusy(false) }
  }

  const saveBillingProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setError(''); setNotice('')
    try {
      const { error: updateError } = await supabase.rpc('update_workspace_billing_profile', {
        p_organization_id: organizationId,
        p_legal_name: billingProfile.legal_name,
        p_gstin: billingProfile.gstin.trim().toUpperCase(),
        p_address: billingProfile.address,
        p_state_code: billingProfile.state_code,
      })
      if (updateError) throw updateError
      setNotice('Workspace billing details saved. New invoices use a snapshot of these values.')
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Billing details could not be saved.') }
    finally { setBusy(false) }
  }

  const uploadWorkspaceLogo = async (file: File) => {
    setLogoBusy(true); setError(''); setNotice('')
    try {
      const savedLogo = await workspaceLogoService.upload(organizationId, file)
      setWorkspaceLogo({ path: savedLogo.path, signedUrl: savedLogo.signedUrl, promptCompletedAt: new Date().toISOString() })
      setNotice('Business logo saved to private workspace storage.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Business logo could not be saved.')
    } finally { setLogoBusy(false) }
  }

  const skipWorkspaceLogo = async () => {
    setLogoBusy(true); setError(''); setNotice('')
    try {
      await workspaceLogoService.skip(organizationId)
      setWorkspaceLogo(current => ({ ...current, promptCompletedAt: new Date().toISOString() }))
      setNotice('Logo setup skipped. You can continue using this workspace.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Logo setup could not be skipped.')
    } finally { setLogoBusy(false) }
  }

  if (error && !plans.length) return <main className="workspace-billing"><button onClick={onBack}><ArrowLeft size={16} /> Back</button><p role="alert">{error}</p></main>
  const currentPlan = plans.find(plan => plan.plan_id === subscription?.plan_id)
  const visiblePlans = plans.filter(plan => plan.plan_id === 'startup' || plan.plan_id === subscription?.plan_id)
  const trialActive = subscription?.status === 'trialing' && Boolean(subscription.trial_ends_at && new Date(subscription.trial_ends_at).getTime() > renderTime)
  const periodStartValue = subscription?.current_period_start || subscription?.created_at || '0001-01-01T00:00:00.000Z'
  const periodStart = periodStartValue.slice(0, 10)
  const periodUsage = history.usage.filter(event => event.period_start >= periodStart).reduce<Record<string, number>>((totals, event) => ({ ...totals, [event.metric]: (totals[event.metric] || 0) + Number(event.quantity) }), {})
  const showLogoPrompt = canManage && subscription?.status === 'active' && subscription.billing_interval === 'annual'
    && !workspaceLogo.path && !workspaceLogo.promptCompletedAt
  return <main className="workspace-billing">
    <header><button type="button" onClick={onBack}><ArrowLeft size={16} /> Back to workspace</button><span><CreditCard size={18} /> Subscription &amp; billing</span></header>
    <section className="wb-overview"><div><p>WORKSPACE</p><h1>{organizationName}</h1><span>Plan, payments, invoices, and usage for this workspace.</span></div><div className="wb-current"><small>Current plan</small><strong>{currentPlan?.name || subscription?.plan_id || 'Loading'}</strong><span>{subscription?.status || '—'} · {subscription?.billing_interval || '—'}</span><span>Renews / ends {date(subscription?.renewal_at || subscription?.current_period_end || subscription?.trial_ends_at || null)}</span></div></section>
    {trialActive && <section className="wb-section wb-notice" aria-label="Free trial details"><h2>Your 3-month free trial is active</h2><p>Trial ends {date(subscription?.trial_ends_at || null)}. Startup is ₹499/month equivalent, charged as ₹5,988 plus applicable GST for 12 months. Choosing Startup now starts the paid plan immediately; otherwise your trial remains active until its end date.</p></section>}
    {notice && <p role="status" className="wb-notice">{notice}</p>}{error && <p role="alert" className="wb-error">{error}</p>}
    {showLogoPrompt && <section className="wb-section wb-logo-prompt">
      <div><h2>Add your business logo?</h2><p>Your logo is stored privately for this workspace and visible only to its active members.</p></div>
      <label className="wb-logo-upload">Choose a logo (PNG, JPEG, or WebP; up to 2 MB)
        <input type="file" accept="image/png,image/jpeg,image/webp" disabled={logoBusy} onChange={event => {
          const file = event.currentTarget.files?.[0]
          if (file) void uploadWorkspaceLogo(file)
          event.currentTarget.value = ''
        }} />
      </label>
      {logoBusy && <span role="status">Saving logo choice…</span>}
      <button type="button" className="wb-outline" disabled={logoBusy} onClick={() => void skipWorkspaceLogo()}>Skip logo setup</button>
    </section>}
    {workspaceLogo.path && (workspaceLogo.signedUrl
      ? <section className="wb-section wb-saved-logo"><h2>Business logo</h2><img src={workspaceLogo.signedUrl} alt={`${organizationName} business logo`} /></section>
      : <p role="status" className="wb-notice">A business logo is saved for this workspace.</p>)}
    <section className="wb-section"><div className="wb-section-title"><div><h2>Choose a plan</h2><p>Paid subscriptions are charged annually upfront. Startup is ₹499/month equivalent.</p></div>{canManage && accounts.some(account => account.role === 'owner') && <button type="button" className="wb-outline" onClick={() => setShowCreate(value => !value)}><Plus size={16} /> New workspace</button>}</div>
      {showCreate && <form className="wb-create" onSubmit={event => { event.preventDefault(); void createWorkspace(event.currentTarget) }}><label>Business account<select name="account_id" required>{accounts.filter(account => account.role === 'owner').map(account => <option key={account.account_id} value={account.account_id}>{account.account_name}</option>)}</select></label><label>Workspace name<input name="name" required maxLength={100} /></label><label>First branch name<input name="store_name" required maxLength={100} /></label><button disabled={busy}>Create workspace with Free plan</button><p>Every new workspace receives its own subscription and usage limits.</p></form>}
      {canManage && <form className="wb-billing-profile" onSubmit={event => void saveBillingProfile(event)}><h3>Workspace billing details</h3><label>Legal name<input required maxLength={160} value={billingProfile.legal_name} onChange={event => setBillingProfile({ ...billingProfile, legal_name: event.target.value })} /></label><label>GSTIN (optional)<input maxLength={15} pattern="[0-9]{2}[A-Za-z0-9]{13}" value={billingProfile.gstin} onChange={event => setBillingProfile({ ...billingProfile, gstin: event.target.value.toUpperCase() })} /></label><label>Billing address<textarea required maxLength={500} value={billingProfile.address} onChange={event => setBillingProfile({ ...billingProfile, address: event.target.value })} /></label><label>State code<input required pattern="[0-9]{2}" maxLength={2} value={billingProfile.state_code} onChange={event => setBillingProfile({ ...billingProfile, state_code: event.target.value })} /></label><button disabled={busy}>Save invoice details</button></form>}
      {canManage && <label className="wb-promo-code">Promotion code (optional)<input value={promotionCode} onChange={event => setPromotionCode(event.target.value.toUpperCase().trim())} maxLength={32} pattern="[A-Z0-9_-]{4,32}" placeholder="Enter a valid promotion code" /></label>}
      <div className="wb-plans">{visiblePlans.map(plan => { const v = plan.version; const tax = v.annual_base_amount === null ? null : calculatePlanTax(v.annual_base_amount, v.gst_rate, v.gst_treatment); const isLower = Boolean(currentPlan && plan.display_order < currentPlan.display_order); const canRenew = plan.plan_id === subscription?.plan_id && ['past_due','expired'].includes(subscription?.status || ''); return <article key={plan.plan_id} className={plan.plan_id === subscription?.plan_id ? 'wb-plan wb-selected' : 'wb-plan'}><h3>{plan.name}</h3><p>{plan.description}</p><strong>{v.custom_pricing ? 'Contract pricing' : v.monthly_equivalent_amount === null ? 'Pricing configured by admin' : `${inr(v.monthly_equivalent_amount)} / month equivalent`}</strong><span>{v.billing_interval === 'none' ? 'Free · no payment' : v.billing_interval === 'contract' ? 'Enterprise contract' : `₹${v.annual_base_amount?.toLocaleString('en-IN')} billed upfront for 12 months`}</span>{tax && <span>Annual base {inr(tax.taxableAmount)} · GST {inr(tax.gstAmount)} · total {inr(tax.totalAmount)}</span>}<span>{v.user_limit ?? 'Configured'} users · {v.workspace_limit ?? 'Configured'} workspaces</span>{canManage && isLower && ['free','startup','professional','business'].includes(plan.plan_id) && <button type="button" disabled={busy} onClick={() => void scheduleDowngrade(plan.plan_id)}>Schedule downgrade at renewal</button>}{canManage && ['startup','professional','business'].includes(plan.plan_id) && ((plan.plan_id !== subscription?.plan_id && !isLower && v.annual_base_amount !== null) || canRenew) && <button type="button" disabled={busy} onClick={() => void checkout(plan)}>{busy ? 'Preparing checkout…' : canRenew ? 'Renew this plan' : trialActive ? `Start paid plan · ${inr(tax?.totalAmount ?? v.annual_base_amount ?? 0)}` : `Pay ${inr(tax?.totalAmount ?? v.annual_base_amount ?? 0)} annually`}</button>}{plan.plan_id === subscription?.plan_id && <span className="wb-badge"><ShieldCheck size={14} /> Active</span>}</article> })}</div>
      {canManage && subscription && ['active','trialing','past_due','contract'].includes(subscription.status) && !subscription.cancel_at_period_end && <button className="wb-cancel" type="button" disabled={busy} onClick={() => void cancelAtRenewal()}>Schedule cancellation at period end</button>}
    </section>
    <div className="wb-lower"><section className="wb-section"><h2>Usage this billing window</h2>{Object.keys(periodUsage).length ? <ul>{Object.entries(periodUsage).map(([metric, quantity]) => { const limit = currentPlan?.version.usage_limits[metric] ?? null; return <li key={metric}><span>{metric.replaceAll('_',' ')}</span><b>{quantity.toLocaleString('en-IN')}{limit === null ? '' : ` / ${limit.toLocaleString('en-IN')}`}</b></li> })}</ul> : <p>No metered activity yet.</p>}<p>Usage counters reset for the start of each subscription window.</p><button className="wb-refresh" type="button" onClick={() => void refresh()}><RefreshCw size={14} /> Refresh data</button></section>
      <section className="wb-section"><h2>Invoices &amp; payments</h2>{history.invoices.length ? <div className="wb-invoices">{history.invoices.map(invoice => <article key={String(invoice.id)}><div><strong>{String(invoice.invoice_number)}</strong><span>{date(String(invoice.issued_at))} · {String(invoice.status)}</span></div><b>{inr(Number(invoice.total_amount))}</b></article>)}</div> : <p>No subscription invoices yet.</p>}{history.payments.length > 0 && <p>{history.payments.length} verified payment{history.payments.length === 1 ? '' : 's'} recorded.</p>}</section></div>
    {canManage && history.attempts.length > 0 && <section className="wb-section"><h2>Pending checkout</h2><p>Resume the existing provider order. This will not create a second order for the same attempt. Contact billing support if you need to abandon or change this pending order.</p>{history.attempts.map(attempt => <article className="wb-pending-attempt" key={attempt.id}><span>{plans.find(plan => plan.plan_id === attempt.plan_id)?.name || attempt.plan_id} · {attempt.status} · {inr(attempt.amount_paise / 100)}</span><button type="button" disabled={busy} onClick={() => void resumeCheckout(attempt)}>Resume checkout</button></article>)}</section>}
    <footer>Tax invoices preserve the billing, GST, and business details captured when they were issued. For billing address corrections, contact your workspace administrator before checkout.</footer>
    {busy && <span className="wb-busy" role="status"><LoaderCircle size={16} /> Processing</span>}
  </main>
}
