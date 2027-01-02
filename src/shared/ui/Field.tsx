import { forwardRef, useId, type InputHTMLAttributes, type SelectHTMLAttributes } from 'react'

export interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  hint?: string
  error?: string
  helperText?: string
  rightAdornment?: React.ReactNode
  numeric?: boolean
}

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  { label, hint, helperText, error, id, numeric = false, className = '', required, style, rightAdornment, ...rest }, ref,
) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const descId = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label
        htmlFor={inputId}
        className="text-sm font-medium"
        style={{ color: 'var(--udbhav-foreground, #1c1917)' }}
      >
        {label}
        {required && (
          <span aria-hidden="true" className="ml-0.5 text-[color:var(--udbhav-errorText,#b91c1c)]">
            *
          </span>
        )}
      </label>
      <input
        ref={ref}
        id={inputId}
        required={required}
        aria-required={required || undefined}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={descId}
        className={[
          'min-h-11 min-w-0 w-full placeholder:text-[color:var(--udbhav-foregroundSecondary,#57534e)] rounded-md px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2',
          numeric ? 'tabular-nums text-right' : '',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
        style={{
          backgroundColor: 'var(--udbhav-surface, #ffffff)',
          color: 'var(--udbhav-foreground, #1c1917)',
          border: `1px solid ${error ? 'var(--udbhav-error, #dc2626)' : 'var(--udbhav-controlBorder, #78716c)'}`,
          outlineColor: 'var(--udbhav-borderFocus, #15803d)',
          ...style,
        }}
        {...rest}
      />
      {error ? (
        <p id={descId} role="alert" className="text-xs font-medium text-[color:var(--udbhav-errorText,#b91c1c)]">
          {error}
        </p>
      ) : hint ? (
        <p id={descId} className="text-xs" style={{ color: 'var(--udbhav-foregroundSecondary, #57534e)' }}>
          {hint}
        </p>
      ) : null}
      {helperText && (
        <p id={`${inputId}-helper`} className="text-xs" style={{ color: 'var(--udbhav-foregroundSecondary, #57534e)' }}>{helperText}</p>
      )}
      {rightAdornment && (
        <span className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] text-[var(--udbhav-foregroundSecondary,#57534e)]">{rightAdornment}</span>
      )}
    </div>
  )
})

export interface SelectOption {
  value: string
  label: string
  disabled?: boolean
}

export interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string
  options: readonly SelectOption[]
  hint?: string
  error?: string
}

export const SelectField = forwardRef<HTMLSelectElement, SelectFieldProps>(
  function SelectField({ label, options, hint, error, id, className = '', required, style, ...rest }, ref) {
    const generatedId = useId()
    const selectId = id ?? generatedId
    const descId = error ? `${selectId}-error` : hint ? `${selectId}-hint` : undefined

    return (
      <div className="flex min-w-0 flex-col gap-1">
        <label
          htmlFor={selectId}
          className="text-sm font-medium"
          style={{ color: 'var(--udbhav-foreground, #1c1917)' }}
        >
          {label}
          {required && (
            <span aria-hidden="true" className="ml-0.5 text-[color:var(--udbhav-errorText,#b91c1c)]">
              *
            </span>
          )}
        </label>
        <select
          ref={ref}
          id={selectId}
          required={required}
          aria-required={required || undefined}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={descId}
          className={[
            'min-h-11 min-w-0 w-full placeholder:text-[color:var(--udbhav-foregroundSecondary,#57534e)] rounded-md px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2',
            className,
          ]
            .filter(Boolean)
            .join(' ')}
          style={{
            backgroundColor: 'var(--udbhav-surface, #ffffff)',
            color: 'var(--udbhav-foreground, #1c1917)',
            border: `1px solid ${error ? 'var(--udbhav-error, #dc2626)' : 'var(--udbhav-controlBorder, #78716c)'}`,
            outlineColor: 'var(--udbhav-borderFocus, #15803d)',
            ...style,
          }}
          {...rest}
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value} disabled={opt.disabled}>
              {opt.label}
            </option>
          ))}
        </select>
        {error ? (
          <p id={descId} role="alert" className="text-xs font-medium text-[color:var(--udbhav-errorText,#b91c1c)]">
            {error}
          </p>
        ) : hint ? (
          <p id={descId} className="text-xs" style={{ color: 'var(--udbhav-foregroundSecondary, #57534e)' }}>
            {hint}
          </p>
        ) : null}
      </div>
    )
  },
)
