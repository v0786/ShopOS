/**
 * StatCard - A statistic card component for ShopOS dashboards.
 *
 * Design guidelines (from docs/design.md):
 * - Calm, high-contrast retail interface
 * - Restrained green/neutral base
 * - Legible typography, clear numeric hierarchy
 * - Compact cards where density helps
 * - Status colors never communicated by color alone
 * - Tailwind for common layout/spacing/typography
 */
import { useState, type KeyboardEvent, type ReactNode } from 'react'

export interface StatCardProps {
  /** The title/label above the value */
  label: string
  /** The numeric value to display */
  value: string | number
  /** The status tone (success, warning, error, info) */
  tone?: 'success' | 'warning' | 'error' | 'info'
  /** Whether the card is interactive */
  interactive?: boolean
  /** Callback when card is clicked (if interactive) */
  onClick?: () => void
  /** Optional description text below the value */
  description?: string
  /** Custom className for additional styling */
  className?: string
}

const toneStyles: Record<NonNullable<StatCardProps['tone']>, { border: string; bg: string; value: string }> = {
  success: { border: 'border-l-[#15803d]', bg: 'bg-[#f0fdf4] dark:bg-[#052e16]', value: 'text-[#15803d] dark:text-[#4ade80]' },
  warning: { border: 'border-l-[#a16207]', bg: 'bg-[#fefce8] dark:bg-[#332800]', value: 'text-[#854d0e] dark:text-[#fcd34d]' },
  error: { border: 'border-l-[#dc2626]', bg: 'bg-[#fffafa] dark:bg-[#450a0a]', value: 'text-[#dc2626] dark:text-[#f87171]' },
  info: { border: 'border-l-[#2563eb]', bg: 'bg-[#eff6ff] dark:bg-[#172554]', value: 'text-[#2563eb] dark:text-[#60a5fa]' },
}

function formatValue(value: string | number): ReactNode {
  if (typeof value === 'number') {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(value)
  }
  return value
}

export function StatCard({
  label,
  value,
  tone = 'success',
  interactive = false,
  onClick,
  description,
  className = '',
}: StatCardProps) {
  const [isActive, setIsActive] = useState(false)
  const styles = toneStyles[tone]

  const handleActivate = () => {
    if (!interactive) return
    setIsActive(true)
    onClick?.()
    setTimeout(() => setIsActive(false), 150)
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!interactive) return
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      handleActivate()
    }
  }

  const interactiveProps = interactive
    ? {
        role: 'button' as const,
        tabIndex: 0,
        onClick: handleActivate,
        onKeyDown: handleKeyDown,
      }
    : {}

  return (
    <div
      {...interactiveProps}
      className={[
        'rounded-md border border-[var(--udbhav-border)] dark:border-[var(--udbhav-borderFocus)] border-l-[3px] p-4 shadow-sm transition-all duration-150',
        styles.border,
        styles.bg,
        interactive ? 'cursor-pointer hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[var(--udbhav-primary)]' : '',
        isActive ? 'scale-[0.98] ring-1 ring-[var(--udbhav-primary,#15803d)]' : '',
        className,
      ].filter(Boolean).join(' ')}
      aria-label={`${label}: ${typeof value === 'number' ? String(value) : value}`}
      data-tone={tone}
    >
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium uppercase tracking-[0.01em] text-[var(--udbhav-foregroundSecondary)] dark:text-[var(--udbhav-foregroundTertiary)]">
          {label}
        </span>
        <div className={`text-3xl font-bold leading-tight ${styles.value}`}>
          {formatValue(value)}
        </div>
        {description ? (
          <span className="text-xs leading-5 text-[var(--udbhav-foregroundSecondary)] dark:text-[var(--udbhav-foregroundTertiary)]">
            {description}
          </span>
        ) : null}
      </div>
    </div>
  )
}

/**
 * Predefined stat card variants for common ShopOS use cases.
 */
export const statCardVariants = {
  revenue: {
    label: 'Total Revenue',
    tone: 'success' as const,
    icon: 'TrendingUp',
  },
  orders: {
    label: 'Total Orders',
    tone: 'info' as const,
    icon: 'ShoppingCart',
  },
  customers: {
    label: 'Active Customers',
    tone: 'info' as const,
    icon: 'Users',
  },
  inventory: {
    label: 'Low Stock Items',
    tone: 'warning' as const,
    icon: 'AlertTriangle',
  },
  refunds: {
    label: 'Pending Refunds',
    tone: 'error' as const,
    icon: 'RefreshCcw',
  },
}
