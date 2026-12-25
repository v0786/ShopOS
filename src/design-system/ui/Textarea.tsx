import React, { useId } from 'react';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  helperText?: string;
  error?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, helperText, error, id, required, rows = 3, className = '', ...props }, ref) => {
    const generatedId = useId();
    const areaId = id ?? generatedId;
    const errorId = `${areaId}-error`;
    const helperId = `${areaId}-helper`;

    return (
      <div className="flex flex-col gap-1.5 w-full min-w-0">
        <label htmlFor={areaId} className="text-[13px] font-medium text-[var(--udbhav-ds-text)] leading-snug">
          {label}
          {required && (
            <span className="text-[var(--udbhav-ds-error)] ml-0.5" aria-hidden="true">
              *
            </span>
          )}
        </label>
        <textarea
          ref={ref}
          id={areaId}
          rows={rows}
          required={required}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={error ? errorId : helperText ? helperId : undefined}
          className={`w-full rounded-[var(--udbhav-ds-radius-md)] border bg-[var(--udbhav-ds-surface)] px-3 py-2.5 text-[14px] text-[var(--udbhav-ds-text)] placeholder:text-[var(--udbhav-ds-text-subtle)] transition-colors focus:border-[var(--udbhav-ds-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--udbhav-ds-primary)]/20 disabled:opacity-60 ${
            error
              ? 'border-[var(--udbhav-ds-error)]'
              : 'border-[var(--udbhav-ds-border-strong)] hover:border-[var(--udbhav-ds-text-muted)]'
          } ${className}`}
          {...props}
        />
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

Textarea.displayName = 'Textarea';
