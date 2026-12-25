import React, { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, Info, AlertTriangle, X, XCircle } from 'lucide-react';

export type ToastTone = 'success' | 'info' | 'warning' | 'error';

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: ToastTone;
}

interface ToastContextValue {
  pushToast: (title: string, tone?: ToastTone, description?: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<ToastItem[]>([]);

  const remove = useCallback((id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (title: string, tone: ToastTone = 'info', description?: string) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setItems((prev) => [...prev.slice(-3), { id, title, tone, description }]);
      window.setTimeout(() => remove(id), 4200);
    },
    [remove]
  );

  return (
    <ToastContext.Provider value={{ pushToast }}>
      {children}
      <div
        aria-live="polite"
        aria-relevant="additions"
        className="fixed bottom-20 lg:bottom-5 right-4 left-4 sm:left-auto z-[60] flex flex-col gap-2 sm:w-[360px] pointer-events-none no-print"
      >
        {items.map((item) => {
          const icon =
            item.tone === 'success' ? (
              <CheckCircle2 className="h-4 w-4 text-[var(--udbhav-ds-success)] shrink-0 mt-0.5" />
            ) : item.tone === 'error' ? (
              <XCircle className="h-4 w-4 text-[var(--udbhav-ds-error)] shrink-0 mt-0.5" />
            ) : item.tone === 'warning' ? (
              <AlertTriangle className="h-4 w-4 text-[var(--udbhav-ds-warning)] shrink-0 mt-0.5" />
            ) : (
              <Info className="h-4 w-4 text-[var(--udbhav-ds-info)] shrink-0 mt-0.5" />
            );

          return (
            <div
              key={item.id}
              role={item.tone === 'error' ? 'alert' : 'status'}
              className="pointer-events-auto flex items-start gap-2.5 rounded-[var(--udbhav-ds-radius-lg)] border border-[var(--udbhav-ds-border-strong)] bg-[var(--udbhav-ds-surface)] p-3.5 shadow-[var(--udbhav-ds-shadow-md)]"
            >
              {icon}
              <div className="min-w-0 flex-1">
                <p className="text-[13.5px] font-semibold text-[var(--udbhav-ds-text)] leading-snug">
                  {item.title}
                </p>
                {item.description && (
                  <p className="text-[12.5px] text-[var(--udbhav-ds-text-muted)] mt-0.5 leading-snug">
                    {item.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => remove(item.id)}
                className="p-1 rounded-[var(--udbhav-ds-radius-sm)] text-[var(--udbhav-ds-text-muted)] hover:text-[var(--udbhav-ds-text)] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
