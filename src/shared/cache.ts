/**
 * PERF-01 — In-memory cache with TTL and invalidation.
 *
 * Simple client-side cache for frequently accessed data (e.g. catalogue lookups,
 * dropdown options). Not the financial source of truth — Redis/server cache is
 * authoritative for production. All values expire after a configurable TTL.
 */

export interface CacheEntry<T> {
  value: T
  expiry: number
}

export class TTLCache<T> {
  private map = new Map<string, CacheEntry<T>>
  private defaultTtlMs: number

  constructor(defaultTtlMs: number = 60_000) {
    this.defaultTtlMs = defaultTtlMs
  }

  /** Get a value by key. Returns undefined if missing or expired. */
  get(key: string): T | undefined {
    const entry = this.map.get(key)
    if (!entry) return undefined
    if (Date.now() > entry.expiry) {
      this.map.delete(key)
      return undefined
    }
    return entry.value
  }

  /** Set a value with an optional TTL override. */
  set(key: string, value: T, ttlMs?: number): void {
    this.map.set(key, {
      value,
      expiry: Date.now() + (ttlMs ?? this.defaultTtlMs),
    })
  }

  /** Delete a key. */
  delete(key: string): boolean {
    return this.map.delete(key)
  }

  /** Clear all entries. */
  clear(): void {
    this.map.clear()
  }

  /** Number of entries (including expired ones not yet accessed). */
  size(): number {
    return this.map.size
  }

  /** Remove all expired entries. */
  cleanup(): number {
    let removed = 0
    const now = Date.now()
    for (const [key, entry] of this.map) {
      if (now > entry.expiry) {
        this.map.delete(key)
        removed += 1
      }
    }
    return removed
  }
}

/**
 * Create a namespaced cache. Keys are prefixed to avoid collisions.
 */
export function createNamespacedCache<T>(namespace: string, defaultTtlMs?: number) {
  const cache = new TTLCache<T>(defaultTtlMs)
  return {
    get: (key: string) => cache.get(`${namespace}:${key}`),
    set: (key: string, value: T, ttlMs?: number) => cache.set(`${namespace}:${key}`, value, ttlMs),
    delete: (key: string) => cache.delete(`${namespace}:${key}`),
    clear: () => cache.clear(),
    size: () => cache.size(),
    cleanup: () => cache.cleanup(),
  }
}
