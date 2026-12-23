// P09 R01 — Restaurant & Cafe frontend components.
//
// Menu catalogue, item cards, modifier selection and category picker wired to
// shared UI primitives, tokens and i18n. Data flows through the restaurant
// service layer over the shared E04/E05 engines.
import { useState } from 'react'
import { Button } from '../../shared/ui'
import { TextField } from '../../shared/ui/Field'
import { DataTable } from '../../shared/ui/DataTable'
import { StatusBadge } from '../../shared/ui/Feedback'
import { formatINR, formatQty, t } from '../../shared/patterns'
import { type Locale } from '../../shared/tokens'
import {
  MENU_UNITS,
  formatMenuQty,
  type MenuItem,
  type MenuItemRow,
  type ModifierGroup,
  type ModifierOption,
} from './types'

export interface MenuCatalogueProps {
  items: MenuItemRow[]
  locale: Locale
  onSelect: (item: MenuItemRow) => void
}

export function MenuCatalogue({ items, locale, onSelect }: MenuCatalogueProps) {
  const columns = [
    { key: 'name', header: t(locale, 'menu.name'), render: (r: MenuItemRow) => r.name },
    { key: 'category', header: t(locale, 'menu.category'), render: (r) => r.category ?? '—' },
    {
      key: 'price',
      header: t(locale, 'menu.price'),
      numeric: true,
      render: (r) => formatINR(r.price / 100, locale),
    },
    {
      key: 'prep',
      header: t(locale, 'menu.prepTime'),
      numeric: true,
      render: (r) => `${r.prepTimeMinutes} min`,
    },
    {
      key: 'modifiers',
      header: t(locale, 'menu.modifiers'),
      numeric: true,
      render: (r) => String(r.modifierCount),
    },
    {
      key: 'status',
      header: t(locale, 'menu.status'),
      render: (r) => (
        <StatusBadge
          tone={r.available ? 'success' : 'warning'}
          label={r.available ? t(locale, 'menu.available') : t(locale, 'menu.unavailable')}
        />
      ),
    },
  ]

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <h2 className="text-xl font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
          {t(locale, 'menu.title')}
        </h2>
        <Button variant="secondary" size="sm" onClick={() => onSelect(items[0])}>
          {t(locale, 'common.select')}
        </Button>
      </div>
      <DataTable
        caption={t(locale, 'menu.caption')}
        columns={columns}
        rows={items}
        getRowKey={(r) => r.id}
        emptyMessage={t(locale, 'state.empty')}
        onRowClick={onSelect}
      />
    </div>
  )
}

export interface MenuItemCardProps {
  item: MenuItem
  locale: Locale
  onAdd: (selection: { itemId: string; modifierSelections: Record<string, string[]> }) => void
}

export function MenuItemCard({ item, locale, onAdd }: MenuItemCardProps) {
  const [modifierSelections, setModifierSelections] = useState<Record<string, string[]>>({})

  const toggleOption = (groupId: string, optionId: string) => {
    const next = { ...modifierSelections }
    const selected = next[groupId] ?? []
    if (selected.includes(optionId)) {
      next[groupId] = selected.filter((id) => id !== optionId)
    } else {
      next[groupId] = [...selected, optionId]
    }
    setModifierSelections(next)
  }

  const isSelected = (groupId: string, optionId: string) =>
    (modifierSelections[groupId] ?? []).includes(optionId)

  const totalDelta = Object.values(modifierSelections).flat().length

  return (
    <div className="rounded-lg border border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surface,#ffffff)] p-4 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div className="flex-1 min-w-0">
          <h3 className="text-base font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
            {item.name}
          </h3>
          {item.categoryName && (
            <p className="text-xs text-[var(--udbhav-foregroundSecondary,#57534e)] mt-0.5">
              {item.categoryName}
            </p>
          )}
          <p className="text-sm font-medium tabular-nums mt-1" style={{ color: 'var(--udbhav-numeric,#1c1917)' }}>
            {formatINR(item.defaultSellingPrice / 100, locale)}
          </p>
          {item.prepTimeMinutes && (
            <p className="text-xs text-[var(--udbhav-foregroundSecondary,#57534e)] mt-0.5">
              {t(locale, 'menu.prepTimeShort', { minutes: item.prepTimeMinutes })}
            </p>
          )}
        </div>
        <StatusBadge
          tone={item.available ? 'success' : 'warning'}
          label={item.available ? t(locale, 'menu.available') : t(locale, 'menu.unavailable')}
        />
      </div>

      {item.modifiers.length > 0 ? (
        <div className="mt-4 space-y-3">
          <h4 className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--udbhav-foregroundSecondary,#57534e)' }}>
            {t(locale, 'menu.modifiers')}
          </h4>
          {item.modifiers.map((group) => (
            <div key={group.id} className="space-y-2">
              <div className="flex items-baseline gap-2">
                <label className="text-sm font-medium" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
                  {group.name}
                </label>
                {group.required && (
                  <span className="text-xs text-[var(--udbhav-error,#dc2626)]" aria-hidden="true">
                    *
                  </span>
                )}
                <span className="text-xs text-[var(--udbhav-foregroundTertiary,#78716c)]">
                  ({group.minSelection}–{group.maxSelection})
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {group.options.map((opt) => (
                  <Button
                    key={opt.id}
                    variant={isSelected(group.id, opt.id) ? 'primary' : 'ghost'}
                    size="sm"
                    disabled={!opt.available}
                    onClick={() => toggleOption(group.id, opt.id)}
                  >
                    {opt.name}
                    {opt.priceDelta > 0 && (
                      <span className="ml-1 text-xs text-[var(--udbhav-foregroundTertiary,#78716c)]">
                        +{formatINR(opt.priceDelta / 100, locale)}
                      </span>
                    )}
                    {!opt.available && <span className="ml-1 text-xs opacity-60">{t(locale, 'menu.unavailable')}</span>}
                  </Button>
                ))}
              </div>
              {!group.required && group.minSelection === 0 && (
                <p className="text-xs text-[var(--udbhav-foregroundTertiary,#78716c)]">
                  {t(locale, 'menu.optional')}
                </p>
              )}
            </div>
          ))}
        </div>
      ) : null}

      <div className="mt-4 flex justify-end">
        <Button
          variant="primary"
          size="sm"
          disabled={!item.available}
          onClick={() =>
            onAdd({ itemId: item.id, modifierSelections })
          }
        >
          {t(locale, 'menu.addToOrder')}
        </Button>
      </div>
    </div>
  )
}

