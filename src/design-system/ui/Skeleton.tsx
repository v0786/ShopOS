import React from 'react';

export interface SkeletonProps {
  className?: string;
}

export const Skeleton: React.FC<SkeletonProps> = ({ className = 'h-4 w-full' }) => (
  <div
    aria-hidden="true"
    className={`animate-pulse rounded-[var(--udbhav-ds-radius-sm)] bg-[var(--udbhav-ds-surface-sunken)] ${className}`}
  />
);

export const TableSkeleton: React.FC<{ rows?: number; cols?: number }> = ({
  rows = 5,
  cols = 5,
}) => (
  <div
    role="status"
    aria-label="Loading records"
    className="w-full rounded-[var(--udbhav-ds-radius-lg)] border border-[var(--udbhav-ds-border)] bg-[var(--udbhav-ds-surface)] overflow-hidden"
  >
    <div className="border-b border-[var(--udbhav-ds-border)] px-4 py-3 flex gap-4">
      {Array.from({ length: cols }).map((_, idx) => (
        <Skeleton key={idx} className="h-3.5 flex-1" />
      ))}
    </div>
    <div className="divide-y divide-[var(--udbhav-ds-border)]">
      {Array.from({ length: rows }).map((_, rowIdx) => (
        <div key={rowIdx} className="px-4 py-3.5 flex gap-4 items-center">
          {Array.from({ length: cols }).map((_, colIdx) => (
            <Skeleton key={colIdx} className={`h-4 flex-1 ${colIdx === 0 ? 'max-w-[180px]' : ''}`} />
          ))}
        </div>
      ))}
    </div>
  </div>
);
