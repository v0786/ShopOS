// Top header bar: workspace switcher, theme toggle, user profile, sign out.
import { useState } from 'react'
import { StatusBadge } from '../../shared/ui/Feedback'
import { t } from '../../shared/i18n/translations'

export interface HeaderProps {
  userName: string
  theme: 'light' | 'dark'
  toggleTheme: () => void
  onSignOut: () => void
  onMenuToggle: () => void
}

export function Header({
  userName,
  theme,
  toggleTheme,
  onSignOut,
  onMenuToggle,
}: HeaderProps) {
  const [userMenuOpen, setUserMenuOpen] = useState(false)

  return (
    <header
      className="flex-shrink-0 flex items-center justify-between px-4 py-3 border-b border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surface,#ffffff)]"
    >
      <div className="flex items-center gap-3">
        <button
          onClick={onMenuToggle}
          aria-label="Toggle navigation"
          className="sm:hidden min-h-9 min-w-9 rounded-md p-2 text-[var(--udbhav-foreground,#1c1917)] hover:bg-[var(--udbhav-surfaceHover,#f5f5f4)]"
        >
          ≡
        </button>
        <span className="font-semibold text-[var(--udbhav-foreground,#1c1917)] hidden sm:block">
          ShopOS
        </span>
      </div>
      <div className="flex items-center gap-3">
        <button
          onClick={toggleTheme}
          aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
          className="min-h-9 min-w-9 rounded-md p-2 text-[var(--udbhav-foreground,#1c1917)] hover:bg-[var(--udbhav-surfaceHover,#f5f5f4)]"
        >
          {theme === 'light' ? '🌙' : '☀️'}
        </button>
        <div className="relative">
          <button
            onClick={() => setUserMenuOpen((o) => !o)}
            aria-label="User menu"
            className="flex items-center gap-2 min-h-9 rounded-md px-2 text-sm font-medium text-[var(--udbhav-foreground,#1c1917)] hover:bg-[var(--udbhav-surfaceHover,#f5f5f4)] focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <StatusBadge tone="success" label="Online" className="h-5 w-5 px-1 text-[10px]" />
            <span>{userName}</span>
          </button>
          {userMenuOpen && (
            <div className="absolute right-0 mt-2 w-48 rounded-md border border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surface,#ffffff)] shadow-lg py-2 z-30">
              <button
                onClick={onSignOut}
                className="w-full flex items-center gap-3 px-4 py-2 text-sm text-left text-[var(--udbhav-error,#dc2626)] hover:bg-[var(--udbhav-errorBackground,#fef2f2)]"
              >
                {t('en', 'common.close')}
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
