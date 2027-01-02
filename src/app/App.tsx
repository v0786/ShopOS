// App entry: theme, auth session, locale, and the app shell.
import { useCallback, useEffect, useState } from 'react'
import './app.css'
import { hasPlatformAccess, PlatformDenied } from '../modules/platform/service'
import { PlatformRoute } from './routes/platform'
import { RouterProvider, usePathname } from './router'
import { applyTheme, type ColorTheme } from '../shared/theme'
import { type Locale } from '../shared/tokens'
import { t } from '../shared/i18n/translations'
import { StatePanel } from '../shared/patterns'
import { Shell } from './shell/Shell'
import { LandingScreen } from '../design-system/screens/LandingScreen'
import { SignInScreen } from '../design-system/screens/SignInScreen'
import { CreateAccountScreen } from '../design-system/screens/CreateAccountScreen'
import { ForgotPasswordScreen } from '../design-system/screens/ForgotPasswordScreen'
import { VerifyEmailScreen } from '../design-system/screens/VerifyEmailScreen'
import { ResetPasswordRoute } from './routes/reset-password'
import { EmailVerifiedScreen } from '../design-system/screens/EmailVerifiedScreen'
import { DashboardRoute } from './routes/dashboard'
import { OnboardingRoute } from './routes/onboarding'
import { CustomerMenuRoute } from './routes/menu'
import { LazyRoute } from './LazyRoute'
import { authService } from '../features/auth/authService'
import { WorkspaceProvider, useWorkspace } from './providers/workspace-provider'

const DEFAULT_LOCALE: Locale = 'en'

function applyStoredTheme() {
  const stored = (typeof localStorage !== 'undefined'
    ? localStorage.getItem('shopos.theme')
    : null) as ColorTheme | null
  const theme: ColorTheme = stored ?? 'light'
  applyTheme(theme)
  return theme
}

export function App() {
  return <RouterProvider><AppRoutes /></RouterProvider>
}

function AppRoutes() {
  const [theme, setTheme] = useState<ColorTheme>('light')
  const storedLocale = (typeof localStorage !== 'undefined'
    ? localStorage.getItem('shopos.locale')
    : null) as Locale | null
  const [locale, setLocale] = useState<Locale>(storedLocale ?? DEFAULT_LOCALE)
  const [ready, setReady] = useState(false)
  const [session, setSession] = useState<{ user: any; token: string } | null>(null)
  const pathname = usePathname()
  const userId = session?.user.id
  const [check, setCheck] = useState(0)
  const [access, setAccess] = useState<{ id: string; status: 'allowed' | 'denied' | 'error' }>()
  const status = userId && access?.id === userId ? access?.status : undefined
  const denyAccess = useCallback(() => setAccess({ id: userId, status: 'denied' }), [userId])
  useEffect(() => {
    let current = true
    if (userId) {
      void hasPlatformAccess().then(
        allowed => current && setAccess({ id: userId, status: allowed ? 'allowed' : 'denied' }),
        error => current && setAccess({ id: userId, status: error instanceof PlatformDenied ? 'denied' : 'error' }),
      )
    }
    return () => { current = false }
  }, [userId, check])

  useEffect(() => {
    const tTheme = applyStoredTheme()
    setTheme(tTheme)

    let mounted = true
    ;(async () => {
      try {
        const s = await authService.getSession()
        if (mounted && s) setSession({ user: s.user, token: s.access_token ?? '' })
      } catch {
        // no session
      }
      setReady(true)
    })()
    return () => {
      mounted = false
    }
  }, [])

  useEffect(() => {
    const subscription = authService.onAuthStateChange((event: string, s: any) => {
      if (event === 'SIGNED_OUT') {
        setAccess(undefined)
        setSession(null)
      } else if (s?.access_token) {
        setSession({ user: s.user, token: s.access_token })
      }
    })
    return () => subscription.unsubscribe()
  }, [])

  const toggleTheme = () => {
    const next: ColorTheme = theme === 'light' ? 'dark' : 'light'
    applyTheme(next)
    if (typeof localStorage !== 'undefined') localStorage.setItem('shopos.theme', next)
    setTheme(next)
  }

  if (!ready) {
    return (
      <div className="flex items-center justify-center h-screen bg-[var(--udbhav-backgroundSecondary,#fafafa)]">
        <StatePanel kind="loading" title={t(locale, 'state.loading')} />
      </div>
    )
  }

  // Check if email was just verified via Supabase redirect.
  // This marker is informational only and must never grant session/access.
  const urlParams = new URLSearchParams(window.location.search)
  const emailVerified = urlParams.get('email_verified') === '1'

  // Public QR customer menu route — no authentication required.
  // Path: /menu/t/:qrToken
  const menuTokenMatch = pathname.match(/^\/menu\/t\/([^/]+)$/)
  if (menuTokenMatch) {
    return <CustomerMenuRoute locale={locale} qrToken={menuTokenMatch[1]} />
  }

  if (!session || !userId) {
    if (pathname === '/login') return <SignInScreen locale={locale} />
    if (pathname === '/register') return <CreateAccountScreen locale={locale} />
    if (pathname === '/forgot-password') return <ForgotPasswordScreen locale={locale} />
    if (pathname === '/verify-email') return <VerifyEmailScreen />
    if (pathname === '/reset-password') return <ResetPasswordRoute locale={locale} />
    if (emailVerified) return <EmailVerifiedScreen />
    return <LandingScreen locale={locale} theme={theme} toggleTheme={toggleTheme} />
  }
  const shell = {
    session, locale, theme, toggleTheme, setLocale,
    platformAdmin: status === 'allowed',
    onSignOut: () => void authService.signOut(),
  }
  // Platform access does not require membership of a business.
  if (pathname === '/platform') {
    return (
      <Shell {...shell}>
        {status === 'allowed'
          ? <PlatformRoute key={userId} locale={locale} onDenied={denyAccess} />
          : <StatePanel locale={locale} kind={status === 'denied' ? 'permissionDenied' : status ?? 'loading'} onRetry={() => { setAccess(undefined); setCheck(n => n + 1) }} />}
      </Shell>
    )
  }

  return (
    <WorkspaceProvider key={userId} userId={userId} locale={locale}>
      <Shell {...shell}>
        <WorkspaceRoute locale={locale} />
      </Shell>
    </WorkspaceProvider>
  )
}

