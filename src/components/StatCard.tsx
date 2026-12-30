/**
 * StatCard - A statistic card component for ShopOS dashboards
 *
 * Design guidelines (from docs/design.md):
 * - Calm, high-contrast retail interface
 * - Restrained green/neutral base
 * - Legible typography, clear numeric hierarchy
 * - Compact cards where density helps
 * - Status colors never communicated by color alone
 * - Tailwind for common layout/spacing/typography
 * - Minimal animation, no decoration competing with data
 *
 * Uses Udbhav design tokens from src/shared/tokens.ts
 */
import { useState } from 'react'

/**
 * Props for StatCard component
 */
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

const TONE_ACCENT: Record<NonNullable<StatCardProps['tone']>, string> = {
  success: '#15803d',
  warning: '#854d0e',
  error: '#dc2626',
  info: '#2563eb',
}

/**
 * StatCard - A statistic card component for ShopOS dashboards
 *
 * Displays a label, value, and optional description with status tone styling.
 * Follows the ShopOS design system: restrained green/neutral base, legible typography,
 * clear numeric hierarchy, and compact card layout.
 *
 * Usage:
 * <StatCard
 *   label="Total Sales"
 *   value="₹ 1,25,000"
 *   tone="success"
 *   onClick={() => console.log('View details')}
 * />
 */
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

  const handleClick = () => {
    if (!interactive) return
    setIsActive(true)
    onClick?.()
    // Reset active state after a brief moment
    setTimeout(() => setIsActive(false), 150)
  }

  const accent = TONE_ACCENT[tone]

  return (
    <div
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      onClick={handleClick}
      onKeyDown={
        interactive
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                handleClick()
              }
            }
          : undefined
      }
      className={className}
      style={{
        background: 'var(--udbhav-surface, #ffffff)',
        border: '1px solid var(--udbhav-border, #e7e5e4)',
        borderLeft: `3px solid ${accent}`,
        borderRadius: '6px',
        padding: '16px',
        marginBottom: '24px',
        boxShadow: '0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)',
        transition: 'all 150ms ease',
        transform: isActive ? 'scale(0.98)' : undefined,
        cursor: interactive ? 'pointer' : undefined,
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <span
          style={{
            fontSize: '0.875rem',
            fontWeight: 500,
            color: 'var(--udbhav-text-muted, #57534e)',
            textTransform: 'uppercase',
            letterSpacing: '0.01em',
          }}
        >
          {label}
        </span>
        <div
          style={{
            fontSize: '2rem',
            fontWeight: 700,
            color: accent,
            lineHeight: 1.2,
          }}
        >
          {typeof value === 'number'
            ? new Intl.NumberFormat('en-IN', {
                style: 'currency',
                currency: 'INR',
                maximumFractionDigits: 0,
              }).format(value)
            : value}
        </div>
        {description && (
          <span
            style={{
              fontSize: '0.75rem',
              color: 'var(--udbhav-text-muted, #68615c)',
              lineHeight: 1.5,
            }}
          >
            {description}
          </span>
        )}
      </div>
    </div>
  )
}

/**
 * Predefined stat card variants for common ShopOS use cases
 */
export const statCardVariants = {
  revenue: {
    label: 'Total Revenue',
    tone: 'success' as const,
    description: "Today's sales across all channels",
  },
  customers: {
    label: 'Active Customers',
    tone: 'info' as const,
    description: 'Unique customers served today',
  },
  items: {
    label: 'Inventory',
    tone: 'warning' as const,
    description: 'Items currently in stock',
  },
  repairs: {
    label: 'Repairs In Progress',
    tone: 'error' as const,
    description: 'Devices being repaired currently',
  },
}

export default StatCard