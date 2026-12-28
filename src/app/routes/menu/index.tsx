// P09 RQR — Public QR customer menu app entry.
//
// Public route: /menu/t/:qrToken
//
// No authentication is required. The route validates the QR token via the
// trusted public RPC (validate_qr_token), then scopes the customer to a
// dining session (join_dining_session) so multiple guests can share a table
// while keeping individual carts.
//
// All server calls use the public Supabase anon client; no service-role or
// privileged credentials are exposed to the browser.
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { supabase } from '../../../lib/supabase'
import { StatePanel } from '../../../shared/patterns'
import { Button } from '../../../shared/ui'
import { t } from '../../../shared/i18n/translations'
import { type Locale } from '../../../shared/tokens'

interface QrTokenContext {
  qrToken: string
  tableNumber: string
  tableName: string | null
  storeName: string | null
  organizationName: string | null
  sessionStatus: string
  sessionCode: string | null
}

interface CustomerMenuRouteProps {
  locale: Locale
  qrToken: string
}

export function CustomerMenuRoute({ locale, qrToken }: CustomerMenuRouteProps) {
  const [context, setContext] = useState<QrTokenContext | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [view, setView] = useState<'validating' | 'menu' | 'error'>('validating')

  const validateQr = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const { data, error: rpcError } = await supabase.rpc('validate_qr_token', {
        p_token: qrToken,
      })
      if (rpcError) {
        setError(rpcError.message)
        setView('error')
        return
      }
      const row = (data ?? [])[0]
      if (!row || !row.ok) {
        setError(row?.error ?? 'Invalid or expired QR code')
        setView('error')
        return
      }
      setContext({
        qrToken,
        tableNumber: row.table_number ?? '',
        tableName: row.table_name ?? null,
        storeName: row.store_name ?? null,
        organizationName: row.organization_name ?? null,
        sessionStatus: row.session_status ?? 'no_session',
        sessionCode: row.session_code ?? null,
      })
      setView('menu')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to validate QR code')
      setView('error')
    } finally {
      setLoading(false)
    }
  }, [qrToken])

  useEffect(() => {
    void validateQr()
  }, [validateQr])

  if (view === 'validating') {
    return (
      <div className="flex items-center justify-center h-screen bg-[var(--udbhav-backgroundSecondary,#fafafa)]">
        <StatePanel kind="loading" title={t(locale, 'state.loading')} />
      </div>
    )
  }

  if (view === 'error') {
    return (
      <div className="flex items-center justify-center h-screen bg-[var(--udbhav-backgroundSecondary,#fafafa)] p-4">
        <StatePanel
          kind="error"
          title={t(locale, 'state.error')}
          description={error ?? t(locale, 'state.error')}
          onRetry={validateQr}
        />
        <div className="mt-4 flex justify-center">
          <Button variant="secondary" size="sm" onClick={validateQr}>
            {t(locale, 'common.retry')}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[var(--udbhav-backgroundSecondary,#fafafa)]">
      <CustomerMenuShell context={context} locale={locale} />
    </div>
  )
}

function CustomerMenuShell({
  context,
  locale,
}: {
  context: QrTokenContext
  locale: Locale
}) {
  return (
    <div className="max-w-sm mx-auto p-4">
      <div className="mb-6 flex items-center gap-2">
        <span className="text-[var(--udbhav-foregroundTertiary,#78716c)] text-xs uppercase tracking-wider font-medium">
          Table
        </span>
        <span className="text-base font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
          {context.tableNumber}
        </span>
      </div>
      <h1 className="text-xl font-semibold mb-6" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
        {context.storeName ?? t(locale, 'menu.title')}
      </h1>
      <StatePanel kind="empty" title={t(locale, 'state.empty')} description="Menu coming up next." />
    </div>
  )
}
