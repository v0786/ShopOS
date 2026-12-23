// Responsive navigation sidebar. Desktop: fixed sidebar. Mobile: overlay drawer.
// Permission-aware: module entries are filtered by workspace entitlement.
import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useNavigate, usePathname } from '../router'
import { Button } from '../../shared/ui'
import { t } from '../../shared/i18n/translations'
import { type Locale } from '../../shared/tokens'

export interface SidebarProps {
  open: boolean
  onClose: () => void
  userName: string
  onSignOut: () => void
  locale: Locale
}

export const Sidebar = forwardRef<HTMLDivElement, SidebarProps>(
  function Sidebar(
    { open, onClose, userName, onSignOut, locale }: SidebarProps,
    forwardedRef,
  ) {
    const [entitlements, setEntitlements] = useState<Record<string, boolean>>({})
    const navigate = useNavigate()
    const pathname = usePathname()
    const previousFocusRef = useRef<HTMLElement | null>(null)
    const localRef = useRef<HTMLDivElement>(null)

    // Expose the local ref to the parent
    useImperativeHandle(forwardedRef, () => localRef.current as HTMLDivElement)

    const navItems: { id: string; label: string; path: string; entitlement: string }[] = [
      { id: 'dashboard', label: t(locale, 'common.search'), path: '/dashboard', entitlement: 'reports' },
      { id: 'catalogue', label: 'Catalogue', path: '/catalogue', entitlement: 'inventory' },
      { id: 'stock', label: 'Stock', path: '/stock', entitlement: 'inventory' },
      { id: 'sales', label: 'Sales', path: '/sales', entitlement: 'sales' },
      { id: 'purchases', label: 'Purchases', path: '/purchases', entitlement: 'inventory' },
      { id: 'crm', label: 'CRM', path: '/crm', entitlement: 'crm' },
      { id: 'finance', label: 'Finance', path: '/finance', entitlement: 'reports' },
      { id: 'appointments', label: 'Appointments', path: '/appointments', entitlement: 'inventory' },
      { id: 'setup', label: 'Setup', path: '/onboarding', entitlement: 'reports' },
    ]

    const visibleItems = useMemo(() => {
      return navItems.filter((item) => {
        const key = item.entitlement
        return key == null || entitlements[key] === true
      })
    }, [entitlements, navItems])

    // In a real integration this would call has_workspace_entitlement via the
    // workspace provider. Here we seed from data-attributes or default to true
    // so the shell renders without a live backend during development.
    useEffect(() => {
      const stored = sessionStorage.getItem('shopos.entitlements')
      if (stored) {
        try {
          setEntitlements(JSON.parse(stored))
        } catch {
          // ignore
        }
      }
    }, [])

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
      (e: KeyboardEvent<HTMLDivElement>) => {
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
          </div>
          <nav className="flex-1 overflow-y-auto p-3 space-y-1">
            {visibleItems.map((item) => (
              <button
                key={item.id}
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