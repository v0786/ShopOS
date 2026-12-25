import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

export interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  side?: 'right' | 'bottom' | 'left';
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export const Drawer: React.FC<DrawerProps> = ({
  open,
  onClose,
  title,
  description,
  side = 'right',
  children,
  footer,
}) => {
  const titleId = useId();
  const drawerRef = useRef<HTMLDivElement>(null);
  const prevFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    prevFocus.current = document.activeElement as HTMLElement | null;
    const drawer = drawerRef.current;
    const getFocusables = () =>
      drawer
        ? Array.from(
            drawer.querySelectorAll<HTMLElement>(
              'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
            )
          ).filter((el) => !el.hasAttribute('disabled'))
        : [];
    getFocusables()[0]?.focus();

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'Tab' && drawer) {
        const focusables = getFocusables();
        if (focusables.length === 0) {
          e.preventDefault();
          drawer.focus();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement as HTMLElement | null;
        if (e.shiftKey) {
          if (active === first || !drawer.contains(active)) {
            e.preventDefault();
            last.focus();
          }
        } else if (active === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', handleKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = prevOverflow;
      prevFocus.current?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  const positionClass =
    side === 'bottom'
      ? 'inset-x-0 bottom-0 max-h-[88dvh] rounded-t-[var(--udbhav-ds-radius-xl)] border-t'
      : side === 'left'
      ? 'inset-y-0 left-0 w-full max-w-[320px] border-r'
      : 'inset-y-0 right-0 w-full max-w-md border-l';

  return (
    <div className="fixed inset-0 z-50" role="presentation">
      <div
        className="absolute inset-0 bg-[var(--udbhav-ds-backdrop)] backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`fixed ${positionClass} z-10 flex flex-col border-[var(--udbhav-ds-border)] bg-[var(--udbhav-ds-surface)] shadow-[var(--udbhav-ds-shadow-lg)] focus:outline-none`}
      >
        {side === 'bottom' && (
          <div className="pt-2.5 pb-1 flex justify-center shrink-0" aria-hidden="true">
            <span className="h-1 w-10 rounded-full bg-[var(--udbhav-ds-border-strong)]" />
          </div>
        )}
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-[var(--udbhav-ds-border)] shrink-0">
          <div className="min-w-0">
            <h2 id={titleId} className="text-[16px] font-semibold text-[var(--udbhav-ds-text)] leading-snug">
              {title}
            </h2>
            {description && (
              <p className="text-[12.5px] text-[var(--udbhav-ds-text-muted)] mt-0.5">{description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="min-h-[40px] min-w-[40px] -mr-2 -mt-1 inline-flex items-center justify-center rounded-[var(--udbhav-ds-radius-md)] text-[var(--udbhav-ds-text-muted)] hover:text-[var(--udbhav-ds-text)] hover:bg-[var(--udbhav-ds-surface-sunken)] cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4 min-h-0">{children}</div>
        {footer && (
          <div className="px-5 py-3.5 border-t border-[var(--udbhav-ds-border)] bg-[var(--udbhav-ds-surface-raised)] shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
