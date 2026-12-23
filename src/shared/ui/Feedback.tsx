export type StatusTone = 'success' | 'warning' | 'error' | 'info'

const TONE_MAP: Record<StatusTone, { symbol: string; bgVar: string; fgVar: string }> = {
  success: {
    symbol: '✓',
    bgVar: 'var(--udbhav-successBackground, #f0fdf4)',
    fgVar: 'var(--udbhav-success, #15803d)',
  },
  warning: {
    symbol: '!',
    bgVar: 'var(--udbhav-warningBackground, #fbfbdc)',
    fgVar: 'var(--udbhav-warning, #ca8a04)',
  },
  error: {
    symbol: '×',
    bgVar: 'var(--udbhav-errorBackground, #fef2f2)',
    fgVar: 'var(--udbhav-error, #dc2626)',
  },
  info: {
    symbol: 'i',
    bgVar: 'var(--udbhav-infoBackground, #eff6ff)',
    fgVar: 'var(--udbhav-info, #2563eb)',
  },
}

export interface StatusBadgeProps {
  tone: StatusTone
  label: string
  className?: string
}

/** Status indicator pairing icon + text label (never color alone). */
export function StatusBadge({ tone, label, className = '' }: StatusBadgeProps) {
  const t = TONE_MAP[tone]
  return (
    <span
      className={[
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      style={{ backgroundColor: t.bgVar, color: t.fgVar }}
    >
      <span aria-hidden="true" className="font-bold">
        {t.symbol}
      </span>
      <span>{label}</span>
    </span>
  )
}

export interface NotificationBannerProps {
  tone: StatusTone
  title: string
  message?: string
  onDismiss?: () => void
}

/** Accessible toast/notification banner using assertive alert for errors and polite status otherwise. */
export function NotificationBanner({
  tone,
  title,
  message,
  onDismiss,
}: NotificationBannerProps) {
  const t = TONE_MAP[tone]
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      aria-live={tone === 'error' ? 'assertive' : 'polite'}
      className="flex items-start justify-between gap-3 rounded-md p-3 text-sm"
      style={{
        backgroundColor: t.bgVar,
        color: 'var(--udbhav-foreground, #1c1917)',
        border: `1px solid ${t.fgVar}`,
      }}
    >
      <div className="flex items-start gap-2">
        <span aria-hidden="true" className="font-bold" style={{ color: t.fgVar }}>
          {t.symbol}
        </span>
        <div>
          <p className="font-semibold">{title}</p>
          {message && (
            <p className="mt-0.5 text-xs" style={{ color: 'var(--udbhav-foregroundSecondary, #57534e)' }}>
              {message}
            </p>
          )}
        </div>
      </div>
      {onDismiss && (
        <button
          type="button"
          aria-label="Dismiss notification"
          onClick={onDismiss}
          className="min-h-9 min-w-9 rounded px-2 text-xs cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2"
          style={{ outlineColor: 'var(--udbhav-borderFocus, #22c55e)' }}
        >
          ×
        </button>
      )}
    </div>
  )
}
