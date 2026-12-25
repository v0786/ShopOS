import React, { useId } from 'react';

export interface TextFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  helperText?: string;
  error?: string;
  leftAdornment?: React.ReactNode;
  rightAdornment?: React.ReactNode;
  hideLabel?: boolean;
}

export const TextField = React.forwardRef<HTMLInputElement, TextFieldProps>(
  (
    {
      label,
      helperText,
      error,
      leftAdornment,
      rightAdornment,
      hideLabel = false,
      id,
      className = '',
      required,
      ...props
    },
    ref
  ) => {
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const errorId = `${inputId}-error`;
    const helperId = `${inputId}-helper`;
    const describedBy = error ? errorId : helperText ? helperId : undefined;

    return (
      <div className="flex flex-col gap-1.5 w-full min-w-0">
        <label
          htmlFor={inputId}
          className={
            hideLabel
              ? 'sr-only'
              : 'text-[13px] font-medium text-[var(--udbhav-ds-text)] leading-snug'
          }
        >
          {label}
          {required && (
            <span className="text-[var(--udbhav-ds-error)] ml-0.5" aria-hidden="true">
              *
            </span>
          )}
        </label>
        <div
          className={`flex items-center min-h-[44px] w-full rounded-[var(--udbhav-ds-radius-md)] border bg-[var(--udbhav-ds-surface)] transition-colors duration-[var(--udbhav-ds-duration-fast)] focus-within:border-[var(--udbhav-ds-primary)] focus-within:ring-2 focus-within:ring-[var(--udbhav-ds-primary)]/20 ${
            error
              ? 'border-[var(--udbhav-ds-error)]'
              : 'border-[var(--udbhav-ds-border-strong)] hover:border-[var(--udbhav-ds-text-muted)]'
          }`}
        >
          {leftAdornment && (
            <span className="pl-3 pr-1 text-[var(--udbhav-ds-text-muted)] shrink-0 inline-flex items-center">
              {leftAdornment}
            </span>
          )}
          <input
            ref={ref}
            id={inputId}
            required={required}
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={describedBy}
            className={`w-full min-w-0 bg-transparent px-3 py-2 text-[14px] text-[var(--udbhav-ds-text)] placeholder:text-[var(--udbhav-ds-text-subtle)] focus:outline-none disabled:opacity-60 disabled:cursor-not-allowed ${
              leftAdornment ? 'pl-1.5' : ''
            } ${rightAdornment ? 'pr-1.5' : ''} ${className}`}
            {...props}
          />
          {rightAdornment && (
            <span className="pr-2 pl-1 shrink-0 inline-flex items-center">
              {rightAdornment}
            </span>
          )}
        </div>
        {error ? (
          <p id={errorId} role="alert" className="text-[12px] font-medium text-[var(--udbhav-ds-error-text)]">
            {error}
          </p>
        ) : helperText ? (
          <p id={helperId} className="text-[12px] text-[var(--udbhav-ds-text-muted)]">
            {helperText}
          </p>
        ) : null}
      </div>
    );
  }
);

TextField.displayName = 'TextField';
