/**
 * PERF-02 — Server-side pagination unit tests.
 */
import { describe, expect, it } from 'vitest'
import {
  normalizePagination,
  paginate,
  paginationLimitOffset,
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
} from './pagination'

describe('pagination (PERF-02)', () => {
  it('normalizes default pagination', () => {
    const { page, pageSize, offset } = normalizePagination({})
    expect(page).toBe(1)
    expect(pageSize).toBe(DEFAULT_PAGE_SIZE)
    expect(offset).toBe(0)
  })

  it('clamps pageSize to MAX_PAGE_SIZE', () => {
    const { pageSize } = normalizePagination({ pageSize: 9999 })
    expect(pageSize).toBe(MAX_PAGE_SIZE)
  })

  it('computes offset correctly', () => {
    const { offset } = normalizePagination({ page: 3, pageSize: 10 })
    expect(offset).toBe(20)
  })

  it('paginates with hasNext/hasPrevious', () => {
    const data = Array.from({ length: 5 }, (_, i) => ({ id: i + 1 }))
    const result = paginate(data, 50, { page: 2, pageSize: 5 })
    expect(result.page).toBe(2)
    expect(result.pageSize).toBe(5)
    expect(result.total).toBe(50)
    expect(result.totalPages).toBe(10)
    expect(result.hasNext).toBe(true)
    expect(result.hasPrevious).toBe(true)
  })

  it('hasNext false on last page', () => {
    const result = paginate([], 25, { page: 5, pageSize: 5 })
    expect(result.totalPages).toBe(5)
    expect(result.hasNext).toBe(false)
    expect(result.hasPrevious).toBe(true)
  })

  it('hasPrevious false on first page', () => {
    const result = paginate([], 25, { page: 1, pageSize: 5 })
    expect(result.hasPrevious).toBe(false)
    expect(result.hasNext).toBe(true)
  })

  it('paginationLimitOffset produces SQL and values', () => {
    const { limit, offset, sql } = paginationLimitOffset({ page: 2, pageSize: 10 })
    expect(sql).toBe('LIMIT $1 OFFSET $2')
    expect(limit).toBe(10)
    expect(offset).toBe(10)
  })
})
