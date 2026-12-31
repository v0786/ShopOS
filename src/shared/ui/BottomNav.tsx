/**
 * D05 — Bottom navigation for the admin/field mobile shell.
 *
 * Fixed bottom bar on phone viewports (below 768px); hidden on tablet/desktop
 * where the shell sidebar/header navigation applies. Active item is highlighted
 * and every item calls the consumer's onChange (working implementation — no
 * disconnected navigation).
 */

import { t } from '../i18n/translations'
import { type Locale } from '../tokens'

const MD_QUERY = '(min-width: 768px)'

function isDesktopViewport(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia === 'undefined') {
    return false
  }
  return window.matchMedia(MD_QUERY).matches
}

export interface BottomNavItem {
  id: string
  label: string
  onClick?: () => void
}

export interface BottomNavProps {
  items: readonly BottomNavItem[]
  activeId: string
  onChange: (id: string) => void
  locale?: Locale
  className?: string
}

/** Mobile bottom navigation; returns null above the 768px tablet breakpoint. */
export function BottomNav({
  items,
  activeId,
  onChange,
  locale = 'en',
  className = '',
}: BottomNavProps) {
  if (isDesktopViewport()) return null

  return (
    <nav
      role="navigation"
      aria-label={t(locale, 'bottomNav.label')}
      className={['fixed bottom-0 left-0 right-0 z-[100] flex flex-col', className]
        .filter(Boolean)
        .join(' ')}
      style={{
        borderTop: '1px solid var(--udbhav-border, #e7e5e4)',
        backgroundColor: 'var(--udbhav-surface, #ffffff)',
        color: 'var(--udbhav-foreground, #1c1917)',
        boxShadow: 'var(--udbhav-shadowSm, 0 1px 2px 0 rgb(0 0 0 / 0.05))',
      }}
    >
      <div className="flex flex-nowrap overflow-x-auto gap-1 px-2 pb-3 pt-4">
        {items.map((item) => {
          const active = item.id === activeId
          return (
            <button
              key={item.id}
              type="button"
              aria-current={active ? 'true' : undefined}
              onClick={() => {
                onChange(item.id)
                item.onClick?.()
              }}
              className={[
                'min-h-11 min-w-11 shrink-0 rounded-lg px-3 py-2 text-xs font-medium flex flex-col items-center gap-0.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2',
                'hover:bg-[color:var(--udbhav-surfaceHover,#f5f5f4)]',
              ]
                .filter(Boolean)
                .join(' ')}
              style={{
                backgroundColor: active ? 'var(--udbhav-primary, #15803d)' : 'transparent',
                color: active ? 'var(--udbhav-inverse, #ffffff)' : 'var(--udbhav-foregroundSecondary, #57534e)',
                outlineColor: 'var(--udbhav-borderFocus, #15803d)',
              }}
            >
              {item.label}
            </button>
          )
        })}
      </div>
    </nav>
  )
}
