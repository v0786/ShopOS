import type React from 'react'
import { useEffect, useMemo, useState } from 'react'
import {
  Menu,
  Search,
  Settings,
  ShoppingBag,
  Smartphone,
  UsersRound,
  X,
  ShieldCheck,
} from 'lucide-react'
import type { Organization, Store, OrgRole, Profile } from '../types/database'
import MobileShopSection, { type ShopBusinessProfile } from './MobileShopSection'
import { WorkspaceConfigurationPanel } from './WorkspaceConfigurationPanel'
import { indianStates } from './mobileShopData'
import { subscriptionService, type OrganizationSubscription } from '../features/billing/subscriptionService'
import { subscriptionPlanService } from '../features/billing/planService'
import { salesService } from '../features/billing/salesService'
import type { OrganizationBusinessSettings, PriceTaxMode } from '../types/database'
import { roleCanConfigureWorkspace } from '../features/workspace-config/types'
import type { WorkspaceConfigurationData, WorkspaceConfigurationSelection } from '../features/workspace-config/types'
import { dashboardWidgetAdapters, getDashboardWidgetIds, getNavigationItems, navigationAdapters } from '../features/workspace-config/navigation'
import type { NavigationAdapter } from '../features/workspace-config/navigation'
import { RouteStatusPage, type RouteStatus } from './RouteStatusPage'
import { readTenantJson, scopedStorageKey, writeTenantJson } from '../lib/tenantStorage'
import './workspace-config.css'
import './mobile-shop.css'

type SettingsTab = 'Profile' | 'Shop details' | 'Industry & modules'
type StaffProfile = { name: string; email: string; role: string; mobile: string; staffId: string; aadhaar: string; pan: string }
const defaultShopProfile: ShopBusinessProfile = { shopName: '', legalName: '', gstin: '', address: '', phone: '', email: '', state: '', stateCode: '', invoicePrefix: '' }
const defaultStaffProfile: StaffProfile = { name: '', email: '', role: '', mobile: '', staffId: '', aadhaar: '', pan: '' }
function readSaved<T>(key: string, fallback: T): T {
  const value = readTenantJson<T | null>(key, null)
  if (!value) return fallback
  return typeof value === 'object' && !Array.isArray(value)
    ? { ...(fallback as object), ...(value as object) } as T
    : value
}

function ProfileSettings({ profile, onSave }: { profile: StaffProfile; onSave: (value: StaffProfile) => void }) {
  return <form className="shop-settings-form" onSubmit={event => {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    onSave({ name: String(values.get('name')), email: String(values.get('email')), role: String(values.get('role')), mobile: String(values.get('mobile')), staffId: String(values.get('staffId')), aadhaar: String(values.get('aadhaar')), pan: String(values.get('pan')) })
  }} key={JSON.stringify(profile)}>
    <div className="profile-title"><span className="shop-profile-avatar">{profile.name.split(' ').map(part => part[0]).slice(0, 2).join('')}</span><div><h2>Staff profile</h2><p>Contact and staff identity details for the shop team.</p></div></div>
    <div className="shop-settings-grid">
      <label>Full name<input name="name" required defaultValue={profile.name} /></label>
      <label>Email<input name="email" type="email" required defaultValue={profile.email} /></label>
      <label>Mobile number<input name="mobile" type="tel" defaultValue={profile.mobile} placeholder="+91 mobile number" /></label>
      <label>Role<input name="role" required defaultValue={profile.role} /></label>
      <label>Staff ID <span>(optional)</span><input name="staffId" defaultValue={profile.staffId} placeholder="e.g. STAFF-004" /></label>
      <label>Aadhaar number <span>(optional)</span><input name="aadhaar" inputMode="numeric" autoComplete="off" maxLength={12} pattern="[0-9]{12}" title="Enter 12 digits or leave blank" defaultValue={profile.aadhaar} placeholder="12 digits" /></label>
      <label>PAN <span>(optional)</span><input name="pan" autoComplete="off" maxLength={10} pattern="[A-Za-z]{5}[0-9]{4}[A-Za-z]" title="Enter a valid 10-character PAN or leave blank" defaultValue={profile.pan} placeholder="ABCDE1234F" /></label>
    </div>
    <p className="shop-privacy-note">Demo profile values stay in this browser. Do not enter real Aadhaar or PAN details here.</p>
    <div className="form-actions"><button className="primary">Save profile</button></div>
  </form>
}

