// Top header bar: workspace switcher, theme toggle, user profile, sign out.
import { useEffect, useRef, useState } from 'react'
import { StatusBadge } from '../../shared/ui/Feedback'
import { t } from '../../shared/i18n/translations'
import { type Locale } from '../../shared/tokens'

export interface HeaderProps {
  userName: string
  locale: Locale
  theme: 'light' | 'dark'
  toggleTheme: () => void
  onSignOut: () => void
  onMenuToggle: () => void
  menuButtonRef: React.RefObject<HTMLButtonElement | null>
}

export function Header({
  userName,
  locale,
  theme,
  toggleTheme,
  onSignOut,
  onMenuToggle,
  menuButtonRef,
}: HeaderProps) {
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const userMenuRef = useRef<HTMLButtonElement>(null)
  const userMenuContentRef = useRef<HTMLDivElement>(null)
  const menuItemRefs = useRef<Array<HTMLButtonElement | null>>([])

  // Focus the user menu trigger when it opens; close on Escape and return focus.
  // Also handle ArrowUp/Down for menu navigation.
  useEffect(() => {
    if (!userMenuOpen) return
    userMenuRef.current?.focus({ preventScroll: true })
    const handleKey = (e: globalThis.KeyboardEvent) => {
      const items = menuItemRefs.current.filter(Boolean) as HTMLButtonElement[]
      const currentIndex = items.findIndex((el) => el === document.activeElement)
      if (e.key === 'Escape') {
        e.stopPropagation()
        setUserMenuOpen(false)
        menuButtonRef.current?.focus({ preventScroll: true })
      } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        const nextIndex = (currentIndex + 1) % items.length
        items[nextIndex]?.focus()
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        const prevIndex = (currentIndex - 1 + items.length) % items.length
        items[prevIndex]?.focus()
      } else if (e.key === 'Home') {
        e.preventDefault()
        items[0]?.focus()
      } else if (e.key === 'End') {
        e.preventDefault()
        items[items.length - 1]?.focus()
      } else if (e.key === 'Tab') {
        // Focus trap within menu
        if (e.shiftKey && document.activeElement === items[0]) {
          e.preventDefault()
          items[items.length - 1]?.focus()
        } else if (!e.shiftKey && document.activeElement === items[items.length - 1]) {
          e.preventDefault()
          items[0]?.focus()
        }
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [userMenuOpen, menuButtonRef])

  const handleSignOut = () => {
    setUserMenuOpen(false)
    onSignOut()
  }

  return (
    <header
      className="flex-shrink-0 flex items-center justify-between px-4 py-3 border-b border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surface,#ffffff)]"
    >
      <div className="flex items-center gap-3">
        <button
          ref={menuButtonRef}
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
            ref={userMenuRef}
            onClick={() => setUserMenuOpen((o) => !o)}
            aria-label="User menu"
            aria-expanded={userMenuOpen}
            aria-haspopup="menu"
            className="flex items-center gap-2 min-h-9 rounded-md px-2 text-sm font-medium text-[var(--udbhav-foreground,#1c1917)] hover:bg-[var(--udbhav-surfaceHover,#f5f5f4)] focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <StatusBadge tone="success" label="Online" className="h-5 w-5 px-1 text-[10px]" />
            <span>{userName}</span>
          </button>
          {userMenuOpen && (
            <div
              ref={userMenuContentRef}
              role="menu"
              className="absolute right-0 mt-2 w-48 rounded-md border border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surface,#ffffff)] shadow-lg py-2 z-30"
            >
              <button
                ref={(el) => { menuItemRefs.current[0] = el }}
                role="menuitem"
                onClick={handleSignOut}
                className="w-full flex items-center gap-3 px-4 py-2 text-sm text-left text-[var(--udbhav-error,#dc2626)] hover:bg-[var(--udbhav-errorBackground,#fef2f2)] focus-visible:outline-2 focus-visible:outline-offset-2"
                style={{ outlineColor: 'var(--udbhav-borderFocus, #22c55e)' }}
              >
                {t(locale, 'common.signOut') ?? 'Sign out'}
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
