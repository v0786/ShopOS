/**
 * E09 CRM — typed errors.
 */

export class CrmError extends Error {
  readonly status: number
  readonly code: string

  constructor(message: string, status: number, code: string) {
    super(message)
    this.name = 'CrmError'
    this.status = status
    this.code = code
  }
}

export function crmError(message: string, status: number, code: string): CrmError {
  return new CrmError(message, status, code)
}

export const CrmErrorCode = {
  NOT_AUTHENTICATED: 'CRM_NOT_AUTHENTICATED',
  NOT_AUTHORIZED: 'CRM_NOT_AUTHORIZED',
  NOT_ACTIVE_MEMBER: 'CRM_NOT_ACTIVE_MEMBER',
  CUSTOMER_NOT_FOUND: 'CRM_CUSTOMER_NOT_FOUND',
  CUSTOMER_NOT_ACCESSIBLE: 'CRM_CUSTOMER_NOT_ACCESSIBLE',
  INVALID_NAME: 'CRM_INVALID_NAME',
  DATABASE: 'CRM_DATABASE_ERROR',
} as const

export type CrmErrorCode = (typeof CrmErrorCode)[keyof typeof CrmErrorCode]
