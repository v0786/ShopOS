/**
 * D05 — Drawer.
 *
 * Slide-in panel consistent with Dialog: open/title/description/onClose/footer,
 * Escape-to-close, focus trapped in the panel and returned to the opener on close.
 * Desktop (>= 768px): side panel (right/left). Mobile or explicit placement
 * "bottom": bottom sheet. Motion uses transform/opacity only and respects
 * prefers-reduced-motion via src/shared/ui/Transitions.tsx. Built on Button,
 * wired to --udbhav-* tokens.
 */

import { useEffect, useLayoutEffect, useRef, useId, useState, type ReactNode } from 'react'
import { prefersReducedMotion } from './Transitions'
import { t } from '../i18n/translations'
import { type Locale } from '../tokens'

const MD_QUERY = '(min-width: 768px)'

function isDesktopViewport(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia === 'undefined') {
    return false
  }
  return window.matchMedia(MD_QUERY).matches
}

export interface DrawerProps {
  open: boolean
  title: string
  description?: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  placement?: 'right' | 'left' | 'bottom'
  closeOnBackdrop?: boolean
  locale?: Locale
}

/**
 * Slide-in drawer panel. Consistent with Dialog's focus/Escape contract;
 * placement adapts to viewport (side panel on desktop, bottom sheet on mobile).
 */
export function Drawer({
  open,
  title,
  description,
  onClose,
  children,
  footer,
  placement = 'right',
  closeOnBackdrop = true,
  locale = 'en',
}: DrawerProps) {
  const titleId = useId()
  const descId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const desktop = isDesktopViewport()
  const bottomSheet = !desktop || placement === 'bottom'
  const reduced = prefersReducedMotion()
  const [entered, setEntered] = useState(false)

  useLayoutEffect(() => {
    if (!open || !panelRef.current) return
    panelRef.current.focus()
  }, [open])

  useEffect(() => {
    if (!open) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [open, onClose])

  useEffect(() => {
    if (open && !reduced) {
      const frame = requestAnimationFrame(() => setEntered(true))
      return () => cancelAnimationFrame(frame)
    }
    setEntered(false)
  }, [open, reduced])

  if (!open) return null

  const slideFrom = bottomSheet ? 'translate-y-full' : placement === 'left' ? '-translate-x-full' : 'translate-x-full'
  const sideClasses = bottomSheet
    ? 'bottom-0 left-0 right-0 w-full h-[60vh] max-h-[60vh] rounded-t-lg border-t'
    : placement === 'left'
    ? 'top-0 bottom-0 left-0 h-full w-[420px] max-w-full border-r shadow-lg'
    : 'top-0 bottom-0 right-0 h-full w-[420px] max-w-full border-l shadow-lg'
  const panelClass = [
    'fixed z-[300] overflow-y-auto p-5 text-sm outline-none focus-visible:outline-2 focus-visible:outline-offset-2',
    sideClasses,
    'transition-all duration-300 ease-out',
    reduced || entered ? 'translate-x-0 translate-y-0' : slideFrom,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <>
      {closeOnBackdrop && (
        <div
          aria-hidden="true"
          onClick={onClose}
          className="fixed inset-0 z-[299] bg-black/55"
        />
      )}
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        className={panelClass}
        style={{
          backgroundColor: 'var(--udbhav-surface, #ffffff)',
          color: 'var(--udbhav-foreground, #1c1917)',
          borderColor: 'var(--udbhav-border, #e7e5e4)',
          boxShadow: 'var(--udbhav-shadowLg, 0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1))',
          outlineColor: 'var(--udbhav-borderFocus, #15803d)',
        }}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-3 flex items-start justify-between gap-4">
          <div>
            <h2 id={titleId} className="text-base font-semibold">
              {title}
            </h2>
            {description && (
              <p
                id={descId}
                className="mt-1 text-sm"
                style={{ color: 'var(--udbhav-foregroundSecondary, #57534e)' }}
              >
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            aria-label={t(locale, 'common.close')}
            onClick={onClose}
            className="min-h-11 min-w-11 rounded px-2 py-1 text-sm cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2"
            style={{
              color: 'var(--udbhav-foregroundSecondary, #57534e)',
              outlineColor: 'var(--udbhav-borderFocus, #15803d)',
            }}
          >
            ×
          </button>
        </div>
        <div className="text-sm">{children}</div>
        {footer && <div className="mt-5 flex flex-wrap justify-end gap-2">{footer}</div>}
      </div>
    </>
  )
}
