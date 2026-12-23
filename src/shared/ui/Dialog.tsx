import { useEffect, useLayoutEffect, useId, useRef, type ReactNode } from 'react'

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
  const panelRef = useRef<HTMLDialogElement>(null)

  useLayoutEffect(() => {
    const panel = panelRef.current
    if (!open || !panel) return
    const trigger = document.activeElement
    // Native modals contain keyboard focus and make the rest of the page inert.
    if (panel.showModal) panel.showModal()
    else panel.setAttribute('open', '')
    return () => {
      panel.close?.()
      if (trigger instanceof HTMLElement) trigger.focus()
    }
  }, [open])

  useEffect(() => {
    if (!open || panelRef.current?.showModal) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <dialog
      ref={panelRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (!closeOnBackdrop || event.target !== event.currentTarget) return
        const rect = event.currentTarget.getBoundingClientRect()
        if (event.clientX < rect.left || event.clientX > rect.right ||
            event.clientY < rect.top || event.clientY > rect.bottom) onClose()
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-lg p-5 shadow-xl backdrop:bg-black/55"
      style={{
        backgroundColor: 'var(--udbhav-surface, #ffffff)',
        color: 'var(--udbhav-foreground, #1c1917)',
        border: '1px solid var(--udbhav-border, #e7e5e4)',
        outlineColor: 'var(--udbhav-borderFocus, #15803d)',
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
    </dialog>
  )
}
