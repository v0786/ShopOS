/**
 * SCALE-05 — Idempotency key unit tests.
 */
import { describe, expect, it } from 'vitest'
import {
  createIdempotencyKey,
  isValidIdempotencyKey,
  getIdempotencyNamespace,
} from './idempotency'

describe('idempotency keys (SCALE-05)', () => {
  it('generates deterministic keys for same namespace + payload', () => {
    const payload = { productId: 'prod-1', quantity: 2 }
    const key1 = createIdempotencyKey('sale', payload)
    const key2 = createIdempotencyKey('sale', payload)
    expect(key1).toBe(key2)
  })

  it('generates different keys for different namespaces', () => {
    const payload = { productId: 'prod-1', quantity: 2 }
    const saleKey = createIdempotencyKey('sale', payload)
    const stockKey = createIdempotencyKey('stock', payload)
    expect(saleKey).not.toBe(stockKey)
  })

  it('generates different keys for different payloads', () => {
    const key1 = createIdempotencyKey('sale', { productId: 'a' })
    const key2 = createIdempotencyKey('sale', { productId: 'b' })
    expect(key1).not.toBe(key2)
  })

  it('validates well-formed keys', () => {
    expect(isValidIdempotencyKey('sale:abc123')).toBe(true)
    expect(isValidIdempotencyKey('stock:xyz789')).toBe(true)
  })

  it('rejects malformed keys', () => {
    expect(isValidIdempotencyKey('')).toBe(false)
    expect(isValidIdempotencyKey('nocolon')).toBe(false)
    expect(isValidIdempotencyKey(':nospace')).toBe(false)
    expect(isValidIdempotencyKey('namespace:')).toBe(false)
  })

  it('extracts namespace from key', () => {
    expect(getIdempotencyNamespace('sale:abc123')).toBe('sale')
    expect(getIdempotencyNamespace('stock:xyz789')).toBe('stock')
    expect(getIdempotencyNamespace('bad')).toBe(null)
    expect(getIdempotencyNamespace('')).toBe(null)
  })
})
