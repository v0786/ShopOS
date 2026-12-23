// App shell layout: responsive sidebar + header + content area.
// Permission-aware: modules are only rendered when the current workspace
// grants the required entitlement. Theme and locale are applied globally.
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import { Sidebar } from './Sidebar'
import { Header } from './Header'
import { type Locale } from '../../shared/tokens'

export interface ShellProps {
  session: { user: any; token: string } | null
  locale: Locale
  theme: 'light' | 'dark'
  toggleTheme: () => void
  onSignOut: () => void
  platformAdmin?: boolean
  children: ReactNode
}

export function Shell({ session, locale, theme, toggleTheme, onSignOut, platformAdmin, children }: ShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const sidebarRef = useRef<HTMLDivElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)

  const userName = session?.user?.email ?? session?.user?.raw_user_meta_data?.full_name ?? 'User'

  const handleSignOut = () => {
    setSidebarOpen(false)
    onSignOut()
  }

  // Open the sidebar: stash the current focus, move focus into the drawer and
  // hide the main content from screen readers so the drawer is the only
  // reachable region while open on narrow screens.
  const handleOpen = useCallback(() => {
    previousFocusRef.current = document.activeElement as HTMLElement | null
    setSidebarOpen(true)
  }, [])

  const handleClose = useCallback(() => {
    setSidebarOpen(false)
  }, [])

  // Restore focus to the menu toggle when the drawer closes.
  useEffect(() => {
    if (!sidebarOpen) {
      const prev = previousFocusRef.current
      if (prev) {
        prev.focus({ preventScroll: true })
      } else if (menuButtonRef.current) {
        menuButtonRef.current.focus({ preventScroll: true })
      }
      previousFocusRef.current = null
    }
  }, [sidebarOpen])

  // When the drawer opens, move focus into it (first focusable nav item).
  useEffect(() => {
    if (!sidebarOpen || !sidebarRef.current) return
    const firstFocusable = sidebarRef.current.querySelector(
      'button, [href], input, select, textarea',
    ) as HTMLElement | null
    if (firstFocusable) {
      firstFocusable.focus({ preventScroll: true })
    }
  }, [sidebarOpen])

  return (
    <div
      className="flex h-screen flex-col bg-[var(--udbhav-background,#ffffff)] text-[var(--udbhav-foreground,#1c1917)]"
    >
      <Header
        userName={userName}
        locale={locale}
        theme={theme}
        toggleTheme={toggleTheme}
        onSignOut={handleSignOut}
        onMenuToggle={handleOpen}
        menuButtonRef={menuButtonRef}
      />
      <div className="flex-1 flex overflow-hidden">
        <Sidebar
          ref={sidebarRef}
          open={sidebarOpen}
          platformAdmin={platformAdmin}
          onClose={handleClose}
          userName={userName}
          onSignOut={handleSignOut}
          locale={locale}
        />
        <div
          className="flex-1 flex flex-col overflow-hidden relative"
          onClick={handleClose}
          aria-hidden={sidebarOpen || undefined}
          inert={sidebarOpen || undefined}
        >
          <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
            {children}
          </main>
        </div>
      </div>
    </div>
  )
}
