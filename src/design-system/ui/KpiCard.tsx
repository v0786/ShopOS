import React from 'react';

export interface KpiCardProps {
  label: string;
  value: string;
  context?: string;
  delta?: string;
  deltaTone?: 'positive' | 'warning' | 'negative' | 'neutral';
  onClick?: () => void;
}

const DELTA_COLOR = {
  positive: 'text-[var(--udbhav-ds-success-text)]',
  warning: 'text-[var(--udbhav-ds-warning-text)]',
  negative: 'text-[var(--udbhav-ds-error-text)]',
  neutral: 'text-[var(--udbhav-ds-text-muted)]',
};

export const KpiCard: React.FC<KpiCardProps> = ({
  label,
  value,
  context,
  delta,
  deltaTone = 'neutral',
  onClick,
}) => {
  const inner = (
    <>
      <span className="text-[13px] font-medium text-[var(--udbhav-ds-text-muted)] leading-snug">
        {label}
      </span>
      <span className="text-[24px] sm:text-[26px] font-bold tracking-tight text-[var(--udbhav-ds-text)] tabular-nums leading-tight mt-2">
        {value}
      </span>
      {(delta || context) && (
        <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] mt-2 leading-snug">
          {delta && <span className={`font-medium tabular-nums ${DELTA_COLOR[deltaTone]}`}>{delta}</span>}
          {delta && context && (
            <span aria-hidden="true" className="text-[var(--udbhav-ds-text-subtle)]">
              ·
            </span>
          )}
          {context && <span className="text-[var(--udbhav-ds-text-subtle)]">{context}</span>}
        </span>
      )}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="w-full text-left flex flex-col p-4 sm:p-5 rounded-[var(--udbhav-ds-radius-lg)] border border-[var(--udbhav-ds-border)] bg-[var(--udbhav-ds-surface)] hover:border-[var(--udbhav-ds-border-strong)] hover:bg-[var(--udbhav-ds-surface-raised)] transition-colors cursor-pointer min-w-0"
      >
        {inner}
      </button>
    );
  }

  return (
    <div className="flex flex-col p-4 sm:p-5 rounded-[var(--udbhav-ds-radius-lg)] border border-[var(--udbhav-ds-border)] bg-[var(--udbhav-ds-surface)] min-w-0">
      {inner}
    </div>
  );
};
