import type { ReactNode } from 'react'
import { t } from '../i18n/translations'
import { type Locale } from '../tokens'
import { Button, NotificationBanner } from '../ui'

export type WorkflowStateKind = 'loading' | 'empty' | 'error' | 'offline' | 'permissionDenied'

export interface StatePanelProps {
  kind: WorkflowStateKind
  locale?: Locale
  title?: string
  description?: string
  onRetry?: () => void
  action?: ReactNode
}

/** Unified workflow state surface (loading, empty, error, offline draft warning, permission denied). */
export function StatePanel({
  kind,
  locale = 'en',
  title,
  description,
  onRetry,
  action,
}: StatePanelProps) {
  if (kind === 'loading') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex items-center gap-3 rounded-md p-6 text-sm"
        style={{
          backgroundColor: 'var(--udbhav-backgroundSecondary, #fafafa)',
          color: 'var(--udbhav-foregroundSecondary, #57534e)',
          border: '1px solid var(--udbhav-border, #e7e5e4)',
        }}
      >
        <span
          aria-hidden="true"
          className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
        <span>{title ?? t(locale, 'state.loading')}</span>
      </div>
    )
  }

  if (kind === 'offline') {
    return (
      <NotificationBanner
        tone="warning"
        title={title ?? t(locale, 'state.offline')}
        message={description}
      />
    )
  }

  if (kind === 'permissionDenied') {
    return (
      <NotificationBanner
        tone="error"
        title={title ?? t(locale, 'state.permissionDenied')}
        message={description}
      />
    )
  }

  if (kind === 'error') {
    return (
      <div className="space-y-3">
        <NotificationBanner
          tone="error"
          title={title ?? t(locale, 'state.error')}
          message={description}
        />
        {onRetry && (
          <Button variant="secondary" size="sm" onClick={onRetry}>
            {t(locale, 'common.retry')}
          </Button>
        )}
      </div>
    )
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center gap-3 rounded-md p-6 text-center text-sm"
      style={{
        backgroundColor: 'var(--udbhav-backgroundSecondary, #fafafa)',
        color: 'var(--udbhav-foregroundSecondary, #57534e)',
        border: '1px solid var(--udbhav-border, #e7e5e4)',
      }}
    >
      <p className="font-medium" style={{ color: 'var(--udbhav-foreground, #1c1917)' }}>
        {title ?? t(locale, 'state.empty')}
      </p>
      {description && <p className="text-xs">{description}</p>}
      {action}
    </div>
  )
}