function WorkspaceRoute({ locale }: { locale: Locale }) {
  const context = useWorkspace()
  const pathname = usePathname()
  if (!context?.workspace || pathname === '/onboarding') {
    return <OnboardingRoute locale={locale} />
  }
  const { workspace } = context
  if (workspace.industry === 'grocery' && workspace.access.has_access) {
    if (pathname === '/grocery' && workspace.modules.includes('stock')) {
      return <LazyRoute loader={() => import('../industries/grocery/route')} exportName="GroceryRoute" locale={locale} />
    }
    if (pathname === '/grocery/pos' && workspace.modules.includes('sales')) {
      return <LazyRoute loader={() => import('../industries/grocery/pos.route')} exportName="GroceryPosRoute" />
    }
    if (pathname === '/grocery/returns' && workspace.modules.includes('sales')) {
      return <LazyRoute loader={() => import('../industries/grocery/returns.route')} exportName="GroceryReturnsRoute" />
    }
  }
  if (workspace.industry === 'restaurant' && workspace.access.has_access) {
    if (pathname === '/restaurant' && workspace.modules.includes('catalogue')) {
      return <LazyRoute loader={() => import('../industries/restaurant/route')} exportName="RestaurantRoute" locale={locale} />
    }
  }
  if (workspace.industry === 'clinic' && workspace.access.has_access) {
    if (pathname === '/clinic') {
      return <LazyRoute loader={() => import('../industries/clinic/route')} exportName="ClinicRoute" locale={locale} />
    }
  }
  // Healthcare demonstration module (DEV-only, synthetic demo data only).
  // C06.01: re-enabled only as an explicit lazy route behind a strict gate:
  // non-production build + authenticated clinic workspace + active access.
  // The route itself also re-checks the same gate and uses scoped synthetic
  // localStorage state (no production clinical records).
  if (pathname === '/healthcare') {
    const canPreviewHealthcareDemo =
      import.meta.env.DEV && workspace.industry === 'clinic' && workspace.access.has_access
    if (!canPreviewHealthcareDemo) {
      return (
        <StatePanel
          kind="permissionDenied"
          title="Healthcare demo unavailable"
          description="The synthetic healthcare demo is only available in non-production builds for an authenticated clinic workspace with active access."
        />
      )
    }
    return (
      <LazyRoute
        loader={() => import('../industries/healthcare/route')}
        exportName="HealthcareRoute"
        locale={locale}
      />
    )
  }
  if (workspace.industry === 'pharmacy' && workspace.access.has_access) {
    if (pathname === '/pharmacy') {
      return <LazyRoute loader={() => import('../industries/pharmacy/route')} exportName="PharmacyRoute" locale={locale} />
    }
  }
  if (workspace.industry === 'salon' && workspace.access.has_access) {
    if (pathname === '/salon' && workspace.modules.includes('appointments')) {
      return <LazyRoute loader={() => import('../industries/salon/route')} exportName="SalonRoute" locale={locale} />
    }
  }
  if (workspace.industry === 'mobile' && workspace.access.has_access) {
    if (pathname === '/mobile' && workspace.modules.includes('catalogue')) {
      return <LazyRoute loader={() => import('../industries/mobile/route')} exportName="MobileRoute" locale={locale} />
    }
  }
  return <DashboardRoute locale={locale} />
}