function ShopDetailsSettings({
  shopProfile,
  onSave,
  canManageTaxMode,
  priceTaxMode,
  taxModeSaving,
  taxModeNotice,
  taxModeError,
  onSaveTaxMode,
}: {
  shopProfile: ShopBusinessProfile
  onSave: (value: ShopBusinessProfile) => void
  canManageTaxMode?: boolean
  priceTaxMode?: PriceTaxMode | null
  taxModeSaving?: boolean
  taxModeNotice?: string
  taxModeError?: string
  onSaveTaxMode?: (mode: PriceTaxMode) => Promise<void>
}) {
  const [logoUrl, setLogoUrl] = useState(shopProfile.logoUrl || '')
  const [logoError, setLogoError] = useState('')
  return <form className="shop-settings-form" onSubmit={event => {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    const stateCode = String(values.get('stateCode'))
    onSave({ shopName: String(values.get('shopName')), legalName: String(values.get('legalName')), gstin: String(values.get('gstin')).trim().toUpperCase(), address: String(values.get('address')), phone: String(values.get('phone')), email: String(values.get('email')), state: indianStates.find(([, code]) => code === stateCode)?.[0] || '', stateCode, invoicePrefix: String(values.get('invoicePrefix')).trim().toUpperCase() || 'MS', logoUrl })
  }} key={JSON.stringify(shopProfile)}>
    <div className="profile-title"><span className="shop-profile-avatar"><ShoppingBag size={20} /></span><div><h2>Shop details</h2><p>These details appear on printed sales receipts and invoices.</p></div></div>
    {canManageTaxMode && onSaveTaxMode && <div className="shop-tax-mode-box">
      <strong>Server GST pricing basis (`price_tax_mode`)</strong>
      <p>Choose whether product selling prices already include GST (inclusive) or add GST on top (exclusive). Required before completing a GST invoice.</p>
      <div className="shop-tax-mode-actions">
        <button type="button" className={priceTaxMode === 'exclusive' ? 'primary' : 'outline'} disabled={taxModeSaving} onClick={() => void onSaveTaxMode('exclusive')}>Tax-exclusive (price + GST)</button>
        <button type="button" className={priceTaxMode === 'inclusive' ? 'primary' : 'outline'} disabled={taxModeSaving} onClick={() => void onSaveTaxMode('inclusive')}>Tax-inclusive (MRP includes GST)</button>
      </div>
      {!priceTaxMode && <small className="shop-privacy-note">Currently unset. GST checkout is blocked until an owner or admin selects one.</small>}
      {taxModeNotice && <p className="shop-privacy-note" role="status">{taxModeNotice}</p>}
      {taxModeError && <p className="shop-form-error" role="alert">{taxModeError}</p>}
    </div>}
    <div className="shop-settings-grid">
      <label className="full">Shop logo<input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={event => {
        const file = event.currentTarget.files?.[0]
        setLogoError('')
        if (!file) return
        if (file.size > 1024 * 1024) { setLogoError('Choose an image smaller than 1 MB.'); event.currentTarget.value = ''; return }
        const reader = new FileReader()
        reader.onload = () => setLogoUrl(String(reader.result || ''))
        reader.onerror = () => setLogoError('This image could not be loaded.')
        reader.readAsDataURL(file)
      }} />{logoUrl && <img src={logoUrl} alt="Shop logo preview" style={{ width: 76, height: 76, objectFit: 'contain', borderRadius: 12, background: '#fff', padding: 6 }} />}{logoUrl && <button type="button" className="text-button" onClick={() => setLogoUrl('')}>Remove logo</button>}{logoError && <span role="alert">{logoError}</span>}</label>
      <label>Shop display name<input name="shopName" required defaultValue={shopProfile.shopName} /></label>
      <label>Registered legal name<input name="legalName" defaultValue={shopProfile.legalName} placeholder="As shown on GST registration" /></label>
      <label>GSTIN <span>(leave blank if unregistered)</span><input name="gstin" autoComplete="off" maxLength={15} pattern="[0-9]{2}[A-Za-z0-9]{13}" title="Enter a 15-character GSTIN or leave blank" defaultValue={shopProfile.gstin} placeholder="15-character GSTIN" /></label>
      <label>Invoice number prefix<input name="invoicePrefix" maxLength={8} defaultValue={shopProfile.invoicePrefix} placeholder="MS" /></label>
      <label className="full">Registered business address<textarea name="address" rows={3} defaultValue={shopProfile.address} placeholder="Building, street, city, PIN code" /></label>
      <label>Business phone<input name="phone" type="tel" defaultValue={shopProfile.phone} /></label>
      <label>Business email<input name="email" type="email" defaultValue={shopProfile.email} /></label>
      <label>State of registration<select name="stateCode" defaultValue={shopProfile.stateCode}><option value="">Choose state</option>{indianStates.map(([name, code]) => <option key={code} value={code}>{name} ({code})</option>)}</select></label>
    </div>
    <p className="shop-privacy-note">Details stay in this browser. Verify your registered business details and tax treatment before issuing a real invoice.</p>
    <div className="form-actions"><button className="primary">Save shop details</button></div>
  </form>
}

