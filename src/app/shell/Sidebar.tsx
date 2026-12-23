// Responsive navigation sidebar. Desktop: fixed sidebar. Mobile: overlay drawer.
// Permission-aware: module entries are filtered by workspace entitlement.
// Industry-aware: industry modules shown based on onboarding completion.
import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { platformLabels } from '../../modules/platform/labels'
import { useNavigate, usePathname } from '../router'
import { Button } from '../../shared/ui'
import { t } from '../../shared/i18n/translations'
import { type Locale } from '../../shared/tokens'

export interface SidebarProps {
  platformAdmin?: boolean
  open: boolean
  onClose: () => void
  userName: string
  onSignOut: () => void
  locale: Locale
}

interface NavItem {
  id: string
  label: string
  path: string
  entitlement: string
  industry?: string[]
}

const NAV_ITEMS_BASE: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', path: '/dashboard', entitlement: 'reports' },
  { id: 'catalogue', label: 'Catalogue', path: '/catalogue', entitlement: 'inventory' },
  { id: 'stock', label: 'Stock', path: '/stock', entitlement: 'inventory' },
  { id: 'sales', label: 'Sales', path: '/sales', entitlement: 'sales' },
  { id: 'purchases', label: 'Purchases', path: '/purchases', entitlement: 'inventory' },
  { id: 'crm', label: 'CRM', path: '/crm', entitlement: 'crm' },
  { id: 'finance', label: 'Finance', path: '/finance', entitlement: 'reports' },
  { id: 'appointments', label: 'Appointments', path: '/appointments', entitlement: 'inventory' },
  { id: 'setup', label: 'Setup', path: '/onboarding', entitlement: 'reports' },
]

// Industry-specific navigation entries
const INDUSTRY_NAV_ITEMS: NavItem[] = [
  { id: 'grocery', label: 'Grocery & Kirana', path: '/grocery', entitlement: 'inventory', industry: ['grocery'] },
  { id: 'grocery-pos', label: 'Grocery POS', path: '/grocery/pos', entitlement: 'sales', industry: ['grocery'] },
  { id: 'grocery-returns', label: 'Returns & Reports', path: '/grocery/returns', entitlement: 'sales', industry: ['grocery'] },
  { id: 'mobile', label: 'Mobile & Electronics', path: '/mobile', entitlement: 'inventory', industry: ['mobile'] },
  { id: 'restaurant', label: 'Restaurant & Cafe', path: '/restaurant', entitlement: 'sales', industry: ['restaurant'] },
  { id: 'salon', label: 'Salon & Spa', path: '/salon', entitlement: 'sales', industry: ['salon'] },
  { id: 'clinic', label: 'Clinic', path: '/clinic', entitlement: 'crm', industry: ['clinic'] },
]

