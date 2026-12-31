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
import { Button, Dialog } from '../../../shared/ui'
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
  modifier_groups: Array<{
    id: string
    name: string
    required: boolean
    minSelection: number
    maxSelection: number
    options: Array<{
      id: string
      name: string
      priceDelta: number
      isDefault: boolean
      available: boolean
    }>
  }>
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
  // Customization sheet state
  const [customizing, setCustomizing] = useState<MenuItem | null>(null)
  const [modifierSelections, setModifierSelections] = useState<Record<string, string[]>>({})
  const [customizeQty, setCustomizeQty] = useState(1)
  // Order submission state
  const [orderView, setOrderView] = useState<'idle' | 'submitting' | 'confirmed' | 'error'>('idle')
  const [orderResult, setOrderResult] = useState<{
    orderId: string
    saleId: string
    tableNumber: string
    total: number
    paymentMethod: string
    kitchenStatus: string
  } | null>(null)
  const [orderError, setOrderError] = useState<string | null>(null)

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
            modifier_groups: Array.isArray(m.modifier_groups) ? m.modifier_groups : [],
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

  const openCustomize = (item: MenuItem) => {
    setModifierSelections({})
    setCustomizeQty(1)
    setCustomizing(item)
  }

  const closeCustomize = () => {
    setCustomizing(null)
    setModifierSelections({})
    setCustomizeQty(1)
  }

  const toggleModifier = (groupId: string, optionId: string) => {
    const group = customizing?.modifier_groups.find((g) => g.id === groupId)
    if (!group) return
    const next = { ...modifierSelections }
    const selected = next[groupId] ?? []
    if (selected.includes(optionId)) {
      next[groupId] = selected.filter((id) => id !== optionId)
    } else if (group.maxSelection <= 1) {
      next[groupId] = [optionId]
    } else if (selected.length < group.maxSelection) {
      next[groupId] = [...selected, optionId]
    }
    setModifierSelections(next)
  }

  const isModifierSelected = (groupId: string, optionId: string) =>
    (modifierSelections[groupId] ?? []).includes(optionId)

  const modifiersPrice = () => {
    if (!customizing) return 0
    return customizing.modifier_groups.reduce((sum, g) => {
      return (
        sum +
        (modifierSelections[g.id] ?? []).reduce(
          (oSum, oid) => oSum + (g.options.find((o) => o.id === oid)?.priceDelta ?? 0),
          0,
        )
      )
    }, 0)
  }

  const addCustomizedToCart = () => {
    if (!customizing) return
    cartStore.add({
      productId: customizing.product_id,
      name: customizing.name,
      pricePaise: customizing.price_paise + modifiersPrice(),
      quantity: customizeQty,
      modifierSelections,
    })
    closeCustomize()
  }

  const submitOrder = async () => {
    const lines = cartStore.lines()
    if (lines.length === 0) return
    if (!context?.guestToken) {
      setOrderError('Guest session is not active')
      setOrderView('error')
      return
    }

    setOrderView('submitting')
    setOrderError(null)
    try {
      const idempotencyKey = crypto.randomUUID()
      const { data, error: rpcError } = await supabase.rpc('place_customer_order', {
        p_guest_token: context.guestToken,
        p_customer_name: 'Guest Customer',
        p_customer_phone: null,
        p_payment_method: 'cash',
        p_items: JSON.stringify(
          lines.map((l) => ({
            product_id: l.productId,
            quantity: l.quantity,
            modifier_selections: l.modifierSelections,
            special_instructions: l.specialInstructions ?? '',
          })),
        ),
        p_idempotency_key: idempotencyKey,
      })
      if (rpcError) {
        setOrderError(rpcError.message)
        setOrderView('error')
        return
      }
      const row = (data ?? [])[0]
      if (!row || !row.ok) {
        setOrderError(row?.error ?? 'Order could not be placed')
        setOrderView('error')
        return
      }
      setOrderResult({
        orderId: row.order_id,
        saleId: row.sale_id,
        tableNumber: row.table_number ?? context.tableNumber,
        total: Number(row.total ?? 0),
        paymentMethod: row.payment_method ?? 'cash',
        kitchenStatus: row.kitchen_status ?? 'pending',
      })
      setOrderView('confirmed')
      cartStore.clear()
    } catch (err) {
      setOrderError(err instanceof Error ? err.message : 'Order submission failed')
      setOrderView('error')
    }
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
              <DishCard
                key={item.product_id}
                item={item}
                locale={locale}
                onAdd={() =>
                  item.modifier_groups.length > 0 ? openCustomize(item) : addToCart(item)
                }
              />
            ))
          )}
        </div>

        <CartBar locale={locale} onCheckout={submitOrder} />
        {(customizing && (
          <Dialog open={Boolean(customizing)} onOpenChange={closeCustomize}>
            <Dialog.Trigger asChild>
              <button />
            </Dialog.Trigger>
            <Dialog.Content className="p-0 max-w-[calc(100vw-2rem)]">
              <DishDetailsDialog
                item={customizing}
                locale={locale}
                selections={modifierSelections}
                qty={customizeQty}
                onToggle={toggleModifier}
                onChangeQty={setCustomizeQty}
                onAdd={addCustomizedToCart}
                onClose={closeCustomize}
              />
            </Dialog.Content>
          </Dialog>
        ))}
        {orderView === 'confirmed' && orderResult && (
          <div className="mt-6 rounded-xl border border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surface,#ffffff)] p-4 shadow-lg">
            <div className="flex items-center gap-2 mb-2">
              <span className="w-8 h-8 rounded-full bg-[var(--udbhav-successBackground,#f0fdf4)] flex items-center justify-center">
                <span className="text-[var(--udbhav-success,#15803d)] font-bold">✓</span>
              </span>
              <h3 className="text-base font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
                Order placed
              </h3>
            </div>
            <p className="text-sm text-[var(--udbhav-foregroundSecondary,#57534e)] mb-3">
              Order #{orderResult.orderId.slice(-4)} · {orderResult.tableNumber}
            </p>
            <p className="text-xs text-[var(--udbhav-foregroundTertiary,#78716c)] mb-1">
              Total
            </p>
            <p className="text-lg font-bold tabular-nums mb-3" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
              {formatPrice(orderResult.total)}
            </p>
            <p className="text-xs text-[var(--udbhav-foregroundTertiary,#78716c)] mb-3">
              Payment: {orderResult.paymentMethod} · Kitchen: {orderResult.kitchenStatus}
            </p>
            <Button variant="outline" size="sm" onClick={() => setOrderView('idle')}>
              Order more
            </Button>
          </div>
        )}
        {orderView === 'error' && (
          <div className="mt-6 rounded-xl border border-[var(--udbhav-error,#dc2626)] bg-[var(--udbhav-errorBackground,#fffafa)] p-4">
            <h3 className="text-sm font-semibold text-[var(--udbhav-error,#dc2626)] mb-1">
              Order failed
            </h3>
            <p className="text-xs text-[var(--udbhav-foregroundSecondary,#57534e)] mb-3">
              {orderError ?? 'Unable to place order'}
            </p>
            <Button variant="secondary" size="sm" onClick={() => setOrderView('idle')}>
              {t(locale, 'common.retry')}
            </Button>
          </div>
        )}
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

