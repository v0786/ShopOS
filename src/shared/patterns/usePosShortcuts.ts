import { useEffect } from 'react'

export interface PosShortcutHandlers {
  onFocusSearch?: () => void
  onCheckout?: () => void
  onCancel?: () => void
}

/** Keyboard shortcuts for fast billing counter operation (F2 search, F8 checkout, Escape cancel). */
export function usePosShortcuts(handlers: PosShortcutHandlers, enabled = true) {
  useEffect(() => {
    if (!enabled) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat || e.isComposing || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
      if (document.querySelector('dialog[open], [role="dialog"][aria-modal="true"]')) return
      if (e.key === 'F2' && handlers.onFocusSearch) {
        e.preventDefault()
        handlers.onFocusSearch()
      } else if (e.key === 'F8' && handlers.onCheckout) {
        e.preventDefault()
        handlers.onCheckout()
      } else if (e.key === 'Escape' && handlers.onCancel) {
        handlers.onCancel()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [enabled, handlers])
}
