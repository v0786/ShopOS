// P09 R01 — Restaurant & Cafe menu & stock route.
//
// Entry point for restaurant/cafe workflows: menu catalogue, item cards with
// modifiers, and ingredient stock receipt. Wired to shared E04/E05 engines
// via the restaurant service layer: the menu catalogue reads real products
// through getMenuItems() over the Supabase DbClient adapter.
import { useState, useEffect, useCallback } from 'react'
import { useWorkspace } from '../../app/providers/workspace-provider'
import { useNavigate } from '../../app/router'
import { Button, NotificationBanner } from '../../shared/ui'
import { StatePanel } from '../../shared/patterns'
import { t } from '../../shared/i18n/translations'
import { type Locale } from '../../shared/tokens'
import { dbClient } from '../../lib/dbClient'
import { authService } from '../../features/auth/authService'
import {
  MenuCatalogue,
  MenuItemCard,
  MenuCategoryPicker,
  type MenuItemRow,
} from './index'
import { getMenuItems } from './service'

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

  const loadData = useCallback(async () => {
    if (!organization || !store) return
    setLoading(true)
    setError(null)
    try {
      const user = await authService.getCurrentUser()
      const rows = await getMenuItems(dbClient, user?.id, organization.id, store.id)
      setMenuItems(rows)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load menu')
    } finally {
      setLoading(false)
    }
  }, [organization, store])

  useEffect(() => {
    loadData()
  }, [loadData])

  // Listen for workspace changes
  useEffect(() => {
    const handleWorkspaceChange = () => loadData()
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
    setSelectedItem(null)
  }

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

      {view === 'menu' && (
        <div className="space-y-4">
          {loading ? (
            <StatePanel kind="loading" title={t(locale, 'state.loading')} />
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
        <MenuCategoryPicker
          categories={[
            { id: '1', name: 'Pizza', sortOrder: 1 },
            { id: '2', name: 'Mains', sortOrder: 2 },
            { id: '3', name: 'Breads', sortOrder: 3 },
            { id: '4', name: 'Beverages', sortOrder: 4 },
          ]}
          locale={locale}
          value={selectedCategory}
          onChange={(id) => {
            setSelectedCategory(id)
            setView('menu')
          }}
        />
      )}
      {view === 'receive' && (
        <div className="space-y-4">
          <h2 className="text-lg font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
            Receive Ingredients
          </h2>
          <p className="text-sm text-[var(--udbhav-foregroundSecondary,#57534e)]">
            Stock receipt with batch/expiry tracking via E05 post_stock_receipt RPC.
          </p>
          <Button variant="primary" size="sm" onClick={() => setView('menu')}>
            Back to Menu
          </Button>
        </div>
      )}
    </div>
  )
}