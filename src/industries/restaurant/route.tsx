// P09 R01 — Restaurant & Cafe menu & stock route.
//
// Entry point for restaurant/cafe workflows: menu catalogue, item cards with
// modifiers, and ingredient stock receipt. Wired to shared E04/E05 engines
// via the typed Supabase restaurant adapter (RLS-protected reads + trusted
// post_stock_receipt RPC). No raw SQL / no execute_sql in the production path.
import { useState, useEffect, useCallback } from 'react'
import { useWorkspace } from '../../app/providers/workspace-provider'
import { useNavigate } from '../../app/router'
import { Button, NotificationBanner } from '../../shared/ui'
import { StatePanel } from '../../shared/patterns'
import { t } from '../../shared/i18n/translations'
import { type Locale } from '../../shared/tokens'
import { authService } from '../../features/auth/authService'
import {
  MenuCatalogue,
  MenuItemCard,
  MenuCategoryPicker,
  type MenuItemRow,
} from './index'
import { getMenuItemsSupabase } from './service.supabase'

export function RestaurantRoute({ locale }: { locale: Locale }) {
  const context = useWorkspace()
  const organization = context?.workspace?.organization
  const store = context?.store
  const navigate = useNavigate()
  const [view, setView] = useState<'menu' | 'categories' | 'receive'>('menu')
  const [selectedItem, setSelectedItem] = useState<MenuItemRow | null>(null)
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null)
  const [menuItems, setMenuItems] = useState<MenuItemRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [infoMessage, setInfoMessage] = useState<string | null>(null)

  const loadData = useCallback(async () => {
    if (!organization || !store) {
      setMenuItems([])
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const user = await authService.getCurrentUser()
      const rows = await getMenuItemsSupabase(user?.id, organization.id, store.id, selectedCategory)
      setMenuItems(rows)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load menu')
      setMenuItems([])
    } finally {
      setLoading(false)
    }
  }, [organization, store, selectedCategory])

  useEffect(() => {
    loadData()
  }, [loadData])

  // Listen for workspace changes
  useEffect(() => {
    const handleWorkspaceChange = () => { void loadData() }
    window.addEventListener('shopos.workspace-changed', handleWorkspaceChange)
    return () => window.removeEventListener('shopos.workspace-changed', handleWorkspaceChange)
  }, [loadData])

  if (!context) {
    return <StatePanel kind="loading" title={t(locale, 'state.loading')} />
  }

  if (!organization || !store) {
    return (
      <div className="space-y-4">
        <StatePanel
          kind="permissionDenied"
          title={t(locale, 'state.permissionDenied')}
          description="Select a workspace and branch before using Restaurant & Cafe."
        />
        <div className="flex justify-end">
          <Button variant="primary" size="sm" onClick={() => navigate('/onboarding')}>
            {t(locale, 'common.submit')}
          </Button>
        </div>
      </div>
    )
  }

  const handleSelectItem = (item: MenuItemRow) => {
    setSelectedItem(item)
  }

  const handleAddToOrder = (_selection: { itemId: string; modifierSelections: Record<string, string[]> }) => {
    // P09 R01 does not post restaurant orders; keep the UI honest and avoid a
    // fabricated success state. The menu card remains a catalogue/preview.
    setInfoMessage('Adding menu items to an order is not available in this build. Use the POS/billing flow to place orders.')
    setSelectedItem(null)
  }

  const visibleCategories = Array.from(
    new Map(
      menuItems
        .filter((item) => item.category)
        .map((item) => [item.category as string, { id: item.category as string, name: item.category as string, sortOrder: 0 }]),
    ).values(),
  )

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
            Restaurant & Cafe
          </h1>
          <p className="text-sm text-[var(--udbhav-foregroundSecondary,#57534e)]">
            {organization.name} · {store.name}
          </p>
        </div>
        <div className="flex gap-2">
          {view !== 'menu' && (
            <Button variant="ghost" size="sm" onClick={() => setView('menu')}>
              Back to Menu
            </Button>
          )}
          <Button variant="secondary" size="sm" onClick={() => setView('categories')}>
            Categories
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setView('receive')}>
            Receive Stock
          </Button>
        </div>
      </div>

      {error && (
        <NotificationBanner tone="error" title="Error" message={error} />
      )}
      {infoMessage && (
        <NotificationBanner tone="info" title="Not available" message={infoMessage} />
      )}

      {view === 'menu' && (
        <div className="space-y-4">
          {loading ? (
            <StatePanel kind="loading" title={t(locale, 'state.loading')} />
          ) : menuItems.length === 0 ? (
            <StatePanel
              kind="empty"
              title="No menu items available"
              description="Active menu products for this branch will appear here. Stock receipts use the shared stock ledger; posting a receipt from this screen is not available yet."
            />
          ) : (
            <MenuCatalogue items={menuItems} locale={locale} onSelect={handleSelectItem} />
          )}
        </div>
      )}
      {selectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-lg border border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surface,#ffffff)] p-4 shadow-xl">
            <MenuItemCard
              item={selectedItem}
              locale={locale}
              onAdd={handleAddToOrder}
            />
            <div className="mt-4 flex justify-end">
              <Button variant="ghost" size="sm" onClick={() => setSelectedItem(null)}>
                {t(locale, 'common.close')}
              </Button>
            </div>
          </div>
        </div>
      )}
      {view === 'categories' && (
        visibleCategories.length > 0 ? (
          <MenuCategoryPicker
            categories={visibleCategories}
            locale={locale}
            value={selectedCategory}
            onChange={(id) => {
              setSelectedCategory(id)
              setView('menu')
            }}
          />
        ) : (
          <StatePanel
            kind="empty"
            title="No categories available"
            description="Menu categories are shown from active branch menu items. None are available for this branch yet."
          />
        )
      )}
      {view === 'receive' && (
        <div className="space-y-4">
          <h2 className="text-lg font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
            Receive Ingredients
          </h2>
          <p className="text-sm text-[var(--udbhav-foregroundSecondary,#57534e)]">
            Ingredient stock receipts post through the shared E05 post_stock_receipt RPC (batch/expiry supported).
            Posting a receipt from this screen is not available in this build; use the stock receipt workflow when it is enabled.
          </p>
          <NotificationBanner
            tone="warning"
            title="Receipt posting unavailable"
            message="This build does not fabricate a stock receipt. No inventory was posted."
          />
          <Button variant="primary" size="sm" onClick={() => setView('menu')}>
            Back to Menu
          </Button>
        </div>
      )}
    </div>
  )
}