function CartBar({
  locale,
  onCheckout,
}: {
  locale: Locale
  onCheckout: () => void
}) {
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
        <Button variant="primary" size="sm" onClick={onCheckout}>
          {t(locale, 'common.submit')}
        </Button>
      </div>
    </div>
  )
}

function DishDetailsDialog({
  item,
  locale,
  selections,
  qty,
  onToggle,
  onChangeQty,
  onAdd,
  onClose,
}: {
  item: MenuItem
  locale: Locale
  selections: Record<string, string[]>
  qty: number
  onToggle: (groupId: string, optionId: string) => void
  onChangeQty: (v: number) => void
  onAdd: () => void
  onClose: () => void
}) {
  const formatPrice = (paise: number) => `₹${(paise / 100).toFixed(2)}`
  const totalPaise = item.price_paise + modifiersPriceFor(item, selections)
  return (
    <div className="bg-[var(--udbhav-surface,#ffffff)] p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-base font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
          {item.name}
        </h3>
        <Button variant="ghost" size="sm" onClick={onClose}>
          {t(locale, 'common.close')}
        </Button>
      </div>
      {item.description && (
        <p className="text-xs text-[var(--udbhav-foregroundTertiary,#78716c)] mb-3 line-clamp-2">
          {item.description}
        </p>
      )}
      {item.modifier_groups.length > 0 ? (
        <>
          <p className="text-xs font-medium mb-2" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
            Customize
          </p>
          <div className="space-y-3">
            {item.modifier_groups.map((group) => (
              <div key={group.id} className="space-y-1">
                <div className="flex items-baseline gap-2">
                  <label className="text-sm font-medium" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
                    {group.name}
                  </label>
                  {group.required && (
                    <span className="text-xs text-[var(--udbhav-error,#dc2626)]">*</span>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {group.options.map((opt) => {
                    const selected = isModifierSelectedFor(item.id, group.id, opt.id, selections)
                    return (
                      <Button
                        key={opt.id}
                        variant={selected ? 'primary' : 'ghost'}
                        size="sm"
                        disabled={!opt.available}
                        onClick={() => onToggle(group.id, opt.id)}
                        className={selected ? 'ring-2 ring-[var(--udbhav-primary,#15803d)]' : ''}
                      >
                        {opt.name}
                        {opt.priceDelta > 0 && (
                          <span className="ml-1 text-xs text-[var(--udbhav-foregroundTertiary,#78716c)]">
                            +{formatPrice(opt.priceDelta)}
                          </span>
                        )}
                      </Button>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        </>
      ) : null}
      <div className="mt-4 pt-3 border-t border-[var(--udbhav-border,#e7e5e4)] flex items-center justify-between">
        <div>
          <p className="text-xs text-[var(--udbhav-foregroundTertiary,#78716c)]">Total</p>
          <p className="text-base font-bold tabular-nums" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
            {formatPrice(totalPaise)}
          </p>
        </div>
        <Button
          variant="primary"
          size="sm"
          onClick={onAdd}
          disabled={!item.available}
        >
          {t(locale, 'menu.addToOrder')}
        </Button>
      </div>
      <div className="mt-2 flex items-end gap-2">
        <label className="text-xs text-[var(--udbhav-foregroundTertiary,#78716c)]">Qty</label>
        <Button variant="ghost" size="sm" onClick={() => onChangeQty(Math.max(1, qty - 1))}>
          −
        </Button>
        <span className="w-8 text-center text-sm">{qty}</span>
        <Button variant="ghost" size="sm" onClick={() => onChangeQty(qty + 1)}>
          +
        </Button>
      </div>
    </div>
  )
}

function modifiersPriceFor(
  item: MenuItem,
  selections: Record<string, string[]>,
): number {
  return item.modifier_groups.reduce((sum, g) => {
    return (
      sum +
      (selections[g.id] ?? []).reduce(
        (oSum, oid) => oSum + (g.options.find((o) => o.id === oid)?.priceDelta ?? 0),
        0,
      )
    )
  }, 0)
}

function isModifierSelectedFor(
  _itemId: string,
  groupId: string,
  optionId: string,
  selections: Record<string, string[]>,
): boolean {
  return (selections[groupId] ?? []).includes(optionId)
}

function formatPrice(paise: number) {
  return `₹${(paise / 100).toFixed(2)}`
}
