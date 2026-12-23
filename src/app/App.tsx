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
import { LoginRoute } from './routes/login'
import { DashboardRoute } from './routes/dashboard'
import { OnboardingRoute } from './routes/onboarding'
import { GroceryRoute } from '../industries/grocery/route'
import { GroceryPosRoute } from '../industries/grocery/pos.route'
import { GroceryReturnsRoute } from '../industries/grocery/returns.route'
import { authService } from '../features/auth/authService'
import { WorkspaceProvider } from './providers/workspace-provider'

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
  const [locale] = useState<Locale>(DEFAULT_LOCALE)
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

  // Read onboarding completion data for dashboard integration
  const [onboardingData, setOnboardingData] = useState<{ industry?: string; enabledModules?: string[] } | null>(null)
  useEffect(() => {
    if (pathname === '/dashboard' && session) {
      if (typeof localStorage !== 'undefined') {
        try {
          const raw = localStorage.getItem('shopos.onboarding-complete')
          if (raw) {
            const parsed = JSON.parse(raw)
            // Only use if recent (within 5 minutes) to avoid stale data
            if (Date.now() - (parsed.timestamp ?? 0) < 5 * 60 * 1000) {
              setOnboardingData({ industry: parsed.industry, enabledModules: parsed.enabledModules })
            }
            // Clear after reading to prevent reuse on subsequent loads
            localStorage.removeItem('shopos.onboarding-complete')
          }
        } catch {
          // ignore parse errors
        }
      }
    }
  }, [pathname, session])

  if (!ready) {
    return (
      <div className="flex items-center justify-center h-screen bg-[var(--udbhav-backgroundSecondary,#fafafa)]">
        <StatePanel kind="loading" title={t(locale, 'state.loading')} />
      </div>
    )
  }

  return (
    <WorkspaceProvider
      initialOrganization={null}
      initialStore={null}
      initialRole={null}
      initialStores={[]}
    >
      <Shell
        session={session}
        platformAdmin={status === 'allowed'}
        locale={locale}
        theme={theme}
        toggleTheme={toggleTheme}
        onSignOut={() => void authService.signOut()}
      >
        {pathname === '/onboarding' ? (
          <OnboardingRoute locale={locale} />
        ) : session && pathname === '/platform' ? (
          status === 'allowed'
            ? <PlatformRoute key={userId} locale={locale} onDenied={denyAccess} />
            : <StatePanel locale={locale} kind={status === 'denied' ? 'permissionDenied' : status ?? 'loading'} onRetry={() => { setAccess(undefined); setCheck(n => n + 1) }} />
        ) : session && pathname === '/grocery/returns' ? (
          <GroceryReturnsRoute />
        ) : session && pathname === '/grocery/pos' ? (
          <GroceryPosRoute />
        ) : session && pathname === '/grocery' ? (
          <GroceryRoute locale={locale} />
        ) : session ? (
          <DashboardRoute
            session={session}
            locale={locale}
            industry={onboardingData?.industry}
            enabledModules={onboardingData?.enabledModules}
          />
        ) : (
          <LoginRoute locale={locale} />
        )}
      </Shell>
    </WorkspaceProvider>
  )
}
