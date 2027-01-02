import { type ReactNode } from 'react'

export interface BrandMarkProps {
  compact?: boolean
  showByline?: boolean
  size?: 'sm' | 'md' | 'lg'
}

export const BrandMark = ({
  compact = false,
  showByline = false,
  size = 'md',
}: BrandMarkProps): ReactNode => {
  const boxClass =
    size === 'sm'
      ? 'h-8 w-8 text-base'
      : size === 'lg'
        ? 'h-11 w-11 text-xl'
        : 'h-9 w-9 text-lg'

  return (
    <span className="inline-flex items-center gap-2.5 shrink-0 select-none">
      <span
        aria-hidden="true"
        className={`${boxClass} inline-flex items-center justify-center rounded-[var(--udbhav-radius)] bg-[var(--udbhav-primary)] text-[var(--udbhav-inverse)] font-bold leading-none shadow-[var(--udbhav-shadowSm)]`}
      >
        उ
      </span>
      {!compact && (
        <span className="inline-flex flex-col leading-tight min-w-0">
          <span className="text-[15px] font-bold tracking-tight text-[var(--udbhav-foreground)] whitespace-nowrap">
            ShopOS
          </span>
          {showByline && (
            <span className="text-[11px] font-medium text-[var(--udbhav-foregroundSecondary)] whitespace-nowrap">
              by Udbhav
            </span>
          )}
        </span>
      )}
    </span>
  )
}
