import React from 'react';
import { Button } from './Button';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryAction?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  secondaryAction,
}) => (
  <div className="flex flex-col items-center justify-center text-center py-12 px-6 rounded-[var(--udbhav-ds-radius-lg)] border border-[var(--udbhav-ds-border)] bg-[var(--udbhav-ds-surface)]">
    {icon && (
      <div className="h-11 w-11 rounded-[var(--udbhav-ds-radius-md)] bg-[var(--udbhav-ds-surface-sunken)] border border-[var(--udbhav-ds-border)] flex items-center justify-center text-[var(--udbhav-ds-text-muted)] mb-4">
        {icon}
      </div>
    )}
    <h3 className="text-[16px] font-semibold text-[var(--udbhav-ds-text)] max-w-md">{title}</h3>
    <p className="text-[13.5px] text-[var(--udbhav-ds-text-muted)] mt-1.5 max-w-md leading-relaxed">
      {description}
    </p>
    {(actionLabel || secondaryAction) && (
      <div className="flex flex-wrap items-center justify-center gap-2.5 mt-5">
        {actionLabel && onAction && (
          <Button variant="primary" size="md" onClick={onAction}>
            {actionLabel}
          </Button>
        )}
        {secondaryAction}
      </div>
    )}
  </div>
);
