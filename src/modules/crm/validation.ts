/**
 * E09 CRM — input validation.
 */

import { crmError, CrmErrorCode } from './errors'

export function validateName(value: unknown): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw crmError('Customer name is required', 400, CrmErrorCode.INVALID_NAME)
  }
  return value.trim()
}

export function validatePhone(value: unknown): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw crmError('Customer phone is required', 400, CrmErrorCode.INVALID_NAME)
  }
  return value.trim()
}
