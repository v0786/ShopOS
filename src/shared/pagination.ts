/**
 * PERF-02 — Server-side pagination types and helpers.
 *
 * Provides typed pagination input/output for list endpoints and database queries.
 * All pagination is server-side (offset/limit applied in the query), not client-side
 * slicing of full result sets.
 */

export interface PaginationInput {
  /** Page number (1-based). Defaults to 1. */
  page?: number
  /** Page size. Defaults to 25, max 100. */
  pageSize?: number
}

export interface PaginationResult<T> {
  data: T[]
  total: number
  page: number
  pageSize: number
  totalPages: number
  hasNext: boolean
  hasPrevious: boolean
}

export const DEFAULT_PAGE_SIZE = 25
export const MAX_PAGE_SIZE = 100

/**
 * Normalize and clamp pagination input.
 */
export function normalizePagination(input: PaginationInput): {
  page: number
  pageSize: number
  offset: number
} {
  const page = Math.max(1, input.page ?? 1)
  const pageSize = Math.min(
    MAX_PAGE_SIZE,
    Math.max(1, input.pageSize ?? DEFAULT_PAGE_SIZE),
  )
  const offset = (page - 1) * pageSize
  return { page, pageSize, offset }
}

/**
 * Build a paginated result from rows and total count.
 */
export function paginate<T>(
  rows: T[],
  total: number,
  input: PaginationInput,
): PaginationResult<T> {
  const { page, pageSize } = normalizePagination(input)
  const totalPages = Math.ceil(total / pageSize)
  return {
    data: rows,
    total,
    page,
    pageSize,
    totalPages,
    hasNext: page < totalPages,
    hasPrevious: page > 1,
  }
}

/**
 * Build SQL LIMIT/OFFSET clause from pagination input.
 * Use with parameterized queries: `LIMIT $1 OFFSET $2`.
 */
export function paginationLimitOffset(input: PaginationInput): {
  limit: number
  offset: number
  sql: string
} {
  const { pageSize, offset } = normalizePagination(input)
  return { limit: pageSize, offset, sql: 'LIMIT $1 OFFSET $2' }
}
