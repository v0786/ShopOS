// Top header bar: workspace switcher, theme toggle, user profile, sign out.
import { useState, useRef, type Ref } from 'react'
import { StatusBadge } from '../../shared/ui/Feedback'
import { SelectField } from '../../shared/ui/Field'
import { t } from '../../shared/i18n/translations'
import type { Locale } from '../../shared/tokens'

export interface HeaderProps {
  locale?: Locale
  menuOpen?: boolean
  menuRef?: Ref<HTMLButtonElement>
  userName: string
  theme: 'light' | 'dark'
  toggleTheme: () => void
  onSignOut: () => void
  onMenuToggle: () => void
  setLocale: (next: Locale) => void
}

export function Header({
  locale = 'en',
  menuOpen = false,
  menuRef,
  userName,
  theme,
  toggleTheme,
  onSignOut,
  onMenuToggle,
  setLocale,
}: HeaderProps) {
  const [userMenuOpen, setUserMenuOpen] = useState(false)

  const userButton = useRef<HTMLButtonElement>(null)

  return (
    <header
      inert={menuOpen}
      className="flex-shrink-0 flex items-center justify-between px-4 py-3 border-b border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surface,#ffffff)]"
    >
      <div className="flex items-center gap-3">
        <button
          ref={menuRef}
          aria-expanded={menuOpen}
          aria-controls="shell-sidebar"
          onClick={() => { setUserMenuOpen(false); onMenuToggle() }}
          aria-label="Toggle navigation"
          className="sm:hidden min-h-9 min-w-9 rounded-md p-2 text-[var(--udbhav-foreground,#1c1917)] hover:bg-[var(--udbhav-surfaceHover,#f5f5f4)]"
        >
          ≡
        </button>
        <span className="font-semibold text-[var(--udbhav-foreground,#1c1917)] hidden sm:block">
          ShopOS
        </span>
      </div>
      <div className="flex min-w-0 items-center gap-3">
        <button
          onClick={toggleTheme}
          aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
          className="min-h-9 min-w-9 rounded-md p-2 text-[var(--udbhav-foreground,#1c1917)] hover:bg-[var(--udbhav-surfaceHover,#f5f5f4)]"
        >
          {theme === 'light' ? '🌙' : '☀️'}
          <SelectField
            label={t(locale, 'common.selectLanguage')}
            options={[
              { value: 'en', label: 'English' },
              { value: 'hi', label: 'हिन्दी' },
              { value: 'mr', label: 'मराठी' },
            ]}
            value={locale}
            onChange={(event: React.ChangeEvent<HTMLSelectElement>) => setLocale(event.target.value as Locale)}
            aria-label={t(locale, 'common.selectLanguage')}
            className="w-32 min-h-9 text-xs"
          />
        </button>
        <div
          className="relative min-w-0"
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setUserMenuOpen(false)
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape' && userMenuOpen) {
              event.preventDefault()
              event.stopPropagation()
              setUserMenuOpen(false)
              userButton.current?.focus()
            }
          }}
        >
          <button
            onClick={() => setUserMenuOpen((o) => !o)}
            ref={userButton}
            aria-expanded={userMenuOpen}
            className="flex items-center gap-2 max-w-full min-h-9 rounded-md px-2 text-sm font-medium text-[var(--udbhav-foreground,#1c1917)] hover:bg-[var(--udbhav-surfaceHover,#f5f5f4)] focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <StatusBadge tone="success" label="Online" className="shrink-0" />
            {" "}<span className="truncate">{userName}</span>{" "}
            <span className="sr-only">User menu</span>
          </button>
          {userMenuOpen && (
            <div className="absolute right-0 mt-2 w-48 rounded-md border border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surface,#ffffff)] shadow-lg py-2 z-30">
              <button
                onClick={onSignOut}
                className="w-full flex items-center gap-3 px-4 py-2 text-sm text-left text-[var(--udbhav-error,#dc2626)] hover:bg-[var(--udbhav-errorBackground,#fef2f2)]"
              >
                {t(locale, 'common.signOut')}
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
