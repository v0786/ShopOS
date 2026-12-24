// Responsive navigation sidebar. Desktop: fixed sidebar. Mobile: overlay drawer.
// Permission-aware: module entries are filtered by workspace entitlement.
import { ALL_MODULES } from '../../modules/workspace'
import { useWorkspace } from '../providers/workspace-provider'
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

export function Sidebar({
  open,
  platformAdmin,
  onClose,
  userName,
  onSignOut,
  locale,
}: SidebarProps) {
  const navigate = useNavigate()
  const pathname = usePathname()
  const workspace = useWorkspace()?.workspace
  const visibleItems = [
    { id: 'dashboard', label: t(locale, 'common.dashboard'), path: '/dashboard' },
    ...(workspace?.access.has_access && workspace.industry === 'grocery' ? [
      { id: 'grocery', label: 'Grocery & Kirana', path: '/grocery', module: 'stock' },
      { id: 'grocery-pos', label: 'Grocery POS', path: '/grocery/pos', module: 'sales' },
      { id: 'grocery-returns', label: 'Returns & Reports', path: '/grocery/returns', module: 'sales' },
    ].filter(item => workspace.modules.includes(item.module)) : []),
    ...(workspace?.access.has_access && workspace.industry === 'restaurant' ? [
      { id: 'restaurant', label: 'Restaurant & Cafe', path: '/restaurant', module: 'catalogue' },
    ].filter(item => workspace.modules.includes(item.module)) : []),
    ...(workspace?.access.has_access && workspace.industry === 'clinic' ? [
      { id: 'clinic', label: 'Clinic', path: '/clinic', module: 'appointments' },
    ].filter(item => workspace.modules.includes(item.module)) : []),
    ...(workspace?.access.has_access && workspace.industry === 'salon' ? [
      { id: 'salon', label: 'Salon & Spa', path: '/salon', module: 'appointments' },
    ].filter(item => workspace.modules.includes(item.module)) : []),
    ...(workspace?.access.has_access && workspace.industry === 'mobile' ? [
      { id: 'mobile', label: 'Mobile & Electronics', path: '/mobile', module: 'catalogue' },
    ].filter(item => workspace.modules.includes(item.module)) : []),
    ...(workspace?.access.has_access && workspace.industry === 'pharmacy' ? [
      { id: 'pharmacy', label: 'Pharmacy', path: '/pharmacy', module: 'catalogue' },
    ].filter(item => workspace.modules.includes(item.module)) : []),
    ...ALL_MODULES.filter(item => workspace?.access.has_access && workspace.modules.includes(item.id))
      .map(item => ({ ...item, path: '/dashboard/' + item.id })),
    ...(workspace ? [{ id: 'setup', label: 'Add business', path: '/onboarding' }] : []),
  ]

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
              aria-current={pathname === item.path ? 'page' : undefined}
              onClick={() => handleItemClick(item.path)}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium text-left aria-[current=page]:underline transition-colors hover:bg-[var(--udbhav-surfaceHover,#f5f5f4)] hover:text-[var(--udbhav-primary,#15803d)]"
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
