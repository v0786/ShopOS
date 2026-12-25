import React, { useId } from 'react';
import { ChevronDown } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectFieldProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  options: SelectOption[];
  helperText?: string;
  error?: string;
  hideLabel?: boolean;
}

export const SelectField = React.forwardRef<HTMLSelectElement, SelectFieldProps>(
  ({ label, options, helperText, error, hideLabel = false, id, required, className = '', ...props }, ref) => {
    const generatedId = useId();
    const selectId = id ?? generatedId;
    const errorId = `${selectId}-error`;
    const helperId = `${selectId}-helper`;

    return (
      <div className="flex flex-col gap-1.5 w-full min-w-0">
        <label
          htmlFor={selectId}
          className={
            hideLabel ? 'sr-only' : 'text-[13px] font-medium text-[var(--udbhav-ds-text)] leading-snug'
          }
        >
          {label}
          {required && (
            <span className="text-[var(--udbhav-ds-error)] ml-0.5" aria-hidden="true">
              *
            </span>
          )}
        </label>
        <div className="relative w-full">
          <select
            ref={ref}
            id={selectId}
            required={required}
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={error ? errorId : helperText ? helperId : undefined}
            className={`appearance-none min-h-[44px] w-full rounded-[var(--udbhav-ds-radius-md)] border bg-[var(--udbhav-ds-surface)] pl-3 pr-9 py-2 text-[14px] text-[var(--udbhav-ds-text)] transition-colors duration-[var(--udbhav-ds-duration-fast)] focus:border-[var(--udbhav-ds-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--udbhav-ds-primary)]/20 disabled:opacity-60 disabled:cursor-not-allowed ${
              error
                ? 'border-[var(--udbhav-ds-error)]'
                : 'border-[var(--udbhav-ds-border-strong)] hover:border-[var(--udbhav-ds-text-muted)]'
            } ${className}`}
            {...props}
          >
            {options.map((opt) => (
              <option key={opt.value} value={opt.value} disabled={opt.disabled}>
                {opt.label}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none h-4 w-4 text-[var(--udbhav-ds-text-muted)] absolute right-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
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

SelectField.displayName = 'SelectField';
