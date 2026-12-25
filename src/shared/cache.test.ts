/**
 * PERF-01 — TTL cache unit tests.
 */
import { describe, expect, it } from 'vitest'
import { TTLCache, createNamespacedCache } from './cache'

describe('TTLCache (PERF-01)', () => {
  it('set and get a value', () => {
    const cache = new TTLCache<string>()
    cache.set('a', 'hello')
    expect(cache.get('a')).toBe('hello')
  })

  it('returns undefined for missing key', () => {
    const cache = new TTLCache<string>()
    expect(cache.get('missing')).toBeUndefined()
  })

  it('expires after TTL', () => {
    const cache = new TTLCache<string>(50)
    cache.set('a', 'hello')
    expect(cache.get('a')).toBe('hello')
    // Manually expire by setting a past expiry
    ;(cache as any).map.get('a')!.expiry = Date.now() - 1000
    expect(cache.get('a')).toBeUndefined()
  })

  it('delete removes a key', () => {
    const cache = new TTLCache<string>()
    cache.set('a', 'hello')
    expect(cache.delete('a')).toBe(true)
    expect(cache.get('a')).toBeUndefined()
    expect(cache.delete('a')).toBe(false)
  })

  it('clear removes all entries', () => {
    const cache = new TTLCache<string>()
    cache.set('a', '1')
    cache.set('b', '2')
    cache.clear()
    expect(cache.size()).toBe(0)
  })

  it('namespaced cache prefixes keys', () => {
    const cache = createNamespacedCache<string>('pos')
    cache.set('a', 'hello')
    expect(cache.get('a')).toBe('hello')
  })
})
