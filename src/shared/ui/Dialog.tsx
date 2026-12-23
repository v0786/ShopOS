import { useEffect, useId, useRef, type ReactNode } from 'react'

export interface DialogProps {
  open: boolean
  title: string
  description?: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  closeOnBackdrop?: boolean
}

export function Dialog({
  open,
  title,
  description,
  onClose,
  children,
  footer,
  closeOnBackdrop = true,
}: DialogProps) {
  const titleId = useId()
  const descId = useId()
  const panelRef = useRef<HTMLDivElement>(null)

  // Focus trap: cycle focus within dialog when open
  useEffect(() => {
    if (!open) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
        return
      }
      if (e.key === 'Tab') {
        const focusable = panelRef.current?.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        )
        if (!focusable || focusable.length === 0) return
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    window.addEventListener('keydown', handleKey)
    panelRef.current?.focus()
    return () => window.removeEventListener('keydown', handleKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(10, 9, 8, 0.55)', zIndex: 300 }}
      onClick={(e) => {
        if (closeOnBackdrop && e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        className="w-full max-w-lg rounded-lg p-5 shadow-xl focus-visible:outline-2 focus-visible:outline-offset-2"
        style={{
          backgroundColor: 'var(--udbhav-surface, #ffffff)',
          color: 'var(--udbhav-foreground, #1c1917)',
          border: '1px solid var(--udbhav-border, #e7e5e4)',
          outlineColor: 'var(--udbhav-borderFocus, #22c55e)',
        }}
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
            aria-label="Close dialog"
            onClick={onClose}
            className="min-h-9 min-w-9 rounded px-2 py-1 text-sm cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2"
            style={{
              color: 'var(--udbhav-foregroundSecondary, #57534e)',
              outlineColor: 'var(--udbhav-borderFocus, #22c55e)',
            }}
          >
            ×
          </button>
        </div>
        <div className="text-sm">{children}</div>
        {footer && <div className="mt-5 flex flex-wrap justify-end gap-2">{footer}</div>}
      </div>
    </div>
  )
}
