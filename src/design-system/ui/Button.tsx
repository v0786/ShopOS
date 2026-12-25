import React from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'counter';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--udbhav-ds-primary)] text-[var(--udbhav-ds-text-inverse)] border border-transparent hover:bg-[var(--udbhav-ds-primary-hover)] active:bg-[var(--udbhav-ds-primary-active)]',
  secondary:
    'bg-[var(--udbhav-ds-primary-soft)] text-[var(--udbhav-ds-primary-text)] border border-[var(--udbhav-ds-primary-border)] hover:brightness-95',
  outline:
    'bg-[var(--udbhav-ds-surface)] text-[var(--udbhav-ds-text)] border border-[var(--udbhav-ds-border-strong)] hover:bg-[var(--udbhav-ds-surface-sunken)]',
  ghost:
    'bg-transparent text-[var(--udbhav-ds-text-muted)] border border-transparent hover:text-[var(--udbhav-ds-text)] hover:bg-[var(--udbhav-ds-surface-sunken)]',
  danger:
    'bg-[var(--udbhav-ds-error)] text-white border border-transparent hover:brightness-90',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[36px] px-3 py-1.5 text-[13px] gap-1.5',
  md: 'min-h-[40px] px-4 py-2 text-[14px] gap-2',
  lg: 'min-h-[44px] px-5 py-2.5 text-[15px] gap-2',
  counter: 'min-h-[48px] px-5 py-3 text-[15px] gap-2 font-semibold',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'outline',
      size = 'md',
      loading = false,
      leftIcon,
      rightIcon,
      fullWidth = false,
      disabled,
      className = '',
      children,
      type = 'button',
      ...props
    },
    ref
  ) => {
    const isDisabled = disabled || loading;

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        className={`inline-flex items-center justify-center rounded-[var(--udbhav-ds-radius-md)] font-medium whitespace-nowrap shrink-0 transition-[background-color,border-color,color,opacity,transform] duration-[var(--udbhav-ds-duration-fast)] ease-[var(--udbhav-ds-ease)] cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed active:scale-[0.99] ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
        {...props}
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
        ) : (
          leftIcon && <span className="shrink-0 inline-flex">{leftIcon}</span>
        )}
        <span className="truncate">{children}</span>
        {!loading && rightIcon && <span className="shrink-0 inline-flex">{rightIcon}</span>}
      </button>
    );
  }
);

Button.displayName = 'Button';
