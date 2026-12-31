/**
 * D05 — Storage picker.
 *
 * Merchant-configured storage location cascade: zone → aisle → rack → shelf → bin.
 * Each level is enabled only when its parent is selected; changing a parent resets
 * its descendants. No internal mock data — levels come from the merchant's
 * configured locations (E05C) and the selection is reported through onChange.
 * Built on SelectField/StatusBadge from src/shared/ui, wired to --udbhav-* tokens.
 */

import { SelectField } from './Field'
import { Button } from './Button'
import { StatusBadge } from './Feedback'
import { t, type TranslationKey } from '../i18n/translations'
import { type Locale } from '../tokens'

export interface StorageNode {
  id: string
  name: string
}

export interface StorageLevels {
  zones: readonly StorageNode[]
  aislesByZoneId: Record<string, readonly StorageNode[]>
  racksByAisleId: Record<string, readonly StorageNode[]>
  shelvesByRackId: Record<string, readonly StorageNode[]>
  binsByShelfId: Record<string, readonly StorageNode[]>
}

export interface StorageLocation {
  zoneId: string | null
  aisleId: string | null
  rackId: string | null
  shelfId: string | null
  binId: string | null
}

export interface StoragePickerProps {
  locale: Locale
  levels: StorageLevels
  value: StorageLocation | null
  onChange: (location: StorageLocation) => void
  required?: boolean
  error?: string
  disabled?: boolean
  label?: string
  hint?: string
  className?: string
}

const EMPTY_LOCATION: StorageLocation = {
  zoneId: null,
  aisleId: null,
  rackId: null,
  shelfId: null,
  binId: null,
}

const LEVELS: Array<{
  key: keyof StorageLocation
  labelKey: string
  placeholderKey: string
}> = [
  { key: 'zoneId', labelKey: 'storage.label.zone', placeholderKey: 'storage.placeholder.zone' },
  { key: 'aisleId', labelKey: 'storage.label.aisle', placeholderKey: 'storage.placeholder.aisle' },
  { key: 'rackId', labelKey: 'storage.label.rack', placeholderKey: 'storage.placeholder.rack' },
  { key: 'shelfId', labelKey: 'storage.label.shelf', placeholderKey: 'storage.placeholder.shelf' },
  { key: 'binId', labelKey: 'storage.label.bin', placeholderKey: 'storage.placeholder.bin' },
]

const PARENT_OF: Record<keyof StorageLocation, keyof StorageLocation | null> = {
  zoneId: null,
  aisleId: 'zoneId',
  rackId: 'aisleId',
  shelfId: 'rackId',
  binId: 'shelfId',
}

/** Controlled storage location cascade. Levels are merchant-configured (E05C). */
export function StoragePicker({
  locale,
  levels,
  value,
  onChange,
  required = false,
  error,
  disabled = false,
  label,
  hint,
  className = '',
}: StoragePickerProps) {
  const { zones, aislesByZoneId, racksByAisleId, shelvesByRackId, binsByShelfId } = levels
  const current: StorageLocation = value ?? EMPTY_LOCATION

  const optionsByLevel: Record<keyof StorageLocation, readonly StorageNode[]> = {
    zoneId: zones,
    aisleId: current.zoneId ? (aislesByZoneId[current.zoneId] ?? []) : [],
    rackId: current.aisleId ? (racksByAisleId[current.aisleId] ?? []) : [],
    shelfId: current.rackId ? (shelvesByRackId[current.rackId] ?? []) : [],
    binId: current.shelfId ? (binsByShelfId[current.shelfId] ?? []) : [],
  }

  const complete = Object.values(current).every((id) => id !== null)
  const selectedNames = LEVELS.map((level) => {
    const id = current[level.key]
    return optionsByLevel[level.key].find((node) => node.id === id)?.name ?? ''
  })
  const path = selectedNames.filter(Boolean)

  const handleChange = (key: keyof StorageLocation, id: string | null) => {
    const next: StorageLocation = { ...current, [key]: id }
    let clearing = false
    for (const k of Object.keys(PARENT_OF) as Array<keyof StorageLocation>) {
      if (k === key) clearing = true
      else if (clearing) next[k] = null
    }
    onChange(next)
  }

  return (
    <section
      aria-label={label ?? undefined}
      className={['flex flex-wrap gap-2 sm:gap-3', className].filter(Boolean).join(' ')}
    >
      {LEVELS.map((level) => {
        const key = level.key
        const parentKey = PARENT_OF[key]
        const parentSelected = parentKey == null || current[parentKey] !== null
        const fieldDisabled = disabled || !parentSelected
        const id = current[key]
        return (
          <SelectField
            key={key}
            label={t(locale, level.labelKey as TranslationKey)}
            hint={id === null ? t(locale, level.placeholderKey as TranslationKey) : undefined}
            options={optionsByLevel[key].map((node) => ({ value: node.id, label: node.name }))}
            value={id ?? ''}
            onChange={(event) => {
              const selected = optionsByLevel[key].find((node) => node.id === event.target.value)
              handleChange(key, selected ? selected.id : null)
            }}
            disabled={fieldDisabled}
            required={required && parentSelected}
            className="min-w-[140px] sm:min-w-[180px]"
          />
        )
      })}
      {error && (
        <p id="storage-picker-error" role="alert" className="text-xs font-medium" style={{ color: 'var(--udbhav-errorText, #b91c1c)' }}>
          {error}
        </p>
      )}
      {hint && (
        <p className="text-xs" style={{ color: 'var(--udbhav-foregroundSecondary, #57534e)' }}>
          {hint}
        </p>
      )}
      {complete && (
        <StatusBadge tone="info" label={t(locale, 'storage.selected', { path: path.join(' › ') })} />
      )}
      <Button
        type="button"
        variant="secondary"
        size="sm"
        disabled={!complete}
        onClick={() => onChange(current)}
      >
        {t(locale, 'storage.confirm')}
      </Button>
    </section>
  )
}
