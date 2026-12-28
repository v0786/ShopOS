// P09 RQR — Public QR customer menu app entry.
//
// Public route: /menu/t/:qrToken
//
// No authentication is required. The route validates the QR token via the
// trusted public RPC (validate_qr_token), scopes the customer to a dining
// session (join_dining_session) so multiple guests can share a table while
// keeping individual carts, and fetches the server-authoritative menu via
// get_public_menu.
//
// All server calls use the public Supabase anon client; no service-role or
// privileged credentials are exposed to the browser.
import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../../lib/supabase'
import { StatePanel } from '../../../shared/patterns'
import { Button } from '../../../shared/ui'
import { t } from '../../../shared/i18n/translations'
import { type Locale } from '../../../shared/tokens'
import { cartStore } from './cart'

interface MenuItem {
  product_id: string
  name: string
  description: string
  category: string | null
  price_paise: number
  available: boolean
  prep_time_minutes: number
}

interface QrTokenContext {
  qrToken: string
  tableNumber: string
  tableName: string | null
  storeName: string | null
  organizationName: string | null
  sessionStatus: string
  sessionCode: string | null
  guestToken: string | null
}

interface CustomerMenuRouteProps {
  locale: Locale
  qrToken: string
}

export function CustomerMenuRoute({ locale, qrToken }: CustomerMenuRouteProps) {
  const [context, setContext] = useState<QrTokenContext | null>(null)
  const [menu, setMenu] = useState<MenuItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [view, setView] = useState<'validating' | 'menu' | 'error'>('validating')

  const validateAndLoad = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      // 1. Validate the QR token (public, no auth).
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

      const sessionCode = row.session_code ?? null

      // 2. Join the dining session to scope this guest (public, no auth).
      let guestToken: string | null = null
      if (sessionCode) {
        const { data: joinData, error: joinError } = await supabase.rpc('join_dining_session', {
          p_session_code: sessionCode,
          p_display_name: 'Guest',
        })
        if (joinError) {
          setError(joinError.message)
          setView('error')
          return
        }
        const joinRow = (joinData ?? [])[0]
        if (joinRow?.ok) {
          guestToken = joinRow.guest_token ?? null
        }
      }

      setContext({
        qrToken,
        tableNumber: row.table_number ?? '',
        tableName: row.table_name ?? null,
        storeName: row.store_name ?? null,
        organizationName: row.organization_name ?? null,
        sessionStatus: row.session_status ?? 'no_session',
        sessionCode,
        guestToken,
      })

      // 3. Fetch the server-authoritative menu for this session.
      if (sessionCode) {
        const { data: menuData, error: menuError } = await supabase.rpc('get_public_menu', {
          p_session_code: sessionCode,
        })
        if (menuError) {
          setError(menuError.message)
          setView('error')
          return
        }
        setMenu(
          (menuData ?? []).map((m: any) => ({
            product_id: m.product_id,
            name: m.name,
            description: m.description,
            category: m.category,
            price_paise: Number(m.price_paise ?? 0),
            available: Boolean(m.available),
            prep_time_minutes: Number(m.prep_time_minutes ?? 0),
          })),
        )
      }

      setView('menu')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load menu')
      setView('error')
    } finally {
      setLoading(false)
    }
  }, [qrToken])

  useEffect(() => {
    void validateAndLoad()
  }, [validateAndLoad])

  const addToCart = (item: MenuItem) => {
    if (!item.available) return
    cartStore.add({
      productId: item.product_id,
      name: item.name,
      pricePaise: item.price_paise,
      quantity: 1,
      modifierSelections: {},
    })
  }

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
          onRetry={validateAndLoad}
        />
        <div className="mt-4 flex justify-center">
          <Button variant="secondary" size="sm" onClick={validateAndLoad}>
            {t(locale, 'common.retry')}
          </Button>
        </div>
      </div>
    )
  }

  const categories = Array.from(new Set(menu.map((m) => m.category).filter(Boolean)))

  return (
    <div className="min-h-screen bg-[var(--udbhav-backgroundSecondary,#fafafa)]">
      <div className="mx-auto p-4">
        <div className="mb-6 flex items-center gap-2">
          <span className="text-[var(--udbhav-foregroundTertiary,#78716c)] text-xs uppercase tracking-wider font-medium">
            Table
          </span>
          <span className="text-base font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
            {context?.tableNumber}
          </span>
        </div>
        <h1 className="text-lg font-semibold mb-4" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
          {context?.storeName ?? t(locale, 'menu.title')}
        </h1>

        {categories.length > 0 ? (
          <div className="flex gap-2 overflow-x-auto pb-2 mb-4 scrollbar-hide">
            <Button
              variant="primary"
              size="sm"
              onClick={() => {}}
            >
              {t(locale, 'menu.allCategories')}
            </Button>
            {categories.map((cat) => (
              <Button key={cat} variant="ghost" size="sm" onClick={() => {}}>
                {cat}
              </Button>
            ))}
          </div>
        ) : null}

        <div className="space-y-3">
          {menu.length === 0 ? (
            <StatePanel kind="empty" title={t(locale, 'state.empty')} description={t(locale, 'menu.caption')} />
          ) : (
            menu.map((item) => (
              <DishCard key={item.product_id} item={item} locale={locale} onAdd={addToCart} />
            ))
          )}
        </div>

        <CartBar locale={locale} />
      </div>
    </div>
  )
}

