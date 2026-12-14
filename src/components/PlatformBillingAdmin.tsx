import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import './workspace-billing.css'

type Setting = { legal_name: string; gstin: string; state_code: string; billing_address: string; grace_period_days: number; data_access_grace_days: number }
type Payment = { id: string; organization_id: string; amount_paise: number; amount_refunded_paise: number; status: string; provider_payment_id: string; captured_at: string }
type Promotion = { code: string; name: string; discount_type: 'percent' | 'fixed'; discount_value: number; plan_ids: string[]; starts_at: string; ends_at: string; max_redemptions: number | null; is_active: boolean }
const blank: Setting = { legal_name: '', gstin: '', state_code: '', billing_address: '', grace_period_days: 7, data_access_grace_days: 365 }

export function PlatformBillingAdmin() {
  const [settings, setSettings] = useState<Setting>(blank)
  const [subscriptions, setSubscriptions] = useState<Array<{ organization_id: string; plan_id: string; status: string; current_period_end: string | null }>>([])
  const [payments, setPayments] = useState<Payment[]>([])
  const [orgs, setOrgs] = useState<Array<{ id: string; name: string }>>([])
  const [promotions, setPromotions] = useState<Promotion[]>([])
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const refresh = async () => {
    const [settingResult, subResult, paymentResult, orgResult, promoResult] = await Promise.all([
      supabase.from('platform_billing_settings').select('legal_name,gstin,state_code,billing_address,grace_period_days,data_access_grace_days').eq('singleton', true).maybeSingle(),
      supabase.from('workspace_subscriptions').select('organization_id,plan_id,status,current_period_end').order('updated_at', { ascending: false }).limit(500),
      supabase.from('subscription_payments').select('id,organization_id,amount_paise,amount_refunded_paise,status,provider_payment_id,captured_at').in('status', ['captured','partially_refunded']).order('captured_at', { ascending: false }).limit(100),
      supabase.from('organizations').select('id,name').order('name').limit(1000),
      supabase.from('subscription_promotions').select('code,name,discount_type,discount_value,plan_ids,starts_at,ends_at,max_redemptions,is_active').order('created_at', { ascending: false }),
    ])
    for (const result of [settingResult, subResult, paymentResult, orgResult, promoResult]) if (result.error) throw result.error
    if (settingResult.data) setSettings(settingResult.data as Setting)
    setSubscriptions((subResult.data ?? []) as typeof subscriptions)
    setPayments((paymentResult.data ?? []) as Payment[])
    setOrgs((orgResult.data ?? []) as typeof orgs)
    setPromotions((promoResult.data ?? []) as Promotion[])
  }
  useEffect(() => { void refresh().catch(reason => setError(reason instanceof Error ? reason.message : 'Admin data could not load.')) }, [])

  const saveSettings = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setError(''); setMessage('')
    const values = new FormData(event.currentTarget)
    const payload = Object.fromEntries(['legal_name','gstin','state_code','billing_address'].map(key => [key, String(values.get(key) || '').trim()]))
    Object.assign(payload, { grace_period_days: Number(values.get('grace_period_days')), data_access_grace_days: Number(values.get('data_access_grace_days')) })
    try { const { error: rpcError } = await supabase.rpc('configure_platform_billing_settings', { p_settings: payload }); if (rpcError) throw rpcError; setMessage('Platform billing and GST settings saved.'); await refresh() }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Settings could not be saved.') }
    finally { setBusy(false) }
  }

  const assignContract = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setError(''); setMessage('')
    const values = new FormData(event.currentTarget)
    try {
      const { error: rpcError } = await supabase.rpc('assign_workspace_enterprise_contract', {
        p_organization_id: String(values.get('organization_id')), p_annual_base: Number(values.get('annual_base')),
        p_gst_rate: Number(values.get('gst_rate')), p_contract_reference: String(values.get('contract_reference')),
        p_period_start: new Date(String(values.get('period_start'))).toISOString(), p_period_end: new Date(String(values.get('period_end'))).toISOString(),
        p_terms: { notes: String(values.get('terms')) },
      })
      if (rpcError) throw rpcError
      setMessage('Enterprise contract and immutable invoice created.'); await refresh()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Contract could not be assigned.') }
    finally { setBusy(false) }
  }

  const refund = async (event: FormEvent<HTMLFormElement>, payment: Payment) => {
    event.preventDefault(); setBusy(true); setError(''); setMessage('')
    const values = new FormData(event.currentTarget)
    const amountPaise = Math.round(Number(values.get('amount')) * 100)
    const storageKey = `ubos-refund:${payment.id}`
    const idempotencyKey = sessionStorage.getItem(storageKey) || crypto.randomUUID().replaceAll('-', '')
    sessionStorage.setItem(storageKey, idempotencyKey)
    try {
      const { data, error: invokeError } = await supabase.functions.invoke('refund-subscription-payment', { body: { payment_id: payment.id, amount_paise: amountPaise, reason: String(values.get('reason')), idempotency_key: idempotencyKey } })
      if (invokeError) throw invokeError
      sessionStorage.removeItem(storageKey)
      setMessage(`Refund submitted to Razorpay (${String(data?.status || 'pending')}).`); await refresh()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Refund could not be submitted.') }
    finally { setBusy(false) }
  }

  const publishPromotion = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setError(''); setMessage('')
    const form = event.currentTarget
    const values = new FormData(event.currentTarget)
    try {
      const { error: rpcError } = await supabase.rpc('publish_subscription_promotion', { p_promotion: {
        code: String(values.get('code')).toUpperCase(), name: String(values.get('name')), description: String(values.get('description') || ''),
        discount_type: String(values.get('discount_type')), discount_value: Number(values.get('discount_value')),
        plan_ids: values.getAll('plan_ids').map(String), starts_at: new Date(String(values.get('starts_at'))).toISOString(),
        ends_at: new Date(String(values.get('ends_at'))).toISOString(), max_redemptions: values.get('max_redemptions') ? Number(values.get('max_redemptions')) : null,
      } })
      if (rpcError) throw rpcError
      setMessage('Promotion published and available for eligible workspace checkouts.'); form.reset(); await refresh()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Promotion could not be published.') }
    finally { setBusy(false) }
  }

  const setPromotionActive = async (promotion: Promotion, active: boolean) => {
    setBusy(true); setError(''); setMessage('')
    try { const { error: rpcError } = await supabase.rpc('set_subscription_promotion_status', { p_code: promotion.code, p_active: active }); if (rpcError) throw rpcError; setMessage(`Promotion ${promotion.code} ${active ? 'activated' : 'deactivated'}.`); await refresh() }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Promotion status could not be changed.') }
    finally { setBusy(false) }
  }

  const planCounts = subscriptions.reduce<Record<string, number>>((result, subscription) => ({ ...result, [subscription.plan_id]: (result[subscription.plan_id] || 0) + 1 }), {})
  const collectedRevenue = payments.reduce((sum, payment) => sum + payment.amount_paise - payment.amount_refunded_paise, 0) / 100
  return <section className="wb-section wb-admin"><div><h2>Platform billing administration</h2><p>Platform settings, workspace distribution, contracts, verified payments, and refunds.</p></div>
    {message && <p role="status" className="wb-notice">{message}</p>}{error && <p role="alert" className="wb-error">{error}</p>}
    <form className="wb-admin-grid" onSubmit={event => void saveSettings(event)}><h3>Seller and tax configuration</h3><label>Legal name<input name="legal_name" required value={settings.legal_name} onChange={event => setSettings({ ...settings, legal_name: event.target.value })} /></label><label>Seller GSTIN<input name="gstin" required maxLength={15} value={settings.gstin} onChange={event => setSettings({ ...settings, gstin: event.target.value.toUpperCase() })} /></label><label>State code<input name="state_code" required pattern="[0-9]{2}" maxLength={2} value={settings.state_code} onChange={event => setSettings({ ...settings, state_code: event.target.value })} /></label><label>Billing address<textarea name="billing_address" required value={settings.billing_address} onChange={event => setSettings({ ...settings, billing_address: event.target.value })} /></label><label>Payment grace days<input name="grace_period_days" type="number" min="0" max="90" value={settings.grace_period_days} onChange={event => setSettings({ ...settings, grace_period_days: Number(event.target.value) })} /></label><label>Data access grace days<input name="data_access_grace_days" type="number" min="0" max="3650" value={settings.data_access_grace_days} onChange={event => setSettings({ ...settings, data_access_grace_days: Number(event.target.value) })} /></label><button disabled={busy}>Save billing settings</button></form>
    <h3>Plan distribution · recent net receipts {new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(collectedRevenue)}</h3><div className="wb-admin-counts">{['free','startup','professional','business','enterprise'].map(plan => <span key={plan}><b>{planCounts[plan] || 0}</b>{plan}</span>)}</div>
    <form className="wb-admin-grid" onSubmit={event => void assignContract(event)}><h3>Assign enterprise contract</h3><label>Workspace<select name="organization_id" required>{orgs.map(org => <option value={org.id} key={org.id}>{org.name}</option>)}</select></label><label>Annual base price (₹)<input name="annual_base" type="number" min="0.01" step="0.01" required /></label><label>GST rate<input name="gst_rate" type="number" min="0" max="100" step="0.01" defaultValue="18" required /></label><label>Contract reference<input name="contract_reference" required maxLength={120} /></label><label>Period starts<input name="period_start" type="date" required /></label><label>Period ends<input name="period_end" type="date" required /></label><label>Terms summary<textarea name="terms" maxLength={1000} /></label><button disabled={busy}>Assign contract and invoice</button></form>
    <h3>Refunds</h3>{payments.length ? <div className="wb-admin-payments">{payments.map(payment => <form key={payment.id} onSubmit={event => void refund(event, payment)}><div><b>{orgs.find(org => org.id === payment.organization_id)?.name || 'Workspace'}</b><span>{payment.provider_payment_id} · ₹{((payment.amount_paise-payment.amount_refunded_paise)/100).toFixed(2)} remaining</span></div><label>Amount ₹<input name="amount" type="number" min="0.01" max={((payment.amount_paise-payment.amount_refunded_paise)/100).toFixed(2)} step="0.01" required /></label><label>Reason<input name="reason" minLength={3} maxLength={500} required /></label><button disabled={busy}>Submit refund</button></form>)}</div> : <p>No captured payments are currently refundable.</p>}
    <div className="wb-admin-subscriptions"><h3>Workspace subscriptions</h3>{subscriptions.map(subscription => <div key={subscription.organization_id}><span>{orgs.find(org => org.id === subscription.organization_id)?.name || subscription.organization_id}</span><b>{subscription.plan_id}</b><span>{subscription.status}</span><span>{subscription.current_period_end ? new Date(subscription.current_period_end).toLocaleDateString('en-IN') : '—'}</span></div>)}</div>
    <h3>Promotional offers</h3><form className="wb-admin-grid" onSubmit={event => void publishPromotion(event)}><label>Code<input name="code" required minLength={4} maxLength={32} pattern="[A-Za-z0-9_-]{4,32}" /></label><label>Offer name<input name="name" required maxLength={120} /></label><label>Description<input name="description" maxLength={300} /></label><label>Discount type<select name="discount_type"><option value="percent">Percent</option><option value="fixed">Fixed ₹ discount</option></select></label><label>Discount value<input name="discount_value" type="number" min="0.01" step="0.01" required /><small>Percent must be below 100.</small></label><label>Max redemptions<input name="max_redemptions" type="number" min="1" /></label><label>Starts<input name="starts_at" type="datetime-local" required /></label><label>Ends<input name="ends_at" type="datetime-local" required /></label><fieldset className="wb-promo-plans"><legend>Eligible plans</legend>{['free','startup','professional','business','enterprise'].map(plan => <label key={plan}><input type="checkbox" name="plan_ids" value={plan} />{plan}</label>)}</fieldset><button disabled={busy}>Publish promotion</button></form>
    {promotions.length > 0 && <div className="wb-admin-subscriptions">{promotions.map(promotion => <div key={promotion.code}><b>{promotion.code}</b><span>{promotion.discount_type === 'percent' ? `${promotion.discount_value}%` : `₹${promotion.discount_value}`}</span><span>{promotion.plan_ids.join(', ')}</span><span>{promotion.is_active ? 'Active' : 'Inactive'}</span><button type="button" disabled={busy} onClick={() => void setPromotionActive(promotion, !promotion.is_active)}>{promotion.is_active ? 'Deactivate' : 'Activate'}</button></div>)}</div>}
  </section>
}
