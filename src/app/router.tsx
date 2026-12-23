// Minimal client-side router (no external dependency).
// Provides current pathname and a navigate function via context.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'

interface RouterContextValue {
  pathname: string
  navigate: (to: string, opts?: { replace?: boolean }) => void
}

const RouterContext = createContext<RouterContextValue | null>(null)

export function RouterProvider({ children }: { children: ReactNode }) {
  const [pathname, setPathname] = useState(() => window.location.pathname)

  const navigate = useCallback(
    (to: string, opts?: { replace?: boolean }) => {
      const target = to.startsWith('/') ? to : '/' + to
      if (opts?.replace) {
        window.location.replace(target)
      } else {
        window.history.pushState({}, '', target)
      }
      setPathname(target)
    },
    [],
  )

  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname)
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  const value = { pathname, navigate }
  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>
}

export function useRouter() {
  const ctx = useContext(RouterContext)
  if (!ctx) throw new Error('useRouter must be used within RouterProvider')
  return ctx
}

export function useNavigate() {
  return useRouter().navigate
}

export function usePathname() {
  return useRouter().pathname
}