function DishCard({
  item,
  locale,
  onAdd,
}: {
  item: MenuItem
  locale: Locale
  onAdd: (item: MenuItem) => void
}) {
  const formatPrice = (paise: number) => `₹${(paise / 100).toFixed(2)}`
  return (
    <div className="rounded-lg border border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surface,#ffffff)] p-4 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div className="flex-1 min-w-0">
          <h3 className="text-base font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
            {item.name}
          </h3>
          {item.description && (
            <p className="text-xs text-[var(--udbhav-foregroundTertiary,#78716c)] mt-0.5 line-clamp-2">
              {item.description}
            </p>
          )}
          <p className="text-sm font-medium tabular-nums mt-1" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
            {formatPrice(item.price_paise)}
          </p>
          {item.category && (
            <p className="text-xs text-[var(--udbhav-foregroundTertiary,#78716c)] mt-0.5">
              {item.category}
            </p>
          )}
          {item.prep_time_minutes && (
            <p className="text-xs text-[var(--udbhav-foregroundTertiary,#78716c)] mt-0.5">
              {t(locale, 'menu.prepTimeShort', { minutes: item.prep_time_minutes })}
            </p>
          )}
        </div>
        <div className="flex items-end gap-2">
          <span
            className={`text-xs font-medium px-2 py-0.5 rounded ${
              item.available
                ? 'bg-[var(--udbhav-successBackground,#f0fdf4)] text-[var(--udbhav-success,#15803d)]'
                : 'bg-[var(--udbhav-errorBackground,#fffafa)] text-[var(--udbhav-error,#dc2626)]'
            }`}
          >
            {item.available ? t(locale, 'menu.available') : t(locale, 'menu.unavailable')}
          </span>
          <Button
            variant="primary"
            size="sm"
            disabled={!item.available}
            onClick={() => (item.available ? onAdd(item) : undefined)}
          >
            {t(locale, 'menu.addToOrder')}
          </Button>
        </div>
      </div>
    </div>
  )
}

function CartBar({ locale }: { locale: Locale }) {
  const [count, setCount] = useState(cartStore.count())
  useEffect(() => {
    setCount(cartStore.count())
    const unsub = cartStore.onChange((lines) => setCount(lines.reduce((s, l) => s + l.quantity, 0)))
    return unsub
  }, [])
  if (count === 0) return null
  const total = cartStore.totalPaise()
  return (
    <div className="fixed bottom-0 left-0 right-0 bg-[var(--udbhav-surface,#ffffff)] border-t border-[var(--udbhav-border,#e7e5e4)] p-4 shadow-lg z-[var(--udbhav-z-index-sticky,200)]">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs text-[var(--udbhav-foregroundTertiary,#78716c)]">Cart</p>
          <p className="text-base font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
            {count} item{count !== 1 ? 's' : ''} · {formatPrice(total)}
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={() => {}}>
          {t(locale, 'common.submit')}
        </Button>
      </div>
    </div>
  )
}

function formatPrice(paise: number) {
  return `₹${(paise / 100).toFixed(2)}`
}
