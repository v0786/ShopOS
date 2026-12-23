import { useEffect, type KeyboardEvent } from 'react'

/**
 * POS keyboard shortcuts for counter workflows.
 * - F2: focus product search
 * - F8: complete checkout
 * - Escape: cancel / close
 */
export interface PosShortcutHandlers {
  onFocusSearch: () => void
  onCheckout: () => void
  onCancel: () => void
}

export function usePosShortcuts({
  onFocusSearch,
  onCheckout,
  onCancel,
}: PosShortcutHandlers) {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault()
        onFocusSearch()
      } else if (e.key === 'F8') {
        e.preventDefault()
        onCheckout()
      } else if (e.key === 'Escape') {
        e.preventDefault()
        onCancel()
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [onFocusSearch, onCheckout, onCancel])
}
