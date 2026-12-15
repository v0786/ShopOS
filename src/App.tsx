import { useCallback, useEffect, useState } from 'react'
import './App.css'
import { Dashboard } from './components/Dashboard'
import { AuthScreen } from './components/AuthScreen'
import type { Organization, Store, OrgRole, OrganizationMembership } from './types/database'
import { authService } from './features/auth/authService'
import { organizationService } from './features/organizations/organizationService'
import { configurationService } from './features/workspace-config/configurationService'
import type { WorkspaceConfigurationData, WorkspaceConfigurationSelection } from './features/workspace-config/types'
import { ShopOnboarding } from './components/ShopOnboarding'
import { ShopOSLanding } from './components/ShopOSLanding'
import { storeService } from './features/stores/storeService'
import { clearTenantStorage, scopedStorageKey, writeTenantJson } from './lib/tenantStorage'
import { PricingPage } from './components/PricingPage'
import { WorkspaceBilling } from './components/WorkspaceBilling'

export interface AppProps {
  initialView?: 'setup' | 'dashboard' | 'auth' | 'onboarding'
}

function getUserDisplayName(user: { email?: string; user_metadata?: Record<string, unknown> } | null): string {
  const metadataName = user?.user_metadata?.full_name || user?.user_metadata?.name
  return typeof metadataName === 'string' && metadataName.trim()
    ? metadataName.trim()
    : user?.email?.split('@')[0] || 'there'
}

function isVerifiedEmail(user: { email_confirmed_at?: string; confirmed_at?: string; user_metadata?: Record<string, unknown> } | null): boolean {
  return Boolean(user?.email_confirmed_at || user?.confirmed_at || user?.user_metadata?.email_verified === true)
}

