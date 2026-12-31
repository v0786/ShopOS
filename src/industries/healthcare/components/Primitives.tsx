/*
 * ShopOS Healthcare — shared primitives.
 *
 * Built on top of the shared production UI kit
 * (src/shared/ui). Healthcare-specific chrome (demo banner, UHID badge,
 * section header, modal shell, restricted screen) is namespaced here and never
 * replaces production components.
 *
 * Regulatory: every medical document preview surfaces the
 * DEMONSTRATION_WATERMARK_TEXT. No real patient data flows through these primitives.
 */

import type { ReactNode } from 'react';
import { ShieldAlert, Lock, Printer, Download, QrCode } from 'lucide-react';
import { Button } from '../../../shared/ui';
import { DEMO_WATERMARK_TEXT } from '../types/healthcare';

export interface DemoBannerProps {
  compact?: boolean;
  message?: string;
  className?: string;
}

export function DemoBanner({ compact = false, message, className = '' }: DemoBannerProps) {
  return (
    <div
      className={`flex items-center gap-2.5 text-xs font-medium leading-snug rounded-xl border px-3 py-2.5 bg-[#fdf3e3] border-[#ebd09e] text-[#78350f] ${
        compact ? 'px-2 py-1.5' : ''
      } ${className}`.trim()}
    >
      <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{message ?? DEMO_WATERMARK_TEXT}</span>
    </div>
  );
}

export interface UHIDBadgeProps {
  uhid: string;
  compact?: boolean;
}

export function UHIDBadge({ uhid, compact = false }: UHIDBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-[var(--udbhav-ds-radius-sm)] border font-mono text-xs font-medium tabular-nums ${
        compact ? 'px-1.5 py-0.5 text-[11px]' : 'px-2 py-1 text-[12px]'
      } bg-[#f1f5f9] border-[#cbd5e1] text-[#334155]`}
    >
      {uhid}
    </span>
  );
}

export interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}

export function SectionHeader({ title, subtitle, action }: SectionHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div>
        <h2 className="text-sm font-semibold text-[var(--udbhav-ds-text)]">
          {title}
        </h2>
        {subtitle && (
          <p className="text-xs text-[var(--udbhav-ds-text-muted)]">{subtitle}</p>
        )}
      </div>
      {action && <div className="flex items-center gap-2">{action}</div>}
    </div>
  );
}

export interface ModalShellProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}

export function ModalShell({ open, onClose, title, children }: ModalShellProps) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div className="relative bg-[var(--udbhav-ds-surface)] border border-[var(--udbhav-ds-border)] rounded-[var(--udbhav-ds-radius-lg)] p-6 w-full max-w-2xl shadow-[var(--udbhav-ds-shadow-lg)]">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-semibold text-[var(--udbhav-ds-text)]">{title}</h3>
          <Button variant="ghost" size="sm" onClick={onClose} className="flex items-center gap-1.5">
            <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
            Close
          </Button>
        </div>
        <div className="max-h-[70vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export interface StatusTextProps {
  label: string;
  tone?: 'neutral' | 'positive' | 'warning' | 'danger' | 'info';
}

const HC_TONE: Record<string, string> = {
  positive: 'text-emerald-700 dark:text-emerald-400',
  warning: 'text-amber-700 dark:text-amber-400',
  danger: 'text-rose-700 dark:text-rose-400',
  info: 'text-sky-700 dark:text-sky-400',
  neutral: 'text-[var(--udbhav-ds-text-muted)] dark:text-[var(--udbhav-ds-text-muted)]',
};

export function StatusText({ label, tone = 'neutral' }: StatusTextProps) {
  return (
    <span className={`text-xs font-medium leading-tight ${HC_TONE[tone] ?? HC_TONE.neutral}`}>
      {label}
    </span>
  );
}

export interface RestrictedScreenProps {
  title?: string;
  description?: string;
  onUnlock?: () => void;
}

export function RestrictedScreen({ title, description, onUnlock }: RestrictedScreenProps) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[400px] text-center p-6">
      <Lock className="w-16 h-16 text-[var(--udbhav-ds-text-muted)] mb-4" aria-hidden="true" />
      <h3 className="text-base font-semibold text-[var(--udbhav-ds-text)]">
        {title ?? 'Restricted Clinical Record'}
      </h3>
      <p className="text-sm text-[var(--udbhav-ds-text-muted)] mt-2 max-w-xs">
        {description ??
          'Current demonstration role does not have permission to view confidential medical records. Business ownership alone does not grant clinical access.'}
      </p>
      {onUnlock && (
        <Button variant="primary" size="sm" onClick={onUnlock} className="mt-6">
          Resume Demo Session
        </Button>
      )}
      <DemoBanner compact message={DEMO_WATERMARK_TEXT} className="mt-6" />
    </div>
  );
}

export interface BarcodePreviewProps {
  value: string;
}

export function BarcodePreview({ value }: BarcodePreviewProps) {
  return (
    <div className="flex items-center gap-1 px-3 py-1.5 bg-[#f8fafc] border border-[#e2e8f0] rounded-md font-mono text-xs text-[#475569]">
      {value.split('').map((ch, i) => (
        <span key={i} className={`w-[2px] ${ch === ' ' ? 'bg-transparent' : 'bg-[#94a3b8]'}`} style={{ height: '24px' }} aria-hidden="true" />
      ))}
      <span className="mt-1.5 text-[10px]">{value}</span>
    </div>
  );
}

export interface QRPlaceholderProps {
  label?: string;
}

export function QRPlaceholder({ label = 'Scan to verify report' }: QRPlaceholderProps) {
  return (
    <div className="flex flex-col items-center gap-2 p-3 bg-[#f8fafc] border border-[#e2e8f0] rounded-md">
      <div className="w-16 h-16 border border-dashed rounded flex items-center justify-center">
        <QrCode className="w-full h-full text-[#94a3b8]" />
      </div>
      <span className="text-[10px] text-[var(--udbhav-ds-text-muted)]">{label}</span>
    </div>
  );
}

export interface PrintActionProps {
  onPrint: () => void;
  label?: string;
}

export function PrintAction({ onPrint, label = 'Print' }: PrintActionProps) {
  return (
    <Button variant="secondary" size="sm" onClick={onPrint} className="flex items-center gap-1.5">
      <Printer className="h-4 w-4 shrink-0" aria-hidden="true" />
      {label}
    </Button>
  );
}

export interface DownloadActionProps {
  onDownload: () => void;
  label?: string;
}

export function DownloadAction({ onDownload, label = 'Download' }: DownloadActionProps) {
  return (
    <Button variant="ghost" size="sm" onClick={onDownload} className="flex items-center gap-1.5">
      <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
      {label}
    </Button>
  );
}
