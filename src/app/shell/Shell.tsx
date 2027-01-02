// App shell layout: responsive sidebar + header + content area.
// Permission-aware: modules are only rendered when the current workspace
// grants the required entitlement. Theme and locale are applied globally.
import { type ReactNode, useState, useEffect, useRef } from 'react'
import { Sidebar } from './Sidebar'
import { Header } from './Header'
import { type Locale } from '../../shared/tokens'

export interface ShellProps {
  session: { user: any; token: string } | null
  locale: Locale
  setLocale: (next: Locale) => void
  theme: 'light' | 'dark'
  toggleTheme: () => void
  onSignOut: () => void
  platformAdmin?: boolean
  children: ReactNode
}

export function Shell({ session, locale, setLocale, theme, toggleTheme, onSignOut, platformAdmin, children }: ShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const menuRef = useRef<HTMLButtonElement>(null)
  const wasOpen = useRef(false)

  useEffect(() => {
    if (wasOpen.current && !sidebarOpen) menuRef.current?.focus()
    wasOpen.current = sidebarOpen
    if (!sidebarOpen || !window.matchMedia) return
    const desktop = window.matchMedia('(min-width: 40rem)')
    const close = () => setSidebarOpen(false)
    desktop.addEventListener('change', close)
    return () => desktop.removeEventListener('change', close)
  }, [sidebarOpen])

  const userName = session?.user?.email ?? session?.user?.raw_user_meta_data?.full_name ?? 'User'

  const handleSignOut = () => {
    setSidebarOpen(false)
    onSignOut()
  }

  return (
    <div
      className="flex h-dvh flex-col bg-[var(--udbhav-background,#ffffff)] text-[var(--udbhav-foreground,#1c1917)]"
    >
      <Header
        menuRef={menuRef}
        menuOpen={sidebarOpen}
        locale={locale}
        setLocale={setLocale}
        userName={userName}
        theme={theme}
        toggleTheme={toggleTheme}
        onSignOut={handleSignOut}
        onMenuToggle={() => setSidebarOpen((o) => !o)}
      />
      <div className="flex-1 flex overflow-hidden">
        <Sidebar
          open={sidebarOpen}
          platformAdmin={platformAdmin}
          onClose={() => setSidebarOpen(false)}
          userName={userName}
          onSignOut={handleSignOut}
          locale={locale}
        />
        <div
          className="flex-1 flex flex-col overflow-hidden relative"
          inert={sidebarOpen}
        >
          <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
            {children}
          </main>
        </div>
      </div>
    </div>
  )
}
