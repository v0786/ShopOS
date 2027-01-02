import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react'

export interface TabItem {
  id: string
  label: string
  disabled?: boolean
  content?: ReactNode
}

export interface TabsProps {
  ariaLabel: string
  items: readonly TabItem[]
  activeId: string
  onChange: (id: string) => void
  variant?: string
}

export function Tabs({ ariaLabel, items, activeId, onChange }: TabsProps) {
  const baseId = useId()
  const btnRefs = useRef<Array<HTMLButtonElement | null>>([])

  const enabledIndices = items
    .map((item, idx) => (item.disabled ? -1 : idx))
    .filter((idx) => idx >= 0)

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, currentIdx: number) => {
    const pos = enabledIndices.indexOf(currentIdx)
    if (pos < 0) return

    let nextIdx: number | undefined
    if (e.key === 'ArrowRight') nextIdx = enabledIndices[(pos + 1) % enabledIndices.length]
    else if (e.key === 'ArrowLeft')
      nextIdx = enabledIndices[(pos - 1 + enabledIndices.length) % enabledIndices.length]
    else if (e.key === 'Home') nextIdx = enabledIndices[0]
    else if (e.key === 'End') nextIdx = enabledIndices[enabledIndices.length - 1]

    if (nextIdx !== undefined) {
      e.preventDefault()
      btnRefs.current[nextIdx]?.focus()
      onChange(items[nextIdx].id)
    }
  }

  const activeItem = items.find((i) => !i.disabled && i.id === activeId) ?? items[enabledIndices[0]]

  return (
    <div>
      <div
        role="tablist"
        aria-label={ariaLabel}
        aria-orientation="horizontal"
        className="flex flex-wrap gap-1 border-b pb-1"
        style={{ borderColor: 'var(--udbhav-border, #e7e5e4)' }}
      >
        {items.map((item, idx) => {
          const selected = item.id === activeItem?.id
          return (
            <button
              key={item.id}
              ref={(el) => {
                btnRefs.current[idx] = el
              }}
              id={`${baseId}-tab-${item.id}`}
              role="tab"
              type="button"
              aria-selected={selected}
              aria-controls={selected ? `${baseId}-panel-${item.id}` : undefined}
              tabIndex={selected ? 0 : -1}
              disabled={item.disabled}
              onClick={() => onChange(item.id)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              className="min-h-11 rounded-md px-3 py-1.5 text-sm font-medium cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2"
              style={{
                backgroundColor: selected ? 'var(--udbhav-greenLight, #dcfce7)' : 'transparent',
                color: selected
                  ? 'var(--udbhav-primary, #15803d)'
                  : 'var(--udbhav-foregroundSecondary, #57534e)',
                outlineColor: 'var(--udbhav-borderFocus, #15803d)',
              }}
            >
              {item.label}
            </button>
          )
        })}
      </div>
      {activeItem && (
        <div
          id={`${baseId}-panel-${activeItem.id}`}
          role="tabpanel"
          tabIndex={0}
          aria-labelledby={`${baseId}-tab-${activeItem.id}`}
          className="pt-3 focus-visible:outline-2 focus-visible:outline-offset-2"
          style={{ outlineColor: 'var(--udbhav-borderFocus, #22c55e)' }}
        >
          {activeItem.content}
        </div>
      )}
    </div>
  )
}
