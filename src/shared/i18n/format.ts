import { type Locale } from '../tokens'

const INTL_LOCALE: Record<Locale, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  mr: 'mr-IN',
}

/** Format rupee amount using Indian numbering (lakhs/crores). */
export function formatINR(amount: number, locale: Locale = 'en'): string {
  const safe = Number.isFinite(amount) ? amount : 0
  return new Intl.NumberFormat(INTL_LOCALE[locale] ?? 'en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe)
}

/** Format fractional or integer quantity with unit label. */
export function formatQty(quantity: number, unit = '', decimalPlaces = 3): string {
  const safe = Number.isFinite(quantity) ? quantity : 0
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimalPlaces,
  }).format(safe)
  return unit ? `${formatted} ${unit}` : formatted
}

/** Format ISO timestamp in IST (`Asia/Kolkata`). */
export function formatDateTimeIST(iso: string, locale: Locale = 'en'): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return new Intl.DateTimeFormat(INTL_LOCALE[locale] ?? 'en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  }).format(d)
}
