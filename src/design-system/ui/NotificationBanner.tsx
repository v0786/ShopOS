import React from 'react';
import { AlertTriangle, CheckCircle2, Info, WifiOff, XCircle } from 'lucide-react';

export type BannerTone = 'info' | 'success' | 'warning' | 'error' | 'offline';

export interface NotificationBannerProps {
  tone: BannerTone;
  title: string;
  description?: string;
  action?: React.ReactNode;
}

const BANNER_STYLES: Record<BannerTone, { box: string; icon: React.ReactNode }> = {
  info: {
    box: 'bg-[var(--udbhav-ds-info-soft)] border-[var(--udbhav-ds-info-border)] text-[var(--udbhav-ds-info-text)]',
    icon: <Info className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />,
  },
  success: {
    box: 'bg-[var(--udbhav-ds-success-soft)] border-[var(--udbhav-ds-success-border)] text-[var(--udbhav-ds-success-text)]',
    icon: <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />,
  },
  warning: {
    box: 'bg-[var(--udbhav-ds-warning-soft)] border-[var(--udbhav-ds-warning-border)] text-[var(--udbhav-ds-warning-text)]',
    icon: <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />,
  },
  offline: {
    box: 'bg-[var(--udbhav-ds-warning-soft)] border-[var(--udbhav-ds-warning-border)] text-[var(--udbhav-ds-warning-text)]',
    icon: <WifiOff className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />,
  },
  error: {
    box: 'bg-[var(--udbhav-ds-error-soft)] border-[var(--udbhav-ds-error-border)] text-[var(--udbhav-ds-error-text)]',
    icon: <XCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />,
  },
};

export const NotificationBanner: React.FC<NotificationBannerProps> = ({
  tone,
  title,
  description,
  action,
}) => {
  const styles = BANNER_STYLES[tone];
  const isError = tone === 'error';

  return (
    <div
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-[var(--udbhav-ds-radius-md)] border px-4 py-3 ${styles.box}`}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        {styles.icon}
        <div className="min-w-0">
          <p className="text-[13px] font-semibold leading-snug">{title}</p>
          {description && (
            <p className="text-[12.5px] opacity-90 leading-snug mt-0.5">{description}</p>
          )}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
};
