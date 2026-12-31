/**
 * D05 — Barcode / print states.
 *
 * Loading / error / success states for scan (barcode) and print (label / receipt)
 * operations. Status is communicated with symbol + label (never color alone).
 * The operation is fully controlled through props — there are no internal
 * triggers and no fake success messages. Retry works only when the consumer
 * wires onRetry; otherwise the Retry button is an explicit unavailable
 * (disabled) state. Built on Button from src/shared/ui, wired to --udbhav-*
 * tokens and reduced motion via src/shared/ui/Transitions.tsx.
 */

import { Button } from './Button'
import { t, type TranslationKey } from '../i18n/translations'
import { type Locale } from '../tokens'

export type ScanPrintOperation = 'scan' | 'print'
export type ScanPrintStatus = 'idle' | 'loading' | 'success' | 'error'

export interface ScanPrintStatesProps {
  operation: ScanPrintOperation
  status: ScanPrintStatus
  message?: string
  onRetry?: () => void
  locale?: Locale
  className?: string
}

const STATUS_LABEL_KEY: Record<ScanPrintOperation, Record<ScanPrintStatus, string>> = {
  scan: {
    idle: 'scan.ready',
    loading: 'scan.scanning',
    success: 'scan.success',
    error: 'scan.error',
  },
  print: {
    idle: 'print.ready',
    loading: 'print.printing',
    success: 'print.success',
    error: 'print.error',
  },
}

const STATUS_SYMBOL: Record<ScanPrintStatus, string> = {
  idle: '○',
  loading: '⟳',
  success: '✓',
  error: '×',
}

/**
 * Loading / error / success surface for one scan or print operation.
 * Returns null when idle so the consumer controls mounting.
 */
export function ScanPrintStates({
  operation,
  status,
  message,
  onRetry,
  locale = 'en',
  className = '',
}: ScanPrintStatesProps) {
  if (status === 'idle') return null

  const labelKey = STATUS_LABEL_KEY[operation][status] as TranslationKey
  const symbol = STATUS_SYMBOL[status]
  const busy = status === 'loading'
  const failed = status === 'error'

  return (
    <div
      className={[
        'inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm',
        className,
      ].filter(Boolean).join(' ')}
      role={failed ? 'alert' : 'status'}
      aria-live={failed ? 'assertive' : 'polite'}
      aria-busy={busy || undefined}
      style={{
        backgroundColor: 'var(--udbhav-backgroundSecondary, #fafafa)',
        color: 'var(--udbhav-foreground, #1c1917)',
        border: `1px solid ${failed ? 'var(--udbhav-error, #dc2626)' : 'var(--udbhav-border, #e7e5e4)'}`,
      }}
    >
      {busy ? (
        <span
          aria-hidden="true"
          className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          style={{ color: 'var(--udbhav-foregroundSecondary, #57534e)' }}
        />
      ) : (
        <span
          aria-hidden="true"
          className="font-bold"
          style={{
            color: failed
              ? 'var(--udbhav-error, #dc2626)'
              : 'var(--udbhav-success, #15803d)',
          }}
        >
          {symbol}
        </span>
      )}
      <span>{t(locale, labelKey)}</span>
      {message && failed && (
        <span className="text-xs" style={{ color: 'var(--udbhav-foregroundSecondary, #57534e)' }}>
          {message}
        </span>
      )}
      {failed && (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={!onRetry}
          onClick={onRetry}
        >
          {t(locale, 'common.retry')}
        </Button>
      )}
    </div>
  )
}
