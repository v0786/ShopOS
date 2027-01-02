import { forwardRef, type ButtonHTMLAttributes, type CSSProperties } from 'react'

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'outline'
export type ButtonSize = 'sm' | 'md' | 'lg' | 'counter'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  loading?: boolean
  loadingText?: string
  fullWidth?: boolean
  leftIcon?: React.ReactNode
  rightIcon?: React.ReactNode
}

const VARIANT_STYLES: Record<ButtonVariant, CSSProperties> = {
  primary: {
    backgroundColor: 'var(--udbhav-primary, #15803d)',
    color: 'var(--udbhav-inverse, #ffffff)',
    border: '1px solid transparent',
  },
  secondary: {
    backgroundColor: 'var(--udbhav-surface, #ffffff)',
    color: 'var(--udbhav-foreground, #1c1917)',
    border: '1px solid var(--udbhav-controlBorder, #78716c)',
  },
  danger: {
    backgroundColor: 'var(--udbhav-error, #dc2626)',
    color: 'var(--udbhav-inverse, #ffffff)',
    border: '1px solid transparent',
  },
  ghost: {
    backgroundColor: 'transparent',
    color: 'var(--udbhav-foreground, #1c1917)',
    border: '1px solid transparent',
  },
  outline: {
    backgroundColor: 'transparent',
    color: 'var(--udbhav-foreground, #1c1917)',
    border: '1px solid var(--udbhav-border, #e7e5e4)',
  },
}

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-11 px-3 text-xs gap-1.5',
  md: 'min-h-11 px-4 text-sm gap-2', // >= 44px touch target
  lg: 'min-h-12 px-5 text-base gap-2.5',
  counter: 'min-h-48 px-5 text-sm font-semibold gap-2',
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'primary',
    size = 'md',
    loading = false,
    loadingText,
    fullWidth = false,
    leftIcon,
    rightIcon,
    disabled,
    type = 'button',
    className = '',
    style,
    children,
    ...rest
  },
  ref,
) {
  const isDisabled = Boolean(disabled || loading)
  return (
    <button
      ref={ref}
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={[
        'inline-flex max-w-full wrap-anywhere items-center justify-center rounded-md font-medium transition-opacity cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 select-none focus-visible:outline-2 focus-visible:outline-offset-2',
        SIZE_CLASSES[size],
        fullWidth ? 'w-full' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      style={{
        outlineColor: 'var(--udbhav-borderFocus, #15803d)',
        ...VARIANT_STYLES[variant],
        ...style,
      }}
      {...rest}
    >
      {loading && (
        <span
          aria-hidden="true"
          className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      )}
      {!loading && leftIcon && <span className="shrink-0 inline-flex">{leftIcon}</span>}
      <span aria-live={loading ? 'polite' : undefined}>{loading && loadingText ? loadingText : children}</span>
      {!loading && rightIcon && <span className="shrink-0 inline-flex">{rightIcon}</span>}
    </button>
  )
})
