/**
 * UX-10 — Error and offline states.
 *
 * An offline/online indicator that subscribes to the browser's
 * `online`/`offline` events and shows a banner when the network is
 * unavailable. Used alongside the shared StatePanel error/offline variants
 * (D03) so users are always aware of connectivity state.
 */

import { useEffect, useState } from 'react'

export interface OfflineIndicatorProps {
  /** Message shown when offline. */
  offlineMessage?: string
  /** CSS class added to the banner when offline. */
  className?: string
}

/** Banner shown while the browser reports the network is offline. */
export function OfflineIndicator({
  offlineMessage = 'You are offline. Changes will sync when you reconnect.',
  className,
}: OfflineIndicatorProps) {
  const [isOnline, setIsOnline] = useState(
    typeof navigator === 'undefined' || typeof navigator.onLine !== 'boolean'
      ? true
      : navigator.onLine,
  )

  useEffect(() => {
    const onOnline = () => setIsOnline(true)
    const onOffline = () => setIsOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  if (isOnline) return null
  return (
    <div
      role="status"
      aria-live="polite"
      className={[
        'fixed top-0 left-0 right-0 z-50 px-4 py-2 text-center text-xs font-medium',
        'bg-amber-900 text-amber-100 border border-amber-700',
        className ?? '',
      ].join(' ')}
    >
      {offlineMessage}
    </div>
  )
}