export interface DashboardProps {
  userProfile?: Profile | null
  displayName?: string
  userRole?: OrgRole
  userId?: string
  organizations: Organization[]
  activeOrganization: Organization | null
  stores: Store[]
  activeStore: Store | null
  workspaceConfigurationState?:
    | { status: 'idle' | 'loading' }
    | { status: 'error'; message: string }
    | { status: 'ready'; data: WorkspaceConfigurationData }
  navigationAdapterRegistry?: readonly NavigationAdapter[]
  onSaveWorkspaceConfiguration?: (selection: WorkspaceConfigurationSelection) => Promise<void>
  onRetryWorkspaceConfiguration?: () => void
  onSelectOrganization: (orgId: string) => void
  onSelectStore: (storeId: string) => void
  onOpenBilling?: () => void
  onOpenPlatformBilling?: () => void
  onSignOut?: () => void | Promise<void>
  onReturnToSetup?: () => void
}

function resolveRouteStatus(
  hash: string,
  visibleSections: ReturnType<typeof getNavigationItems>,
  workspace: WorkspaceConfigurationData | undefined,
  role: OrgRole,
  adapters: readonly NavigationAdapter[],
): RouteStatus | null {
  if (!hash || visibleSections.some(section => section.hash === hash)) return null

  const adapter = adapters.find(candidate => candidate.hash === hash)
  if (!adapter) return 'not-found'

  if (workspace) {
    const module = workspace.registry.modules.find(candidate => candidate.module_id === adapter.moduleId)
    const enabled = workspace.configuration.enabled_module_ids.includes(adapter.moduleId)
    const inIndustry = workspace.registry.industryModules.some(item =>
      item.industry_id === workspace.configuration.industry_id && item.module_id === adapter.moduleId)
    if (!module || !enabled || !inIndustry || module.lifecycle === 'planned') return 'not-found'
    if (workspace.entitled_module_ids && !workspace.entitled_module_ids.includes(adapter.moduleId)) return 'forbidden'
    return module.required_roles.length && !module.required_roles.includes(role) ? 'forbidden' : 'not-found'
  }

  return adapter.legacy.requiredRoles?.length && !adapter.legacy.requiredRoles.includes(role)
    ? 'forbidden'
    : 'not-found'
}

