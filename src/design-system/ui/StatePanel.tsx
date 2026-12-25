import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Inbox,
  Lock,
  SearchX,
  WifiOff,
} from 'lucide-react';
import { EmptyState } from './EmptyState';
import { TableSkeleton } from './Skeleton';
import { Button } from './Button';

export type StatePanelKind =
  | 'loading'
  | 'empty'
  | 'no-results'
  | 'error'
  | 'offline'
  | 'permission-denied'
  | 'success';

export interface StatePanelProps {
  kind: StatePanelKind;
  title?: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  skeletonRows?: number;
}

export const StatePanel: React.FC<StatePanelProps> = ({
  kind,
  title,
  description,
  actionLabel,
  onAction,
  skeletonRows = 5,
}) => {
  if (kind === 'loading') {
    return <TableSkeleton rows={skeletonRows} cols={5} />;
  }

  if (kind === 'empty') {
    return (
      <EmptyState
        icon={<Inbox className="h-5 w-5" aria-hidden="true" />}
        title={title ?? 'No records yet'}
        description={
          description ?? 'Once you add your first entry, it will appear here with full audit history.'
        }
        actionLabel={actionLabel}
        onAction={onAction}
      />
    );
  }

  if (kind === 'no-results') {
    return (
      <EmptyState
        icon={<SearchX className="h-5 w-5" aria-hidden="true" />}
        title={title ?? 'No matching results'}
        description={
          description ?? 'Try clearing filters or searching with a different name, SKU, phone, or IMEI.'
        }
        actionLabel={actionLabel ?? 'Reset filters'}
        onAction={onAction}
      />
    );
  }

  if (kind === 'error') {
    return (
      <div
        role="alert"
        className="flex flex-col items-center justify-center text-center py-12 px-6 rounded-[var(--udbhav-ds-radius-lg)] border border-[var(--udbhav-ds-error-border)] bg-[var(--udbhav-ds-error-soft)]"
      >
        <div className="h-11 w-11 rounded-[var(--udbhav-ds-radius-md)] bg-[var(--udbhav-ds-surface)] border border-[var(--udbhav-ds-error-border)] flex items-center justify-center text-[var(--udbhav-ds-error)] mb-4">
          <AlertTriangle className="h-5 w-5" aria-hidden="true" />
        </div>
        <h3 className="text-[16px] font-semibold text-[var(--udbhav-ds-error-text)]">
          {title ?? 'Unable to load data'}
        </h3>
        <p className="text-[13.5px] text-[var(--udbhav-ds-error-text)] opacity-90 mt-1.5 max-w-md leading-relaxed">
          {description ?? 'A network interruption occurred while fetching store records. Your saved offline drafts remain safe.'}
        </p>
        {onAction && (
          <Button variant="outline" size="md" onClick={onAction} className="mt-5">
            {actionLabel ?? 'Retry'}
          </Button>
        )}
      </div>
    );
  }

  if (kind === 'offline') {
    return (
      <div
        role="status"
        className="flex flex-col items-center justify-center text-center py-12 px-6 rounded-[var(--udbhav-ds-radius-lg)] border border-[var(--udbhav-ds-warning-border)] bg-[var(--udbhav-ds-warning-soft)]"
      >
        <div className="h-11 w-11 rounded-[var(--udbhav-ds-radius-md)] bg-[var(--udbhav-ds-surface)] border border-[var(--udbhav-ds-warning-border)] flex items-center justify-center text-[var(--udbhav-ds-warning)] mb-4">
          <WifiOff className="h-5 w-5" aria-hidden="true" />
        </div>
        <h3 className="text-[16px] font-semibold text-[var(--udbhav-ds-warning-text)]">
          {title ?? 'Offline draft mode'}
        </h3>
        <p className="text-[13.5px] text-[var(--udbhav-ds-warning-text)] opacity-90 mt-1.5 max-w-md leading-relaxed">
          {description ??
            'You are currently offline. New bills and edits are stored as unconfirmed drafts pending sync — never marked as finalized GST invoices.'}
        </p>
        {onAction && (
          <Button variant="outline" size="md" onClick={onAction} className="mt-5">
            {actionLabel ?? 'Reconnect (demo)'}
          </Button>
        )}
      </div>
    );
  }

  if (kind === 'permission-denied') {
    return (
      <div
        role="status"
        className="flex flex-col items-center justify-center text-center py-12 px-6 rounded-[var(--udbhav-ds-radius-lg)] border border-[var(--udbhav-ds-border-strong)] bg-[var(--udbhav-ds-surface)]"
      >
        <div className="h-11 w-11 rounded-[var(--udbhav-ds-radius-md)] bg-[var(--udbhav-ds-surface-sunken)] border border-[var(--udbhav-ds-border)] flex items-center justify-center text-[var(--udbhav-ds-text-muted)] mb-4">
          <Lock className="h-5 w-5" aria-hidden="true" />
        </div>
        <h3 className="text-[16px] font-semibold text-[var(--udbhav-ds-text)]">
          {title ?? 'Module locked for your role or plan'}
        </h3>
        <p className="text-[13.5px] text-[var(--udbhav-ds-text-muted)] mt-1.5 max-w-md leading-relaxed">
          {description ??
            'Access to this screen is gated by organization entitlements and role permissions. Contact your business owner or upgrade your plan.'}
        </p>
        {onAction && (
          <Button variant="primary" size="md" onClick={onAction} className="mt-5">
            {actionLabel ?? 'View plans'}
          </Button>
        )}
      </div>
    );
  }

  return (
    <div
      role="status"
      className="flex flex-col items-center justify-center text-center py-12 px-6 rounded-[var(--udbhav-ds-radius-lg)] border border-[var(--udbhav-ds-success-border)] bg-[var(--udbhav-ds-success-soft)]"
    >
      <div className="h-11 w-11 rounded-[var(--udbhav-ds-radius-md)] bg-[var(--udbhav-ds-surface)] border border-[var(--udbhav-ds-success-border)] flex items-center justify-center text-[var(--udbhav-ds-success)] mb-4">
        <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="text-[16px] font-semibold text-[var(--udbhav-ds-success-text)]">
        {title ?? 'Completed'}
      </h3>
      <p className="text-[13.5px] text-[var(--udbhav-ds-success-text)] opacity-90 mt-1.5 max-w-md leading-relaxed">
        {description ?? 'Your changes have been recorded in the store fixture state.'}
      </p>
      {onAction && (
        <Button variant="primary" size="md" onClick={onAction} className="mt-5">
          {actionLabel ?? 'Continue'}
        </Button>
      )}
    </div>
  );
};
