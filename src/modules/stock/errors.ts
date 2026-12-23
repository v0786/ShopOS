/**
 * E05A Stock ledger — typed errors.
 */

export class StockError extends Error {
  readonly status: number
  readonly code: string

  constructor(message: string, status: number, code: string) {
    super(message)
    this.name = 'StockError'
    this.status = status
    this.code = code
  }
}

export function stockError(message: string, status: number, code: string): StockError {
  return new StockError(message, status, code)
}

export const StockErrorCode = {
  NOT_AUTHENTICATED: 'STOCK_NOT_AUTHENTICATED',
  NOT_AUTHORIZED: 'STOCK_NOT_AUTHORIZED',
  NOT_ACTIVE_MEMBER: 'STOCK_NOT_ACTIVE_MEMBER',
  INVALID_INPUT: 'STOCK_INVALID_INPUT',
  DATABASE: 'STOCK_DATABASE_ERROR',
} as const

export type StockErrorCode = (typeof StockErrorCode)[keyof typeof StockErrorCode]
