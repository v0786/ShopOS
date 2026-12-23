import { t } from '../i18n/translations'
import { type Locale } from '../tokens'

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/
const PHONE_IN_REGEX = /^(?:\+91|0)?[6-9][0-9]{9}$/

export function validateRequired(
  value: string | null | undefined,
  fieldLabel: string,
  locale: Locale = 'en',
): string | undefined {
  if (!value || value.trim().length === 0) {
    return t(locale, 'validation.required', { field: fieldLabel })
  }
  return undefined
}

export function validatePositiveAmount(
  value: number,
  fieldLabel: string,
  locale: Locale = 'en',
): string | undefined {
  if (!Number.isFinite(value) || value <= 0) {
    return t(locale, 'validation.positiveAmount', { field: fieldLabel })
  }
  return undefined
}

export function validateGstin(value: string, locale: Locale = 'en'): string | undefined {
  const clean = value.trim().toUpperCase()
  if (!clean) return undefined // optional unless explicitly marked required
  if (!GSTIN_REGEX.test(clean)) {
    return t(locale, 'validation.invalidGstin')
  }
  return undefined
}

export function validatePhoneIN(value: string, locale: Locale = 'en'): string | undefined {
  const clean = value.replace(/[\s-]/g, '')
  if (!clean) return undefined
  if (!PHONE_IN_REGEX.test(clean)) {
    return t(locale, 'validation.invalidPhone')
  }
  return undefined
}