export interface ModifierSelectorProps {
  groups: ModifierGroup[]
  locale: Locale
  value: Record<string, string[]>
  onChange: (value: Record<string, string[]>) => void
}

export function ModifierSelector({ groups, locale, value, onChange }: ModifierSelectorProps) {
  const [selections, setSelections] = useState<Record<string, string[]>>(value)

  const toggleOption = (groupId: string, optionId: string) => {
    const group = groups.find((g) => g.id === groupId)
    if (!group) return
    const next = { ...selections }
    const selected = next[groupId] ?? []
    if (selected.includes(optionId)) {
      next[groupId] = selected.filter((id) => id !== optionId)
    } else if (selected.length < group.maxSelection) {
      next[groupId] = [...selected, optionId]
    }
    setSelections(next)
    onChange(next)
  }

  const isSelected = (groupId: string, optionId: string) =>
    (selections[groupId] ?? []).includes(optionId)

  return (
    <div className="space-y-4">
      {groups.map((group) => (
        <div key={group.id} className="space-y-2">
          <div className="flex items-baseline gap-2">
            <label className="text-sm font-medium" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
              {group.name}
            </label>
            {group.required && (
              <span className="text-xs text-[var(--udbhav-error,#dc2626)]" aria-hidden="true">
                *
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {group.options.map((opt) => (
              <Button
                key={opt.id}
                variant={isSelected(group.id, opt.id) ? 'primary' : 'ghost'}
                size="sm"
                disabled={!opt.available}
                onClick={() => toggleOption(group.id, opt.id)}
              >
                {opt.name}
                {opt.priceDelta > 0 && (
                  <span className="ml-1 text-xs text-[var(--udbhav-foregroundTertiary,#78716c)]">
                    +{formatINR(opt.priceDelta / 100, locale)}
                  </span>
                )}
              </Button>
            ))}
          </div>
          {!group.required && group.minSelection === 0 && (
            <p className="text-xs text-[var(--udbhav-foregroundTertiary,#78716c)]">
              {t(locale, 'menu.optional')}
            </p>
          )}
        </div>
      ))}
    </div>
  )
}

export interface MenuCategoryPickerProps {
  categories: MenuCategory[]
  locale: Locale
  value: string | null
  onChange: (categoryId: string | null) => void
}

export function MenuCategoryPicker({
  categories,
  locale,
  value,
  onChange,
}: MenuCategoryPickerProps) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        variant={value === null ? 'primary' : 'ghost'}
        size="sm"
        onClick={() => onChange(null)}
      >
        {t(locale, 'menu.allCategories')}
      </Button>
      {categories.map((cat) => (
        <Button
          key={cat.id}
          variant={value === cat.id ? 'primary' : 'ghost'}
          size="sm"
          onClick={() => onChange(cat.id)}
        >
          {cat.name}
        </Button>
      ))}
    </div>
  )
}

export interface StockReceiptFormProps {
  onComplete: (request: {
    supplierId: string | null
    lines: {
      productId: string
      quantity: number
      unitCost: number
      batchNumber?: string | null
      expiryDate?: string | null
    }[]
  }) => void
}

