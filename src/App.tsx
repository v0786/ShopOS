import { useEffect, useState } from 'react'
import './App.css'
import { Dashboard } from './components/Dashboard'
import { AuthScreen, type OAuthProvider } from './components/AuthScreen'
import type { Organization, Store, OrgRole } from './types/database'
import { authService } from './features/auth/authService'
import { organizationService } from './features/organizations/organizationService'
import { ShopOnboarding } from './components/ShopOnboarding'
import { ArrowRight, BarChart3, Boxes, ClipboardList, ReceiptText, Smartphone, Store as Storefront, UsersRound } from 'lucide-react'
import { storeService } from './features/stores/storeService'

const DEFAULT_STORES: Record<string, Store[]> = {}

export interface AppProps {
  initialView?: 'setup' | 'dashboard' | 'auth' | 'onboarding'
}

function App({ initialView = 'setup' }: AppProps) {
  const [view, setView] = useState<'setup' | 'dashboard' | 'auth' | 'onboarding'>(initialView)

  const [organizations, setOrganizations] = useState<Organization[]>([])
  const [activeOrgId, setActiveOrgId] = useState<string>('')
  const [activeStoreId, setActiveStoreId] = useState<string>('')
  const [role, setRole] = useState<OrgRole>('owner')
  const [socialOnboardingPending, setSocialOnboardingPending] = useState(false)
  const [emailConfirmationComplete, setEmailConfirmationComplete] = useState(false)

  useEffect(() => {
    const oauthIntent = localStorage.getItem('shopos-oauth-intent')
    const confirmationRedirect = new URLSearchParams(window.location.search).get('shopos_auth') === 'confirmed'
    let active = true
    const restoreAuthSession = async () => {
      try {
        const session = await authService.getSession()
        if (!session || !active) return
        const confirmationPending = localStorage.getItem('shopos-email-confirmation-pending') === 'true'
        if (confirmationPending || confirmationRedirect) {
          localStorage.removeItem('shopos-email-confirmation-pending')
          setEmailConfirmationComplete(true)
          setView('auth')
          const url = new URL(window.location.href)
          url.searchParams.delete('shopos_auth')
          url.hash = ''
          window.history.replaceState(null, '', url.toString())
          return
        }
        const myOrganizations = await organizationService.getMyOrganizations()
        if (!active) return
        if (!myOrganizations.length) {
          setSocialOnboardingPending(true)
          setView('onboarding')
          return
        }
        const firstOrganization = myOrganizations[0]
        const myStores = await storeService.getStoresForOrganization(firstOrganization.id)
        if (!active) return
        DEFAULT_STORES[firstOrganization.id] = myStores
        setOrganizations(myOrganizations)
        setActiveOrgId(firstOrganization.id)
        setActiveStoreId(myStores[0]?.id || '')
        setView('dashboard')
        localStorage.setItem('shopos-onboarding-complete', 'true')
      } catch {
        if (active && oauthIntent) setView('auth')
      } finally {
        if (oauthIntent) localStorage.removeItem('shopos-oauth-intent')
      }
    }
    void restoreAuthSession()
    return () => { active = false }
  }, [])

  const activeOrg = organizations.find((o) => o.id === activeOrgId)
  const currentOrgStores = DEFAULT_STORES[activeOrgId] || []
  const activeStore = currentOrgStores.find((s) => s.id === activeStoreId) || currentOrgStores[0]

  const handleSelectOrg = (orgId: string) => {
    setActiveOrgId(orgId)
    const storesForNewOrg = DEFAULT_STORES[orgId] || []
    if (storesForNewOrg.length > 0) {
      setActiveStoreId(storesForNewOrg[0].id)
    }
  }

  const handleSelectStore = (storeId: string) => {
    setActiveStoreId(storeId)
  }

  const handleSignIn = async (email: string, pass: string) => {
    await authService.signIn(email, pass)
    const user = await authService.getCurrentUser()
    if (user) {
      const name = String(user.user_metadata?.full_name || user.email?.split('@')[0] || 'Shop owner')
      await authService.ensureProfile(user.id, name, String(user.user_metadata?.phone || '') || undefined)
    }
    if (localStorage.getItem('shopos-email-confirmation-pending') === 'true') {
      localStorage.removeItem('shopos-email-confirmation-pending')
      setEmailConfirmationComplete(true)
      setView('auth')
      return
    }
    const myOrganizations = await organizationService.getMyOrganizations()
    if (!myOrganizations.length) {
      setSocialOnboardingPending(true)
      setView('onboarding')
      return
    }
    setSocialOnboardingPending(false)
    setView(localStorage.getItem('shopos-onboarding-complete') === 'true' ? 'dashboard' : 'onboarding')
  }

  const handleSignUpAndOnboard = async (params: {
    email: string
    password: string
    fullName: string
    orgName: string
    orgSlug: string
    storeName: string
    storeCode: string
  }) => {
    const signUp = await authService.signUp({
      email: params.email,
      password: params.password,
      fullName: params.fullName,
    })

    // Confirmation-required signups have no authenticated session yet. Defer
    // the workspace RPC until the user returns with a verified session.
    if (!signUp.session) {
      localStorage.setItem('shopos-email-confirmation-pending', 'true')
      return 'confirmation_pending'
    }
    if (!signUp.user) throw new Error('Supabase did not return the new account. Please retry sign-in.')
    await authService.ensureProfile(signUp.user.id, params.fullName)

    const result = await organizationService.createOrganizationWithStore({
      orgName: params.orgName,
      orgSlug: params.orgSlug,
      storeName: params.storeName,
      storeCode: params.storeCode,
    })

    const newOrg: Organization = {
      id: result.organization_id,
      name: result.organization_name,
      slug: result.organization_slug,
      created_by: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }

    const newStore: Store = {
      id: result.store_id,
      organization_id: result.organization_id,
      name: result.store_name,
      code: result.store_code,
      address: null,
      phone: null,
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }

    setOrganizations((prev) => [...prev, newOrg])
    DEFAULT_STORES[newOrg.id] = [newStore]
    setActiveOrgId(newOrg.id)
    setActiveStoreId(newStore.id)
    setRole('owner')
    setView('onboarding')
  }

  const handleShopOnboardingComplete = async (profile: { shopName: string; legalName: string; gstin: string; address: string; phone: string; email: string; state: string; stateCode: string; invoicePrefix: string; ownerPhone: string; businessType: string; city: string; pincode: string; firstStoreName?: string; firstStoreCode?: string }) => {
    if (socialOnboardingPending) {
      const orgSlug = profile.shopName.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '') || 'my-shop'
      const result = await organizationService.createOrganizationWithStore({
        orgName: profile.shopName,
        orgSlug,
        storeName: profile.firstStoreName || `${profile.shopName} Main Store`,
        storeCode: profile.firstStoreCode || 'MAIN',
        storeAddress: [profile.address, profile.city, profile.pincode].filter(Boolean).join(', '),
        storePhone: profile.ownerPhone,
      })
      const now = new Date().toISOString()
      const newOrg: Organization = { id: result.organization_id, name: result.organization_name, slug: result.organization_slug, created_by: null, created_at: now, updated_at: now }
      const newStore: Store = { id: result.store_id, organization_id: result.organization_id, name: result.store_name, code: result.store_code, address: [profile.address, profile.city, profile.pincode].filter(Boolean).join(', '), phone: profile.ownerPhone, is_active: true, created_at: now, updated_at: now }
      DEFAULT_STORES[newOrg.id] = [newStore]
      setOrganizations([newOrg])
      setActiveOrgId(newOrg.id)
      setActiveStoreId(newStore.id)
      setSocialOnboardingPending(false)
    }
    localStorage.setItem('shopos-shop-profile', JSON.stringify({ shopName: profile.shopName, legalName: profile.legalName, gstin: profile.gstin, address: [profile.address, profile.city, profile.pincode].filter(Boolean).join(', '), phone: profile.ownerPhone, email: profile.email, state: profile.state, stateCode: profile.stateCode, invoicePrefix: profile.invoicePrefix }))
    localStorage.setItem('shopos-onboarding-complete', 'true')
    setView('dashboard')
  }

  const handleContinueAfterEmailConfirmation = async () => {
    const user = await authService.getCurrentUser()
    if (user) {
      const name = String(user.user_metadata?.full_name || user.email?.split('@')[0] || 'Shop owner')
      await authService.ensureProfile(user.id, name, String(user.user_metadata?.phone || '') || undefined)
    }
    const myOrganizations = await organizationService.getMyOrganizations()
    if (!myOrganizations.length) {
      setSocialOnboardingPending(true)
      setEmailConfirmationComplete(false)
      setView('onboarding')
      return
    }

    const firstOrganization = myOrganizations[0]
    const myStores = await storeService.getStoresForOrganization(firstOrganization.id)
    DEFAULT_STORES[firstOrganization.id] = myStores
    setOrganizations(myOrganizations)
    setActiveOrgId(firstOrganization.id)
    setActiveStoreId(myStores[0]?.id || '')
    setSocialOnboardingPending(false)
    setEmailConfirmationComplete(false)
    setView('dashboard')
    localStorage.setItem('shopos-onboarding-complete', 'true')
  }

  if (view === 'onboarding') {
    return <ShopOnboarding initialShopName={socialOnboardingPending ? '' : activeOrg?.name || ''} requireFirstStore={socialOnboardingPending} onComplete={handleShopOnboardingComplete} />
  }

  if (view === 'dashboard') {
    return (
      <Dashboard
        organizations={organizations}
        activeOrganization={activeOrg || null}
        stores={currentOrgStores}
        activeStore={activeStore}
        userRole={role}
        onSelectOrganization={handleSelectOrg}
        onSelectStore={handleSelectStore}
        onSignOut={() => setView('setup')}
        onReturnToSetup={() => setView('setup')}
      />
    )
  }

  if (view === 'auth') {
    return (
      <AuthScreen
        emailConfirmationComplete={emailConfirmationComplete}
        onContinueAfterEmailConfirmation={handleContinueAfterEmailConfirmation}
        onSignIn={handleSignIn}
        onSignUpAndOnboard={handleSignUpAndOnboard}
        onOAuthSignIn={async (provider: OAuthProvider, intent) => {
          localStorage.setItem('shopos-oauth-intent', intent)
          await authService.signInWithOAuth(provider)
        }}
        onCancel={() => setView('setup')}
      />
    )
  }

  return (
    <main className="setup-page">
      <header className="landing-header">
        <a className="brand" href="#top" aria-label="ShopOS home">
          <span className="brand-mark" aria-hidden="true"><Storefront size={19} strokeWidth={2.2} /></span>
          <span>ShopOS</span>
        </a>
        <nav className="landing-nav" aria-label="Landing page">
          <a href="#product">Product</a>
          <a href="#workflow">For your shop</a>
        </nav>
        <a
          href="#auth"
          className="landing-signin"
          onClick={(e) => { e.preventDefault(); setView('auth') }}
        >
          Sign in <ArrowRight size={15} />
        </a>
      </header>

      <section className="landing-hero" id="top" aria-labelledby="setup-title">
        <div className="hero-glow hero-glow-one" aria-hidden="true" />
        <div className="hero-glow hero-glow-two" aria-hidden="true" />
        <div className="landing-hero-inner">
          <div className="setup-card">
            <p className="eyebrow"><span className="eyebrow-spark" aria-hidden="true">✳</span> Retail, repairs, all in one place</p>
            <h1 id="setup-title">A steadier way to run your mobile shop.</h1>
            <p className="setup-copy">
              Keep phones, stock, billing and customer follow-up together in one workspace built for independent mobile retailers.
            </p>

            <div className="hero-actions">
              <a href="#auth" className="landing-primary" onClick={(e) => { e.preventDefault(); setView('auth') }}>Create your account <ArrowRight size={17} /></a>
              <a
                href="#auth"
                className="landing-secondary"
                onClick={(e) => { e.preventDefault(); setView('auth') }}
              >
                Access / Sign In
              </a>
            </div>
            <div className="setup-status" role="status">
              <span className="status-dot" aria-hidden="true" />
              <span>Mobile retail workspace · shop onboarding after sign-up</span>
            </div>
          </div>

          <div className="hero-product" aria-label="Illustration of an empty ShopOS workspace">
            <div className="product-orbit orbit-a" aria-hidden="true" />
            <div className="product-orbit orbit-b" aria-hidden="true" />
            <div className="float-chip stock-chip"><span className="chip-icon chip-lilac"><Boxes size={16} /></span><span><small>Stock overview</small><strong>Handsets &amp; IMEI</strong></span><i className="chip-spark" /></div>
            <div className="float-chip bill-chip"><span className="chip-icon chip-peach"><ReceiptText size={16} /></span><span><small>At the counter</small><strong>Billing &amp; invoices</strong></span></div>
            <div className="product-window">
              <div className="window-top"><div className="window-dots" aria-hidden="true"><i /><i /><i /></div><span className="window-title">ShopOS <b>/</b> Store overview</span><span className="window-avatar"><Storefront size={12} /></span></div>
              <div className="window-content">
                <div className="window-heading"><div><span className="window-kicker">MOBILE RETAIL WORKSPACE</span><strong>Today at your shop</strong></div><span className="window-date">TODAY</span></div>
                <div className="preview-metrics">
                  <div className="preview-metric"><span>Sales recorded</span><strong>₹0</strong><small><i className="metric-dot mint-dot" />0 invoices</small></div>
                  <div className="preview-metric"><span>Phones in stock</span><strong>0</strong><small><i className="metric-dot blue-dot" />0 models</small></div>
                  <div className="preview-metric"><span>Low stock alerts</span><strong>0 <em>models</em></strong><small><i className="metric-dot amber-dot" />No items</small></div>
                </div>
                <div className="preview-bottom">
                  <div className="preview-invoice-card preview-low-stock"><div className="preview-card-head"><span>Reorder soon</span><small>Low stock</small></div><p className="landing-empty">No inventory records.</p></div>
                  <div className="preview-invoice-card"><div className="preview-card-head"><span>Recent invoices</span><ClipboardList size={15} /></div><p className="landing-empty">Invoices appear here after you record a bill.</p></div>
                </div>
              </div>
            </div>
            <div className="float-chip activity-chip"><span className="chip-icon chip-mint"><BarChart3 size={16} /></span><span><small>Shop activity</small><strong>Reports &amp; follow-up</strong></span></div>
          </div>
        </div>
        <div className="hero-wave" aria-hidden="true"><svg viewBox="0 0 1440 120" preserveAspectRatio="none"><path d="M0 42 C360 122 1080 122 1440 42 L1440 120 L0 120Z" /></svg></div>
      </section>

      <section className="landing-features" id="product" aria-labelledby="features-title">
        <div className="section-heading">
          <p className="eyebrow">A clearer view of the day</p>
          <h2 id="features-title">The moving parts of your shop,<br className="desktop-break" /> together in one place.</h2>
          <p>From a handset arriving at the store to a customer leaving with a bill, keep the details close at hand.</p>
        </div>
        <div className="feature-grid" id="workflow">
          <article className="feature-card feature-card-tall"><span className="feature-icon feature-icon-violet"><Smartphone size={20} /></span><span className="feature-index">01 / CATALOG</span><h3>Know what is on hand.</h3><p>Keep handset models, variants, stock levels and IMEI details easy to review.</p><div className="feature-visual inventory-visual" aria-hidden="true"><span><i className="device-mini device-dark" />Catalog models <b>0</b></span><span><i className="device-mini device-blue" />Handsets <b>0</b></span><span><i className="device-mini device-peach" />Low stock <b>0</b></span></div></article>
          <article className="feature-card"><span className="feature-icon feature-icon-peach"><ReceiptText size={20} /></span><span className="feature-index">02 / COUNTER</span><h3>Make billing clear.</h3><p>Build a bill, find a product and review invoice and payment details.</p><div className="feature-visual bill-visual" aria-hidden="true"><span>Sales recorded <b>₹0</b></span><span>Invoices <strong>0</strong></span><div className="bill-line" /></div></article>
          <article className="feature-card"><span className="feature-icon feature-icon-mint"><UsersRound size={20} /></span><span className="feature-index">03 / CUSTOMERS</span><h3>Keep the customer in view.</h3><p>Find customer contact details and follow their purchase history from the shop workspace.</p><div className="feature-visual customer-visual" aria-hidden="true"><span className="customer-avatar"><UsersRound size={14} /></span><span><b>No customer records</b><small>They appear after a bill is saved.</small></span></div></article>
          <article className="feature-card feature-card-wide"><span className="feature-icon feature-icon-blue"><BarChart3 size={20} /></span><span className="feature-index">04 / OPERATIONS</span><h3>Stay on top of store activity.</h3><p>Review stock received, sales, low-stock alerts and reports in a layout made for quick checks at the counter.</p><div className="feature-visual operations-visual" aria-hidden="true"><span><i className="operation-dot dot-green" />Stock receipts <b>0</b><small>No records yet</small></span><span><i className="operation-dot dot-orange" />Low stock <b>0</b><small>No items</small></span><span><i className="operation-dot dot-purple" />Sales reports <b>0</b><small>No sales yet</small></span></div></article>
        </div>
      </section>

      <section className="landing-cta" aria-labelledby="cta-title">
        <div className="cta-glow" aria-hidden="true" />
        <div className="cta-copy"><p className="eyebrow">Built for the mobile retail counter</p><h2 id="cta-title">A steadier shop day starts with a clearer view.</h2><p>Create an account, choose a plan and set up your shop.</p></div>
        <a href="#auth" className="landing-primary" onClick={(e) => { e.preventDefault(); setView('auth') }}>Get started <ArrowRight size={17} /></a>
      </section>
      <footer className="landing-footer"><a className="brand" href="#top"><span className="brand-mark" aria-hidden="true"><Storefront size={18} /></span><span>ShopOS</span></a><span>Built for independent mobile retailers and repair teams.</span><a href="#auth" onClick={(e) => { e.preventDefault(); setView('auth') }}>Access / Sign In <ArrowRight size={14} /></a></footer>
    </main>
  )
}

export default App
