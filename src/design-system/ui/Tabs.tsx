import React, { useRef } from 'react';

export interface TabItem {
  id: string;
  label: string;
  count?: number;
  disabled?: boolean;
}

export interface TabsProps {
  items: TabItem[];
  activeId: string;
  onChange: (id: string) => void;
  ariaLabel: string;
  variant?: 'underline' | 'segmented';
}

export const Tabs: React.FC<TabsProps> = ({
  items,
  activeId,
  onChange,
  ariaLabel,
  variant = 'underline',
}) => {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const handleKeyDown = (event: React.KeyboardEvent, idx: number) => {
    const enabled = items
      .map((item, i) => ({ item, i }))
      .filter(({ item }) => !item.disabled);
    const pos = enabled.findIndex(({ i }) => i === idx);
    if (pos === -1) return;

    let nextIdx: number | null = null;
    if (event.key === 'ArrowRight') nextIdx = enabled[(pos + 1) % enabled.length].i;
    if (event.key === 'ArrowLeft')
      nextIdx = enabled[(pos - 1 + enabled.length) % enabled.length].i;
    if (event.key === 'Home') nextIdx = enabled[0].i;
    if (event.key === 'End') nextIdx = enabled[enabled.length - 1].i;

    if (nextIdx !== null) {
      event.preventDefault();
      refs.current[nextIdx]?.focus();
      onChange(items[nextIdx].id);
    }
  };

  if (variant === 'segmented') {
    return (
      <div
        role="tablist"
        aria-label={ariaLabel}
        className="inline-flex items-center gap-1 p-1 rounded-[var(--udbhav-ds-radius-md)] bg-[var(--udbhav-ds-surface-sunken)] border border-[var(--udbhav-ds-border)] max-w-full overflow-x-auto"
      >
        {items.map((item, idx) => {
          const active = item.id === activeId;
          return (
            <button
              key={item.id}
              ref={(el) => {
                refs.current[idx] = el;
              }}
              role="tab"
              type="button"
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              disabled={item.disabled}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              onClick={() => onChange(item.id)}
              className={`min-h-[36px] px-3 py-1.5 rounded-[var(--udbhav-ds-radius-sm)] text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-50 ${
                active
                  ? 'bg-[var(--udbhav-ds-surface)] text-[var(--udbhav-ds-text)] shadow-[var(--udbhav-ds-shadow-xs)]'
                  : 'text-[var(--udbhav-ds-text-muted)] hover:text-[var(--udbhav-ds-text)]'
              }`}
            >
              {item.label}
              {item.count !== undefined && (
                <span className="ml-1.5 tabular-nums text-[12px] text-[var(--udbhav-ds-text-subtle)]">
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="flex items-center gap-1 border-b border-[var(--udbhav-ds-border)] overflow-x-auto"
    >
      {items.map((item, idx) => {
        const active = item.id === activeId;
        return (
          <button
            key={item.id}
            ref={(el) => {
              refs.current[idx] = el;
            }}
            role="tab"
            type="button"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            disabled={item.disabled}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            onClick={() => onChange(item.id)}
            className={`relative min-h-[44px] px-3.5 py-2 text-[14px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-50 ${
              active
                ? 'text-[var(--udbhav-ds-primary-text)]'
                : 'text-[var(--udbhav-ds-text-muted)] hover:text-[var(--udbhav-ds-text)]'
            }`}
          >
            <span>{item.label}</span>
            {item.count !== undefined && (
              <span className="ml-1.5 tabular-nums text-[12px] text-[var(--udbhav-ds-text-subtle)]">
                ({item.count})
              </span>
            )}
            {active && (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-[2px] bg-[var(--udbhav-ds-primary)]"
              />
            )}
          </button>
        );
      })}
    </div>
  );
};
