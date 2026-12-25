import React, { useId } from 'react';
import { Check } from 'lucide-react';

export interface CheckboxProps {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  id?: string;
}

export const Checkbox: React.FC<CheckboxProps> = ({
  label,
  description,
  checked,
  onChange,
  disabled = false,
  id,
}) => {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  return (
    <label
      htmlFor={inputId}
      className={`inline-flex items-start gap-3 min-h-[44px] py-1.5 select-none ${
        disabled ? 'opacity-55 cursor-not-allowed' : 'cursor-pointer'
      }`}
    >
      <span className="relative flex items-center justify-center mt-0.5 shrink-0">
        <input
          id={inputId}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
          className="peer sr-only"
        />
        <span
          className={`h-5 w-5 rounded-[var(--udbhav-ds-radius-xs)] border flex items-center justify-center transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--udbhav-ds-focus-ring)] ${
            checked
              ? 'bg-[var(--udbhav-ds-primary)] border-[var(--udbhav-ds-primary)] text-[var(--udbhav-ds-text-inverse)]'
              : 'bg-[var(--udbhav-ds-surface)] border-[var(--udbhav-ds-border-strong)]'
          }`}
        >
          {checked && <Check className="h-3.5 w-3.5 stroke-[2.6]" aria-hidden="true" />}
        </span>
      </span>
      <span className="flex flex-col min-w-0">
        <span className="text-[14px] font-medium text-[var(--udbhav-ds-text)] leading-snug">
          {label}
        </span>
        {description && (
          <span className="text-[12px] text-[var(--udbhav-ds-text-muted)] leading-snug mt-0.5">
            {description}
          </span>
        )}
      </span>
    </label>
  );
};

export interface ToggleProps {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  id?: string;
}

export const Toggle: React.FC<ToggleProps> = ({
  label,
  description,
  checked,
  onChange,
  disabled = false,
  id,
}) => {
  const generatedId = useId();
  const btnId = id ?? generatedId;

  return (
    <div className="flex items-center justify-between gap-4 min-h-[44px] py-1">
      <label htmlFor={btnId} className="flex flex-col min-w-0 cursor-pointer">
        <span className="text-[14px] font-medium text-[var(--udbhav-ds-text)] leading-snug">
          {label}
        </span>
        {description && (
          <span className="text-[12px] text-[var(--udbhav-ds-text-muted)] leading-snug mt-0.5">
            {description}
          </span>
        )}
      </label>
      <button
        id={btnId}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-[var(--udbhav-ds-duration-fast)] cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${
          checked
            ? 'bg-[var(--udbhav-ds-primary)] border-[var(--udbhav-ds-primary)]'
            : 'bg-[var(--udbhav-ds-surface-sunken)] border-[var(--udbhav-ds-border-strong)]'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-[var(--udbhav-ds-duration-fast)] ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
};