export function StockReceiptForm({ onComplete }: StockReceiptFormProps) {
  const [supplierId, setSupplierId] = useState<string | null>(null)
  const [lines, setLines] = useState<Array<{
    id: string
    productId: string
    productName: string
    quantity: number
    unitCost: number
    batchNumber: string | null
    expiryDate: string | null
  }>>([
    { id: '1', productId: '', productName: '', quantity: 1, unitCost: 0, batchNumber: null, expiryDate: null },
  ])
  const [error, setError] = useState<string | null>(null)

  const addLine = () => {
    setLines([
      ...lines,
      { id: String(Date.now()), productId: '', productName: '', quantity: 1, unitCost: 0, batchNumber: null, expiryDate: null },
    ])
  }

  const removeLine = (id: string) => {
    if (lines.length <= 1) return
    setLines(lines.filter((l) => l.id !== id))
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (lines.some((l) => !l.productId)) {
      setError('Each line needs a product')
      return
    }
    onComplete({
      supplierId,
      lines: lines.map(({ productId, quantity, unitCost, batchNumber, expiryDate }) => ({
        productId,
        quantity,
        unitCost,
        batchNumber,
        expiryDate,
      })),
    })
  }

  return (
    <div className="rounded-lg border border-[var(--udbhav-border,#e7e5e4)] bg-[var(--udbhav-surface,#ffffff)] p-5 shadow-sm">
      <h3 className="mb-3 text-base font-semibold" style={{ color: 'var(--udbhav-foreground,#1c1917)' }}>
        {t(localeEn, 'menu.stockReceipt')}
      </h3>
      {error && (
        <div className="mb-3 p-2 rounded text-xs text-[var(--udbhav-error,#dc2626)] bg-[var(--udbhav-errorBackground,#fef2f2)]">
          {error}
        </div>
      )}
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1">
            <TextField
              label="Supplier (optional)"
              value={supplierId ?? ''}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSupplierId(e.target.value)}
            />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr style={{ borderBottom: '1px solid var(--udbhav-border,#e7e5e4)' }}>
                <th className="px-3 py-2 text-left text-xs font-semibold">Product</th>
                <th className="px-3 py-2 text-left text-xs font-semibold">Qty</th>
                <th className="px-3 py-2 text-right text-xs font-semibold">Unit Cost</th>
                <th className="px-3 py-2 text-left text-xs font-semibold">Batch</th>
                <th className="px-3 py-2 text-left text-xs font-semibold">Expiry</th>
                <th className="px-3 py-2 text-right text-xs font-semibold"></th>
              </tr>
            </thead>
            <tbody>
              {lines.map((line) => (
                <tr key={line.id} style={{ borderBottom: '1px solid var(--udbhav-border,#e7e5e4)' }}>
                  <td className="px-3 py-2">
                    <TextField
                      label="Product"
                      value={line.productName}
                      onChange={(e) => {
                        const idx = lines.findIndex((l) => l.id === line.id)
                        const next = [...lines]
                        next[idx].productName = e.target.value
                        setLines(next)
                      }}
                    />
                  </td>
                  <td className="px-3 py-2 text-right">
                    <input
                      type="number"
                      step="0.001"
                      value={line.quantity}
                      onChange={(e) => {
                        const idx = lines.findIndex((l) => l.id === line.id)
                        const next = [...lines]
                        next[idx].quantity = Number(e.target.value) || 0
                        setLines(next)
                      }}
                      className="w-full rounded-md border border-[var(--udbhav-border,#e7e5e4)] px-2 py-1 text-right bg-[var(--udbhav-surface,#ffffff)]"
                    />
                  </td>
                  <td className="px-3 py-2 text-right">
                    <input
                      type="number"
                      step="0.01"
                      value={line.unitCost}
                      onChange={(e) => {
                        const idx = lines.findIndex((l) => l.id === line.id)
                        const next = [...lines]
                        next[idx].unitCost = Number(e.target.value) || 0
                        setLines(next)
                      }}
                      className="w-full rounded-md border border-[var(--udbhav-border,#e7e5e4)] px-2 py-1 text-right bg-[var(--udbhav-surface,#ffffff)]"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <TextField
                      label="Batch"
                      value={line.batchNumber ?? ''}
                      onChange={(e) => {
                        const idx = lines.findIndex((l) => l.id === line.id)
                        const next = [...lines]
                        next[idx].batchNumber = e.target.value || null
                        setLines(next)
                      }}
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="date"
                      value={line.expiryDate || ''}
                      onChange={(e) => {
                        const idx = lines.findIndex((l) => l.id === line.id)
                        const next = [...lines]
                        next[idx].expiryDate = e.target.value || null
                        setLines(next)
                      }}
                      className="w-full rounded-md border border-[var(--udbhav-border,#e7e5e4)] px-2 py-1 bg-[var(--udbhav-surface,#ffffff)]"
                    />
                  </td>
                  <td className="px-3 py-2 text-right">
                    <Button variant="ghost" size="sm" onClick={() => removeLine(line.id)}>
                      ×
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex justify-between pt-3">
          <Button variant="ghost" size="sm" onClick={addLine}>
            Add Line
          </Button>
          <Button variant="primary" type="submit">
            Receive Stock
          </Button>
        </div>
      </form>
    </div>
  )
}

// Fallback locale for components that render without a locale prop (i18n wiring
// is completed by the parent route/module; this keeps the component type-safe).
const localeEn: Locale = 'en'
