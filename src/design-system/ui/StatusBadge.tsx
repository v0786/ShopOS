import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  Lock,
  WifiOff,
  XCircle,
} from 'lucide-react';

export type StatusTone = 'success' | 'warning' | 'error' | 'info' | 'neutral' | 'offline' | 'locked';

export interface StatusBadgeProps {
  tone: StatusTone;
  label: string;
  compact?: boolean;
}

const TONE_MAP: Record<StatusTone, { cls: string; icon: React.ReactNode }> = {
  success: {
    cls: 'text-[var(--udbhav-ds-success-text)] bg-[var(--udbhav-ds-success-soft)] border-[var(--udbhav-ds-success-border)]',
    icon: <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  },
  warning: {
    cls: 'text-[var(--udbhav-ds-warning-text)] bg-[var(--udbhav-ds-warning-soft)] border-[var(--udbhav-ds-warning-border)]',
    icon: <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  },
  error: {
    cls: 'text-[var(--udbhav-ds-error-text)] bg-[var(--udbhav-ds-error-soft)] border-[var(--udbhav-ds-error-border)]',
    icon: <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  },
  info: {
    cls: 'text-[var(--udbhav-ds-info-text)] bg-[var(--udbhav-ds-info-soft)] border-[var(--udbhav-ds-info-border)]',
    icon: <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  },
  neutral: {
    cls: 'text-[var(--udbhav-ds-neutral-text)] bg-[var(--udbhav-ds-neutral-soft)] border-[var(--udbhav-ds-neutral-border)]',
    icon: <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  },
  offline: {
    cls: 'text-[var(--udbhav-ds-warning-text)] bg-[var(--udbhav-ds-warning-soft)] border-[var(--udbhav-ds-warning-border)]',
    icon: <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  },
  locked: {
    cls: 'text-[var(--udbhav-ds-neutral-text)] bg-[var(--udbhav-ds-neutral-soft)] border-[var(--udbhav-ds-border-strong)]',
    icon: <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  },
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({ tone, label, compact = false }) => {
  const config = TONE_MAP[tone];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[var(--udbhav-ds-radius-sm)] border font-medium leading-tight whitespace-nowrap ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-[12px]'
      } ${config.cls}`}
    >
      {config.icon}
      <span>{label}</span>
    </span>
  );
};