export const Sidebar = forwardRef<HTMLDivElement, SidebarProps>(
  function Sidebar(
    { open, platformAdmin, onClose, userName, onSignOut, locale }: SidebarProps,
    forwardedRef,
  ) {
    const [entitlements, setEntitlements] = useState<Record<string, boolean>>({})
    const [selectedIndustry, setSelectedIndustry] = useState<string>('')
    const navigate = useNavigate()
    const pathname = usePathname()
    const previousFocusRef = useRef<HTMLElement | null>(null)
    const localRef = useRef<HTMLDivElement>(null)
    const navItemRefs = useRef<Array<HTMLButtonElement | null>>([])

    // Expose the local ref to the parent
    useImperativeHandle(forwardedRef, () => localRef.current as HTMLDivElement)

    // Load selected industry from onboarding completion
    useEffect(() => {
      if (typeof localStorage !== 'undefined') {
        try {
          const onboarding = localStorage.getItem('shopos.onboarding-complete')
          if (onboarding) {
            const data = JSON.parse(onboarding)
            setSelectedIndustry(data.industry)
            setEntitlements(data.enabledModules.reduce((acc: Record<string, boolean>, m: string) => {
              acc[m] = true
              return acc
            }, {}))
          }
        } catch {
          // ignore
        }
      }
      // Fallback: seed from sessionStorage
      const stored = sessionStorage.getItem('shopos.entitlements')
      if (stored) {
        try {
          setEntitlements(JSON.parse(stored))
        } catch {
          // ignore
        }
      }
    }, [])

    const allNavItems = useMemo(() => {
      const base = NAV_ITEMS_BASE.map((item) => ({
        ...item,
        label: item.label,
      }))
      // Add industry-specific items if the industry matches
      const industryItems = INDUSTRY_NAV_ITEMS.filter((item) =>
        item.industry?.includes(selectedIndustry)
      )
      return [...base, ...industryItems]
    }, [selectedIndustry])

    const visibleItems = useMemo(() => {
      return allNavItems.filter((item) => {
        const key = item.entitlement
        return key == null || entitlements[key] === true
      })
    }, [entitlements, allNavItems])

    // Focus trap for mobile drawer: cycle focus within sidebar when open
    useEffect(() => {
      if (!open) return
      const handleKey = (e: globalThis.KeyboardEvent) => {
        if (e.key === 'Tab') {
          const focusable = localRef.current?.querySelectorAll<HTMLElement>(
            'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
          )
          if (!focusable || focusable.length === 0) return
          const first = focusable[0]
          const last = focusable[focusable.length - 1]
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault()
            last.focus()
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault()
            first.focus()
          }
        }
      }
      window.addEventListener('keydown', handleKey)
      return () => window.removeEventListener('keydown', handleKey)
    }, [open])

    // When the drawer opens, stash focus and trap it inside the sidebar. On close,
    // return focus to the element that opened the drawer (the header menu button).
    useEffect(() => {
      if (!open) {
        const prev = previousFocusRef.current
        if (prev) {
          prev.focus({ preventScroll: true })
        }
        previousFocusRef.current = null
        return
      }
      previousFocusRef.current = document.activeElement as HTMLElement | null
      const firstFocusable = localRef.current?.querySelector('button') as HTMLElement | null
      if (firstFocusable) {
        firstFocusable.focus({ preventScroll: true })
      }
    }, [open])

    const handleItemClick = (path: string) => {
      onClose()
      navigate(path)
    }

    const handleCloseKey = useCallback(
      (e: React.KeyboardEvent) => {
        if (e.key === 'Escape') {
          e.stopPropagation()
          onClose()
        }
      },
      [onClose],
    )

    return (
      <>
        {/* Mobile backdrop */}
        {open && (
          <div
            className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm"
            onClick={onClose}
            onKeyDown={handleCloseKey}
            aria-hidden="true"
          />
        )}
        {/* Sidebar panel */}
        <aside
          ref={localRef}
          className={[
            'fixed left-0 top-0 h-full z-50 flex flex-col w-64 bg-[var(--udbhav-surface,#ffffff)] border-r border-[var(--udbhav-border,#e7e5e4)]',
            open ? 'translate-x-0' : '-translate-x-full',
            'transition-transform duration-300 sm:translate-x-0 sm:static sm:border-r sm:border-[var(--udbhav-border,#e7e5e4)]',
          ].join(' ')}
          aria-label="Main navigation"
        >
          <div className="flex-shrink-0 p-5 border-b border-[var(--udbhav-border,#e7e5e4)]">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close navigation"
              className="absolute top-4 right-4 sm:hidden min-h-9 min-w-9 rounded-md p-2 text-[var(--udbhav-foreground,#1c1917)] hover:bg-[var(--udbhav-surfaceHover,#f5f5f4)] focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              ×
            </button>
            <h2 className="text-sm font-semibold" style={{ color: 'var(--udbhav-primary,#15803d)' }}>
              ShopOS
            </h2>
            <p className="text-xs text-[var(--udbhav-foregroundSecondary,#57534e)] mt-0.5">
              {userName}
            </p>
            {selectedIndustry && (
              <p className="text-xs mt-1 px-2 py-1 rounded bg-[var(--udbhav-greenLight,#dcfce7)] text-[var(--udbhav-primary,#15803d)]">
                Industry: {INDUSTRY_NAV_ITEMS.find(i => i.industry?.includes(selectedIndustry))?.label ?? selectedIndustry}
              </p>
            )}
          </div>
          <nav className="flex-1 overflow-y-auto p-3 space-y-1">
            {platformAdmin && (
              <Button variant="secondary" fullWidth onClick={() => handleItemClick('/platform')}>
                {platformLabels(locale).title}
              </Button>
            )}
            {visibleItems.map((item, idx) => (
              <button
                key={item.id}
                ref={(el) => { navItemRefs.current[idx] = el }}
                onClick={() => handleItemClick(item.path)}
                aria-current={pathname === item.path ? 'page' : undefined}
                className="min-h-11 w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium text-left transition-colors hover:bg-[var(--udbhav-surfaceHover,#f5f5f4)] hover:text-[var(--udbhav-primary,#15803d)] focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                {item.label}
              </button>
            ))}
          </nav>
          <div className="flex-shrink-0 p-4 border-t border-[var(--udbhav-border,#e7e5e4)]">
            <Button
              variant="ghost"
              size="md"
              fullWidth
              onClick={onSignOut}
              className="text-[var(--udbhav-foregroundSecondary,#57534e)]"
            >
              {t(locale, 'common.signOut') ?? 'Sign out'}
            </Button>
          </div>
        </aside>
      </>
    )
  },
)

Sidebar.displayName = 'Sidebar'