export const Dashboard: React.FC<DashboardProps> = ({ userProfile, displayName, userRole = 'owner', userId, organizations, activeOrganization, stores, activeStore, workspaceConfigurationState, navigationAdapterRegistry = navigationAdapters, onSaveWorkspaceConfiguration, onRetryWorkspaceConfiguration, onSelectOrganization, onSelectStore, onOpenBilling, onOpenPlatformBilling, onSignOut, onReturnToSetup }) => {
  const useLegacyNavigation = workspaceConfigurationState === undefined
  const workspace = workspaceConfigurationState?.status === 'ready' ? workspaceConfigurationState.data : undefined
  const visibleSections = useMemo(
    () => getNavigationItems(workspace, userRole, useLegacyNavigation, navigationAdapterRegistry),
    [workspace, userRole, useLegacyNavigation, navigationAdapterRegistry],
  )
  const primarySections = visibleSections.filter(section => section.group === 'primary')
  const generalSections = visibleSections.filter(section => !primarySections.includes(section))
  const enabledModuleIds = new Set(workspace?.configuration.enabled_module_ids || navigationAdapterRegistry.map(adapter => adapter.moduleId))
  const enabledWidgetIds = new Set(workspace
    ? getDashboardWidgetIds(workspace)
    : useLegacyNavigation ? dashboardWidgetAdapters : [])
  const canManageConfiguration = roleCanConfigureWorkspace(userRole) && enabledModuleIds.has('core.workspace_configuration')
  const [requestedHash, setRequestedHash] = useState(() => window.location.hash.slice(1))
  const resolvedRouteStatus = resolveRouteStatus(requestedHash, visibleSections, workspace, userRole, navigationAdapterRegistry)
  const dashboardNavigation = visibleSections.find(item => item.moduleId === 'core.dashboard')
  // Deep links to disabled, unknown, or out-of-industry modules must not strand the
  // user on an error screen: fall back to the dashboard and rewrite the hash.
  const dashboardFallback = resolvedRouteStatus === 'not-found' && Boolean(dashboardNavigation)
  const routeStatus = dashboardFallback ? null : resolvedRouteStatus
  const selectedNavigation = visibleSections.find(item => item.hash === requestedHash)
    || visibleSections.find(item => item.moduleId === 'core.dashboard')
  const selectedModuleId = selectedNavigation?.moduleId || 'core.dashboard'
  const selectedScreen = selectedNavigation?.screen || { kind: 'dashboard' as const }
  const section = selectedScreen.kind === 'retail'
    ? selectedScreen.section
    : selectedScreen.kind === 'settings' ? 'Settings'
      : selectedScreen.kind === 'help' ? 'Help'
        : selectedScreen.kind === 'custom' ? selectedNavigation?.name || 'Module'
          : 'Dashboard'
  const [search, setSearch] = useState('')
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('Profile')
  const organizationId = activeOrganization?.id ?? ''
  const shopProfileKey = organizationId ? scopedStorageKey('shopos-shop-profile', organizationId) : ''
  const staffProfileKey = organizationId && userId ? scopedStorageKey('shopos-staff-profile', organizationId, userId) : ''
  const [shopProfile, setShopProfile] = useState<ShopBusinessProfile>(defaultShopProfile)
  const [staffProfile, setStaffProfile] = useState<StaffProfile>(defaultStaffProfile)
  const [subscription, setSubscription] = useState<OrganizationSubscription | null>(null)
  const [isPlatformAdmin, setIsPlatformAdmin] = useState(false)
  const [businessSettings, setBusinessSettings] = useState<OrganizationBusinessSettings | null>(null)
  const [taxModeSaving, setTaxModeSaving] = useState(false)
  const [taxModeNotice, setTaxModeNotice] = useState('')
  const [taxModeError, setTaxModeError] = useState('')

  useEffect(() => {
    let active = true
    void subscriptionPlanService.isPlatformAdmin().then(value => { if (active) setIsPlatformAdmin(value) }).catch(() => { if (active) setIsPlatformAdmin(false) })
    return () => { active = false }
  }, [userId])

  // Reload browser profiles when the active workspace or user changes so one tenant's
  // details are never written into another tenant's storage keys.
  useEffect(() => {
    setShopProfile(shopProfileKey ? readSaved(shopProfileKey, defaultShopProfile) : defaultShopProfile)
  }, [shopProfileKey])
  useEffect(() => {
    setStaffProfile(staffProfileKey ? readSaved(staffProfileKey, defaultStaffProfile) : defaultStaffProfile)
  }, [staffProfileKey])

  useEffect(() => {
    if (!canManageConfiguration && settingsTab === 'Industry & modules') setSettingsTab('Profile')
  }, [canManageConfiguration, settingsTab])

  useEffect(() => {
    let active = true
    if (!activeOrganization?.id) { setSubscription(null); setBusinessSettings(null); return }
    void subscriptionService.getForOrganization(activeOrganization.id)
      .then(value => { if (active) setSubscription(value) })
      .catch(() => { if (active) setSubscription(null) })
    void salesService.getBusinessSettings(activeOrganization.id)
      .then(value => { if (active) setBusinessSettings(value) })
      .catch(() => { if (active) setBusinessSettings(null) })
    return () => { active = false }
  }, [activeOrganization?.id])

  const handleSaveTaxMode = async (mode: PriceTaxMode) => {
    if (!activeOrganization?.id) return
    setTaxModeSaving(true)
    setTaxModeNotice('')
    setTaxModeError('')
    try {
      const updated = await salesService.updateTaxMode(activeOrganization.id, mode)
      setBusinessSettings(updated)
      setTaxModeNotice(`Workspace GST pricing set to ${mode}.`)
    } catch (cause) {
      setTaxModeError(cause instanceof Error ? cause.message : 'Could not update GST pricing mode.')
    } finally {
      setTaxModeSaving(false)
    }
  }

  useEffect(() => {
    const sync = () => {
      setRequestedHash(window.location.hash.slice(1))
    }
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])

  useEffect(() => {
    if (!dashboardFallback || !dashboardNavigation) return
    setRequestedHash(dashboardNavigation.hash)
    window.location.hash = dashboardNavigation.hash
  }, [dashboardFallback, dashboardNavigation])

  const navigate = (next: string) => {
    const target = visibleSections.find(item => item.name === next || item.screen.kind === 'retail' && item.screen.section === next)
    if (!target) return
    setRequestedHash(target.hash)
    setSearch('')
    setMobileNavOpen(false)
    window.location.hash = target.hash
  }
  const saveShopProfile = (value: ShopBusinessProfile) => {
    setShopProfile(value)
    if (shopProfileKey) writeTenantJson(shopProfileKey, value)
  }
  const saveStaffProfile = (value: StaffProfile) => {
    setStaffProfile(value)
    if (staffProfileKey) writeTenantJson(staffProfileKey, value)
  }
  const selectedDescription = section === 'Dashboard' && workspace
    ? `${workspace.registry.industries.find(industry => industry.industry_id === workspace.configuration.industry_id)?.name || 'Business'} workspace overview.`
    : selectedNavigation?.description || ''
  const greetingName = displayName || userProfile?.full_name || staffProfile.name || 'there'
  const headingTitle = routeStatus === 'forbidden' ? 'Access denied' : routeStatus === 'not-found' ? 'Page not found' : section === 'Dashboard' ? `Welcome, ${greetingName}` : section
  const headingEyebrow = routeStatus ? `SHOPOS · ${routeStatus === 'forbidden' ? 'ACCESS DENIED' : 'NOT FOUND'}` : section === 'Dashboard' ? `${activeStore?.name || 'ACTIVE STORE'} · ${activeStore?.code || '—'}`.toUpperCase() : `SHOPOS · ${section.toUpperCase()}`
  const headingDescription = routeStatus ? 'Return to your workspace dashboard to continue.' : section === 'Dashboard' ? `${activeOrganization?.name || 'Your ShopOS workspace'} · ${selectedDescription}` : selectedDescription

  if (workspaceConfigurationState?.status === 'loading') {
    return <main className="workspace-config-status" role="status">Loading workspace configuration…</main>
  }

  if (workspaceConfigurationState?.status === 'error') {
    return <main className="workspace-config-status">
      <section className="card" role="alert">
        <h1>Workspace configuration unavailable</h1>
        <p>{workspaceConfigurationState.message}</p>
        <p>Apply the Phase 2 configuration migration to this Supabase project, then retry.</p>
        <button className="primary" type="button" onClick={onRetryWorkspaceConfiguration}>Retry</button>
      </section>
    </main>
  }

  return <div className="shopos-app">
    <a className="shopos-skip" href="#shopos-content">Skip to content</a>
    <aside className={`shopos-sidebar ${mobileNavOpen ? 'open' : ''}`} id="workspace-navigation" aria-label="Shop navigation">
      <a className="shopos-brand" href="#dashboard" onClick={() => navigate('Dashboard')}><span className="shopos-brand-mark">{shopProfile.logoUrl ? <img src={shopProfile.logoUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain', borderRadius: 9 }} /> : <Smartphone size={21} />}</span><span>{shopProfile.shopName || activeOrganization?.name || 'ShopOS'}<small>ShopOS</small></span></a>
      <div className="shopos-nav-label">MENU</div>
      <nav aria-label="Primary navigation">{primarySections.map(({ moduleId, name, icon: Icon }) => <button type="button" key={moduleId} className={selectedModuleId === moduleId ? 'active' : ''} aria-current={selectedModuleId === moduleId ? 'page' : undefined} onClick={() => navigate(name)}><Icon size={19} />{name}</button>)}</nav>
      <div className="shopos-nav-label general-label">GENERAL</div>
      <nav aria-label="General navigation">{generalSections.map(({ moduleId, name, icon: Icon }) => <button type="button" key={moduleId} className={selectedModuleId === moduleId ? 'active' : ''} aria-current={selectedModuleId === moduleId ? 'page' : undefined} onClick={() => navigate(name)}><Icon size={19} />{name}</button>)}</nav>
      <div className="shopos-sidebar-store"><span>ACTIVE STORE</span><strong>{activeStore?.name || 'No store assigned'}</strong><small>{activeOrganization?.name} · {activeStore?.code || '—'}</small></div>
    </aside>
    {mobileNavOpen && <button className="shopos-nav-backdrop" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)} />}
    <div className="shopos-workspace-body">
      <header className="shopos-topbar">
        <button type="button" className="shopos-menu-button" aria-label={mobileNavOpen ? 'Close menu' : 'Open menu'} onClick={() => setMobileNavOpen(value => !value)}>{mobileNavOpen ? <X size={21} /> : <Menu size={21} />}</button>
        <label className="shopos-global-search"><Search size={18} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder={section === 'Billing' ? 'Search products, brand or IMEI' : 'Search products, IMEI or customers'} aria-label="Search products, IMEI or customers" /></label>
        <div className="shopos-topbar-controls">
          <label className="shopos-select-label"><span className="sr-only">Active Organization</span><select aria-label="Active Organization" value={activeOrganization?.id || ''} onChange={event => onSelectOrganization(event.target.value)}>{organizations.map(org => <option key={org.id} value={org.id}>{org.name}</option>)}</select></label>
          <label className="shopos-select-label"><span className="sr-only">Active Store</span><select aria-label="Active Store" value={activeStore?.id || ''} onChange={event => onSelectStore(event.target.value)}>{stores.map(store => <option key={store.id} value={store.id}>{store.name} ({store.code})</option>)}</select></label>
          {onOpenBilling && <button type="button" className="shopos-signout" onClick={onOpenBilling}>Subscription</button>}
          {isPlatformAdmin && onOpenPlatformBilling && <button type="button" className="shopos-signout" onClick={onOpenPlatformBilling}><ShieldCheck size={15} /> Platform billing</button>}
          <button type="button" className="shopos-user" onClick={() => { setSettingsTab('Profile'); navigate('Settings') }} aria-label="Open staff profile"><span>{greetingName.split(' ').map(part => part[0]).slice(0, 2).join('')}</span><strong>{greetingName}<small>{userRole}</small></strong></button>
          {onSignOut && <button type="button" className="shopos-signout" onClick={() => void onSignOut()}>Sign out</button>}
        </div>
      </header>
      <main id="shopos-content" className="shopos-main">
        {routeStatus ? <RouteStatusPage
          status={routeStatus}
          reason={routeStatus === 'forbidden'
            ? 'Your account is signed in, but this role or subscription does not permit access to the page in the selected workspace.'
            : 'The link may be incorrect or this page is not enabled for the selected workspace.'}
          onGoToDashboard={() => navigate('Dashboard')}
        /> : <>
        {subscription && <div className={`shop-trial-banner ${subscription.status === 'active' ? 'paid' : ''}`} role="status">
          {subscription.status === 'active'
            ? `Plan active through ${new Date(subscription.paid_through || '').toLocaleDateString('en-IN')}.`
            : subscription.status === 'pending_review'
              ? 'Payment submitted. Your access will be activated after confirmation.'
              : (() => { const daysLeft = Math.max(0, Math.ceil((new Date(subscription.trial_ends_at).getTime() - Date.now()) / 86400000)); return daysLeft ? `Free trial · ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} remaining` : 'Your free trial has ended. Choose a plan to continue using ShopOS.' })()}
        </div>}
        <div className="shopos-page-heading"><div><span>{headingEyebrow}</span><h1 id="welcome-heading">{headingTitle}</h1><p>{headingDescription}</p></div></div>
        {activeOrganization && (selectedScreen.kind === 'dashboard' || selectedScreen.kind === 'retail') && <MobileShopSection key={`${activeOrganization.id}:${activeStore?.id || ''}`} section={selectedScreen.kind === 'dashboard' ? 'Dashboard' : selectedScreen.section} organizationId={activeOrganization.id} storeId={activeStore?.id || ''} onNavigate={navigate} searchText={search} onSearchChange={setSearch} shopProfile={shopProfile} serverSettings={businessSettings} dashboardWidgetIds={[...enabledWidgetIds]} enabledModuleIds={[...enabledModuleIds]} canManageProducts={userRole === 'owner' || userRole === 'admin'} />}
        {activeOrganization && selectedScreen.kind === 'custom' && <selectedScreen.component organizationId={activeOrganization.id} storeId={activeStore?.id || ''} role={userRole} />}
        {selectedScreen.kind === 'settings' && <div className="shop-settings-layout"><div className="card shop-settings-nav" role="tablist" aria-label="Settings sections"><button role="tab" aria-selected={settingsTab === 'Profile'} className={settingsTab === 'Profile' ? 'selected' : ''} onClick={() => setSettingsTab('Profile')}><UsersRound size={18} />Staff profile</button><button role="tab" aria-selected={settingsTab === 'Shop details'} className={settingsTab === 'Shop details' ? 'selected' : ''} onClick={() => setSettingsTab('Shop details')}><ShoppingBag size={18} />Shop details</button>{canManageConfiguration && <button role="tab" aria-selected={settingsTab === 'Industry & modules'} className={settingsTab === 'Industry & modules' ? 'selected' : ''} onClick={() => setSettingsTab('Industry & modules')}><Settings size={18} />Industry &amp; modules</button>}</div><article className="card shop-settings-content">{settingsTab === 'Profile' ? <ProfileSettings profile={staffProfile} onSave={saveStaffProfile} /> : settingsTab === 'Shop details' ? <ShopDetailsSettings shopProfile={shopProfile} onSave={saveShopProfile} canManageTaxMode={userRole === 'owner' || userRole === 'admin'} priceTaxMode={businessSettings?.price_tax_mode ?? null} taxModeSaving={taxModeSaving} taxModeNotice={taxModeNotice} taxModeError={taxModeError} onSaveTaxMode={handleSaveTaxMode} /> : workspace && onSaveWorkspaceConfiguration ? <WorkspaceConfigurationPanel registry={workspace.registry} configuration={workspace.configuration} entitledModuleIds={workspace.entitled_module_ids} onSave={onSaveWorkspaceConfiguration} /> : <p className="shop-empty">Workspace configuration is not available.</p>}</article></div>}
        {selectedScreen.kind === 'help' && <div className="shop-help-layout"><article className="card"><h2>Shop help and quick guides</h2><p>Get started with phones, stock, billing and customer care.</p>{[
          ['How do I add a phone to inventory?', 'Open Inventory and record brand, model, storage, color, purchase cost and IMEI.'],
          ['How do I receive a supplier delivery?', 'Open Stock In, enter the purchase reference and supplier, then check the device and IMEI.'],
          ['How do I complete a customer bill?', 'Open Billing, add products, enter customer details and select a payment method. Payments are not processed in this workspace.'],
          ['Where is shop data saved?', 'Sales, stock, invoices and partner details entered here are saved in this browser. They are not synced to another device.'],
        ].map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</article><article className="card shop-help-shortcuts"><h2>Shop shortcuts</h2><p>Use Inventory, Stock In, Stock Out, Billing, Invoices, Customers and Reports to manage daily shop work.</p><button type="button" className="primary" onClick={() => navigate('Dashboard')}>Back to shop overview</button></article></div>}
        {section === 'Dashboard' && enabledWidgetIds.has('core.organization_summary') && <section className="card shop-branches" aria-labelledby="stores-heading"><div className="card-heading"><h2 id="stores-heading">Business locations ({stores.length})</h2><span>{userRole}</span></div><div className="shop-branches-grid">{stores.map(store => <article className={store.id === activeStore?.id ? 'active' : ''} key={store.id}><span className="shop-branch-icon"><Smartphone size={18} /></span><div><strong>{store.name}</strong><small>{store.code} · {store.address || 'Address not set'}</small></div>{store.id !== activeStore?.id && <button className="shop-table-action" onClick={() => onSelectStore(store.id)}>Switch store</button>}</article>)}</div></section>}
        </>}
      </main>
      <footer className="shopos-footer">ShopOS · Phone sales, stock and service in one place{onReturnToSetup && <button onClick={onReturnToSetup}>Project setup</button>}</footer>
    </div>
  </div>
}