function App({ initialView = 'setup' }: AppProps) {
  const emailVerificationRedirect = new URLSearchParams(window.location.search).get('email_verified') === '1'
  const queryAtStart = new URLSearchParams(window.location.search)
  const hashAtStart = new URLSearchParams(window.location.hash.replace(/^#/, ''))
  const authCallbackAtStart = queryAtStart.has('code') || hashAtStart.has('access_token')
  const [view, setView] = useState<'setup' | 'dashboard' | 'auth' | 'onboarding' | 'pricing' | 'workspace-billing' | 'checking-account' | 'account-check-error'>(emailVerificationRedirect ? 'auth' : authCallbackAtStart ? 'checking-account' : initialView)

  const [currentUserId, setCurrentUserId] = useState('')
  const [currentUserName, setCurrentUserName] = useState('')
  const [authStatusMessage, setAuthStatusMessage] = useState('')
  const [accountCheckError, setAccountCheckError] = useState('')
  const [organizations, setOrganizations] = useState<Organization[]>([])
  const [memberships, setMemberships] = useState<OrganizationMembership[]>([])
  const [storesByOrganization, setStoresByOrganization] = useState<Record<string, Store[]>>({})
  const [activeOrgId, setActiveOrgId] = useState<string>('')
  const [activeStoreId, setActiveStoreId] = useState<string>('')
  const [role, setRole] = useState<OrgRole>('owner')
  const [socialOnboardingPending, setSocialOnboardingPending] = useState(false)
  const [missingStoreSetupPending, setMissingStoreSetupPending] = useState(false)
  const [onboardingNeedsSubscription, setOnboardingNeedsSubscription] = useState(false)
  const [passwordRecoveryMode, setPasswordRecoveryMode] = useState(false)
  const [emailVerified, setEmailVerified] = useState(emailVerificationRedirect)
  const [workspaceConfigurationState, setWorkspaceConfigurationState] = useState<
    | { status: 'idle' | 'loading' }
    | { status: 'error'; message: string }
    | { status: 'ready'; data: WorkspaceConfigurationData }
  >({ status: 'idle' })
  const [configurationReload, setConfigurationReload] = useState(0)

  const hydrateWorkspace = useCallback(async (): Promise<boolean> => {
    const [user, myOrganizations, myMemberships] = await Promise.all([
      authService.getCurrentUser(),
      organizationService.getMyOrganizations(),
      organizationService.getMyMemberships(),
    ])
    if (!user) {
      setAuthStatusMessage('Your sign-in could not be verified. Please sign in again.')
      setView('auth')
      return false
    }
    if (!isVerifiedEmail(user)) {
      setAuthStatusMessage('Please verify your email before opening your ShopOS workspace.')
      setView('auth')
      return false
    }
    if (authCallbackAtStart) {
      const callbackUrl = new URL(window.location.href)
      callbackUrl.searchParams.delete('code')
      window.history.replaceState(null, '', `${callbackUrl.pathname}${callbackUrl.search}`)
    }
    setAuthStatusMessage('')
    setCurrentUserId(user.id)
    setCurrentUserName(getUserDisplayName(user))
    const activeMemberships = myMemberships.filter(membership => membership.status === 'active')
    const roleByOrganization = Object.fromEntries(activeMemberships.map(membership => [membership.organization_id, membership.role]))
    const accessibleOrganizations = myOrganizations.filter(organization => Boolean(roleByOrganization[organization.id]))

    setOrganizations(accessibleOrganizations)
    setMemberships(activeMemberships)
    setStoresByOrganization({})

    if (!accessibleOrganizations.length) {
      setActiveOrgId('')
      setActiveStoreId('')
      setSocialOnboardingPending(true)
      setMissingStoreSetupPending(false)
      setOnboardingNeedsSubscription(true)
      setView('onboarding')
      return false
    }

    const storeEntries = await Promise.all(accessibleOrganizations.map(async organization => [
      organization.id,
      await storeService.getStoresForOrganization(organization.id),
    ] as const))
    const nextStoresByOrganization = Object.fromEntries(storeEntries)
    setStoresByOrganization(nextStoresByOrganization)
    const firstOrganization = accessibleOrganizations.find(organization => (nextStoresByOrganization[organization.id] || []).length > 0)
    if (!firstOrganization) {
      const setupOrganization = accessibleOrganizations[0]
      setActiveOrgId(setupOrganization.id)
      setActiveStoreId('')
      setRole(roleByOrganization[setupOrganization.id])
      setSocialOnboardingPending(false)
      setMissingStoreSetupPending(true)
      setOnboardingNeedsSubscription(true)
      setView('onboarding')
      return false
    }
    const firstStore = nextStoresByOrganization[firstOrganization.id]?.[0]

    setActiveOrgId(firstOrganization.id)
    setActiveStoreId(firstStore?.id || '')
    setRole(roleByOrganization[firstOrganization.id])
    setSocialOnboardingPending(false)
    setMissingStoreSetupPending(false)
    setOnboardingNeedsSubscription(false)
    setView('dashboard')
    return true
  }, [authCallbackAtStart])

  const checkAndRouteWorkspace = useCallback(async () => {
    setView('checking-account')
    setAccountCheckError('')
    try {
      await hydrateWorkspace()
    } catch {
      setAccountCheckError('ShopOS could not verify whether a store is registered to this account. Check your connection and retry the workspace check.')
      setView('account-check-error')
    }
  }, [hydrateWorkspace])

  useEffect(() => {
    let active = true
    let workspaceRoutingStarted = false
    if (emailVerificationRedirect) return () => { active = false }
    const routeToWorkspace = () => {
      if (workspaceRoutingStarted) return
      workspaceRoutingStarted = true
      if (active) void checkAndRouteWorkspace()
    }
    if (window.location.hash.includes('type=recovery')) {
      setPasswordRecoveryMode(true)
      setView('auth')
    }
    const subscription = authService.onAuthStateChange((event, session) => {
      if (!active) return
      if (event === 'SIGNED_OUT') {
        workspaceRoutingStarted = false
        return
      }
      if (event === 'PASSWORD_RECOVERY') {
        setPasswordRecoveryMode(true)
        setView('auth')
      }
      if (event === 'SIGNED_IN' && session) {
        routeToWorkspace()
      }
    })
    void authService.getSession()
      .then(session => {
        if (!active) return
        if (!session) {
          if (authCallbackAtStart) {
            setAuthStatusMessage('Google sign-in did not finish. Please try again.')
            setView('auth')
          }
          return
        }
        if (window.location.hash.includes('type=recovery')) {
          setPasswordRecoveryMode(true)
          setView('auth')
          return
        }
        routeToWorkspace()
      })
      .catch(() => {
        if (active && authCallbackAtStart) {
          setAuthStatusMessage('Google sign-in did not finish. Please try again.')
          setView('auth')
        }
      })
    return () => { active = false; subscription.unsubscribe() }
  }, [emailVerificationRedirect, authCallbackAtStart, checkAndRouteWorkspace])

  useEffect(() => {
    if (view !== 'dashboard' || !activeOrgId) {
      setWorkspaceConfigurationState({ status: 'idle' })
      return
    }
    let active = true
    setWorkspaceConfigurationState({ status: 'loading' })
    void configurationService.loadForOrganization(activeOrgId)
      .then(data => {
        if (active) setWorkspaceConfigurationState({ status: 'ready', data })
      })
      .catch(error => {
        if (active) setWorkspaceConfigurationState({
          status: 'error',
          message: error instanceof Error ? error.message : 'Workspace configuration could not be loaded.',
        })
      })
    return () => { active = false }
  }, [view, activeOrgId, configurationReload])

  const activeOrg = organizations.find((o) => o.id === activeOrgId)
  const currentOrgStores = storesByOrganization[activeOrgId] || []
  const activeStore = currentOrgStores.find((s) => s.id === activeStoreId) || currentOrgStores[0]

  const handleSelectOrg = (orgId: string) => {
    setActiveOrgId(orgId)
    setRole(memberships.find(membership => membership.organization_id === orgId)?.role || 'staff')
    setActiveStoreId(storesByOrganization[orgId]?.[0]?.id || '')
  }

  const handleSelectStore = (storeId: string) => {
    setActiveStoreId(storeId)
  }

  const handleSignIn = async (email: string, pass: string) => {
    setAuthStatusMessage('')
    await authService.signIn(email, pass)
    const user = await authService.getCurrentUser()
    if (user) {
      const name = getUserDisplayName(user)
      setCurrentUserName(name)
      await authService.ensureProfile(user.id, name, String(user.user_metadata?.phone || '') || undefined)
    }
  }

  const handleEmailVerifiedContinue = async () => {
    const session = await authService.getSession()
    const url = new URL(window.location.href)
    url.searchParams.delete('email_verified')
    url.searchParams.delete('code')
    window.history.replaceState(null, '', `${url.pathname}${url.search}`)
    if (session) {
      const user = session.user
      const name = getUserDisplayName(user)
      setCurrentUserName(name)
      await authService.ensureProfile(user.id, name, String(user.user_metadata?.phone || '') || undefined)
      await hydrateWorkspace()
    } else {
      setEmailVerified(false)
      setView('auth')
    }
    setEmailVerified(false)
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

    // Supabase returns a user without a session when email confirmation is required.
    // Defer all organization writes until the user has authenticated.
    if (!signUp.session) return 'confirmation_pending'
    if (!signUp.user) throw new Error('Supabase did not return the new account. Please retry sign-in.')
    setCurrentUserName(getUserDisplayName(signUp.user))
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

    setOrganizations([newOrg])
    setMemberships([])
    setStoresByOrganization({ [newOrg.id]: [newStore] })
    setActiveOrgId(newOrg.id)
    setActiveStoreId(newStore.id)
    setRole('owner')
    setCurrentUserId(signUp.user.id)
    setCurrentUserName(getUserDisplayName(signUp.user))
    setOnboardingNeedsSubscription(true)
    setView('onboarding')
    return 'workspace_ready'
  }

  const handleShopOnboardingComplete = async (
    profile: { shopName: string; legalName: string; gstin: string; address: string; phone: string; email: string; state: string; stateCode: string; invoicePrefix: string; ownerPhone: string; businessType: string; discoverySource: string; city: string; pincode: string; firstStoreName?: string; firstStoreCode?: string; gstRegistered: boolean; paymentMethods: string[] },
    selection: WorkspaceConfigurationSelection,
  ) => {
    const openSubscriptionAfterSetup = onboardingNeedsSubscription
    let targetOrganizationId = activeOrgId
    let targetStoreId = activeStoreId || storesByOrganization[activeOrgId]?.[0]?.id || ''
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
      setOrganizations([newOrg])
      setStoresByOrganization({ [newOrg.id]: [newStore] })
      setActiveOrgId(newOrg.id)
      setActiveStoreId(newStore.id)
      targetStoreId = newStore.id
      setRole('owner')
      setSocialOnboardingPending(false)
      targetOrganizationId = newOrg.id
    }
    if (missingStoreSetupPending && targetOrganizationId) {
      const store = await storeService.createStore(
        targetOrganizationId,
        profile.firstStoreName || `${profile.shopName} Main Store`,
        profile.firstStoreCode || 'MAIN',
        [profile.address, profile.city, profile.pincode].filter(Boolean).join(', '),
        profile.ownerPhone || profile.phone,
      )
      targetStoreId = store.id
      setStoresByOrganization(current => ({ ...current, [targetOrganizationId]: [...(current[targetOrganizationId] || []), store] }))
      setActiveStoreId(store.id)
      setMissingStoreSetupPending(false)
    }
    if (targetOrganizationId) {
      if (!targetStoreId) throw new Error('Your first branch could not be found. Refresh and try again.')
      const currentConfiguration = await configurationService.getForOrganization(targetOrganizationId)
      await configurationService.update(targetOrganizationId, selection, currentConfiguration.revision)
      await organizationService.completeBusinessOnboarding({
        organizationId: targetOrganizationId,
        storeId: targetStoreId,
        shopName: profile.shopName,
        legalName: profile.legalName,
        email: profile.email,
        phone: profile.ownerPhone || profile.phone,
        gstin: profile.gstin,
        address: profile.address,
        city: profile.city,
        pincode: profile.pincode,
        state: profile.state,
        stateCode: profile.stateCode,
        invoicePrefix: profile.invoicePrefix,
        gstRegistered: profile.gstRegistered,
        paymentMethods: profile.paymentMethods,
        discoverySource: profile.discoverySource,
      })
      writeTenantJson(scopedStorageKey('shopos-shop-profile', targetOrganizationId), {
        shopName: profile.shopName,
        legalName: profile.legalName,
        gstin: profile.gstin,
        address: [profile.address, profile.city, profile.pincode].filter(Boolean).join(', '),
        phone: profile.ownerPhone,
        email: profile.email,
        state: profile.state,
        stateCode: profile.stateCode,
        invoicePrefix: profile.invoicePrefix,
        gstRegistered: profile.gstRegistered,
        paymentMethods: profile.paymentMethods,
      })
      setOrganizations(current => current.map(organization => organization.id === targetOrganizationId ? { ...organization, name: profile.shopName } : organization))
      setStoresByOrganization(current => ({
        ...current,
        [targetOrganizationId]: (current[targetOrganizationId] || []).map(store => store.id === targetStoreId ? {
          ...store,
          address: [profile.address, profile.city, profile.pincode].filter(Boolean).join(', '),
          phone: profile.ownerPhone || profile.phone,
        } : store),
      }))
    }
    setOnboardingNeedsSubscription(false)
    setView(openSubscriptionAfterSetup ? 'workspace-billing' : 'dashboard')
  }

  const handleSignOut = async () => {
    await authService.signOut()
    clearTenantStorage()
    setCurrentUserId('')
    setCurrentUserName('')
    setOrganizations([])
    setMemberships([])
    setStoresByOrganization({})
    setActiveOrgId('')
    setActiveStoreId('')
    setWorkspaceConfigurationState({ status: 'idle' })
    setSocialOnboardingPending(false)
    setMissingStoreSetupPending(false)
    setOnboardingNeedsSubscription(false)
    setView('setup')
  }

  const handleSaveWorkspaceConfiguration = async (selection: WorkspaceConfigurationSelection) => {
    if (workspaceConfigurationState.status !== 'ready' || !activeOrgId) {
      throw new Error('Workspace configuration is not ready to save.')
    }
    const configuration = await configurationService.update(
      activeOrgId,
      selection,
      workspaceConfigurationState.data.configuration.revision,
    )
    setWorkspaceConfigurationState({
      status: 'ready',
      data: { ...workspaceConfigurationState.data, configuration },
    })
  }

  const handleWorkspaceCreated = async (organizationId: string) => {
    await hydrateWorkspace()
    setActiveOrgId(organizationId)
    const [createdOrganizationStores, createdMemberships] = await Promise.all([
      storeService.getStoresForOrganization(organizationId), organizationService.getMyMemberships(),
    ])
    setStoresByOrganization(current => ({ ...current, [organizationId]: createdOrganizationStores }))
    setActiveStoreId(createdOrganizationStores[0]?.id || '')
    setRole(createdMemberships.find(membership => membership.organization_id === organizationId)?.role || 'owner')
  }

  if (view === 'checking-account') {
    return <main className="workspace-config-status" role="status"><h1>Checking your ShopOS workspace</h1><p>We’re checking for a registered store linked to your signed-in account.</p></main>
  }

  if (view === 'account-check-error') {
    return <main className="workspace-config-status"><h1>We couldn’t check your store</h1><p role="alert">{accountCheckError}</p><button type="button" onClick={() => void checkAndRouteWorkspace()}>Retry check</button><button type="button" onClick={handleSignOut}>Sign in with another account</button></main>
  }

  if (view === 'onboarding') {
    return <ShopOnboarding initialShopName={socialOnboardingPending ? '' : activeOrg?.name || ''} requireFirstStore={socialOnboardingPending || missingStoreSetupPending} onComplete={handleShopOnboardingComplete} />
  }

  if (view === 'dashboard') {
    return (
      <Dashboard
        organizations={organizations}
        activeOrganization={activeOrg || null}
        stores={currentOrgStores}
        activeStore={activeStore}
        userRole={role}
        userId={currentUserId}
        displayName={currentUserName}
        workspaceConfigurationState={workspaceConfigurationState}
        onSaveWorkspaceConfiguration={handleSaveWorkspaceConfiguration}
        onRetryWorkspaceConfiguration={() => setConfigurationReload(value => value + 1)}
        onSelectOrganization={handleSelectOrg}
        onSelectStore={handleSelectStore}
        onOpenBilling={() => setView('workspace-billing')}
        onOpenPlatformBilling={() => setView('pricing')}
        onSignOut={handleSignOut}
        onReturnToSetup={() => setView('setup')}
      />
    )
  }

  if (view === 'workspace-billing' && activeOrg) {
    return <WorkspaceBilling organizationId={activeOrg.id} organizationName={activeOrg.name} canManage={role === 'owner' || role === 'admin'} onBack={() => setView('dashboard')} onWorkspaceCreated={handleWorkspaceCreated} />
  }

  if (view === 'auth') {
    return (
      <AuthScreen
        onSignIn={handleSignIn}
        onSignUpAndOnboard={handleSignUpAndOnboard}
        onOAuthSignIn={async (provider) => {
          setAuthStatusMessage('')
          await authService.signInWithOAuth(provider)
        }}
        statusMessage={authStatusMessage}
        onResetPassword={async (email) => {
          await authService.resetPassword(email, `${window.location.origin}/`)
        }}
        onCompletePasswordReset={async (password) => {
          await authService.updatePassword(password)
          setPasswordRecoveryMode(false)
          if (window.location.hash.includes('type=recovery')) {
            window.history.replaceState(null, '', window.location.pathname + window.location.search)
          }
          const hasWorkspace = await hydrateWorkspace().catch(() => false)
          if (!hasWorkspace) setView('setup')
        }}
        emailVerified={emailVerified}
        onEmailVerifiedContinue={handleEmailVerifiedContinue}
        recoveryMode={passwordRecoveryMode}
        onCancel={() => { setPasswordRecoveryMode(false); setAuthStatusMessage(''); setView('setup') }}
      />
    )
  }

  if (view === 'pricing') return <PricingPage onBack={() => setView(currentUserId ? 'dashboard' : 'setup')} />

  return (
    <ShopOSLanding
      onGetStarted={() => setView('auth')}
      onSignIn={() => setView('auth')}
      onOpenPricing={() => setView('pricing')}
    />
  )
}

export default App
