// Responsive navigation sidebar. Desktop: fixed sidebar. Mobile: overlay drawer.
// Permission-aware: module entries are filtered by workspace entitlement.
import { useEffect, useState, useMemo } from 'react'
import { platformLabels } from '../../modules/platform/labels'
import { useNavigate } from '../router'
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

export function Sidebar({
  open,
  platformAdmin,
  onClose,
  userName,
  onSignOut,
  locale,
}: SidebarProps) {
  const [entitlements, setEntitlements] = useState<Record<string, boolean>>({})
  const navigate = useNavigate()

  const navItems: { id: string; label: string; path: string; entitlement: string }[] = [
    { id: 'dashboard', label: t(locale, 'common.dashboard'), path: '/dashboard', entitlement: 'reports' },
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

  const handleItemClick = (path: string) => {
    onClose()
    navigate(path)
  }

  return (
    <>
      {/* Mobile backdrop */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm"
          onClick={onClose}
        />
      )}
      {/* Sidebar panel */}
      <aside
        id="shell-sidebar"
        role={open ? 'dialog' : undefined}
        aria-modal={open || undefined}
        onKeyDown={(event) => {
          if (!open) return
          if (event.key === 'Escape') {
            event.preventDefault()
            event.stopPropagation()
            onClose()
          }
          if (event.key !== 'Tab') return
          const buttons = event.currentTarget.querySelectorAll<HTMLButtonElement>('button:enabled')
          const first = buttons[0]
          const last = buttons[buttons.length - 1]
          if (event.target === (event.shiftKey ? first : last)) {
            event.preventDefault()
            ;(event.shiftKey ? last : first).focus()
          }
        }}
        className={[
          'fixed left-0 top-0 h-full z-50 flex-col w-64 max-w-full shrink-0 bg-[var(--udbhav-surface,#ffffff)] border-r border-[var(--udbhav-border,#e7e5e4)]',
          open ? 'flex' : 'hidden sm:flex',
          'sm:static sm:border-r sm:border-[var(--udbhav-border,#e7e5e4)]',
        ].join(' ')}
        aria-label="Main navigation"
      >
        <div className="flex-shrink-0 p-5 border-b border-[var(--udbhav-border,#e7e5e4)]">
          {open && (
            <button
              autoFocus
              type="button"
              className="float-right min-h-11 min-w-11"
              onClick={onClose}
              aria-label={t(locale, 'common.close')}
            >
              ×
            </button>
          )}
          <h2 className="text-sm font-semibold" style={{ color: 'var(--udbhav-primary,#15803d)' }}>
            ShopOS
          </h2>
          <p className="truncate text-xs text-[var(--udbhav-foregroundSecondary,#57534e)] mt-0.5">
            {userName}
          </p>
        </div>
        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {platformAdmin && (
            <Button variant="secondary" fullWidth onClick={() => handleItemClick('/platform')}>
              {platformLabels(locale).title}
            </Button>
          )}
          {visibleItems.map((item) => (
            <button
              key={item.id}
              onClick={() => handleItemClick(item.path)}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium text-left transition-colors hover:bg-[var(--udbhav-surfaceHover,#f5f5f4)] hover:text-[var(--udbhav-primary,#15803d)]"
            >
              {item.label}
            </button>
          ))}
        </nav>
        <div className="flex-shrink-0 p-4 border-t border-[var(--udbhav-border,#e7e5e4)]">
          <Button
            variant="ghost"
            size="sm"
            fullWidth
            onClick={onSignOut}
            className="text-[var(--udbhav-foregroundSecondary,#57534e)]"
          >
            {t(locale, 'common.signOut')}
          </Button>
        </div>
      </aside>
    </>
  )
}
