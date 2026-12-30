/**
 * SEC-02 — Local token-bucket rate limiter unit tests.
 * Uses deterministic fake timers; no real-time delays.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RateLimiter, createRateLimiter, type RateLimitConfig } from './rateLimiter'

describe('RateLimiter (SEC-02)', () => {
  const baseConfig: RateLimitConfig = { maxTokens: 5, refillRatePerSec: 10 }
  const START = new Date('2026-12-30T00:00:00.000Z')

  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(START)
  })
  afterEach(() => { vi.useRealTimers() })

  it('allows requests up to maxTokens with exact exhaustion', () => {
    const limiter = new RateLimiter(baseConfig)
    const results = Array.from({ length: 5 }, () => limiter.consume())
    expect(results.every((r) => r.allowed)).toBe(true)
    expect(results.map((r) => r.remainingTokens)).toEqual([4, 3, 2, 1, 0])
    expect(results[4].remainingTokens).toBe(0)

    const denied = limiter.consume()
    expect(denied.allowed).toBe(false)
    expect(denied.remainingTokens).toBe(0)
    expect(denied.resetAfterMs).toBe(100)
  })

  it('rejects requests when bucket is empty', () => {
    const limiter = new RateLimiter({ maxTokens: 1, refillRatePerSec: 1 })
    expect(limiter.consume().allowed).toBe(true)
    expect(limiter.consume().allowed).toBe(false)
    expect(limiter.consume().allowed).toBe(false)
  })

  it('refills tokens over time', () => {
    const limiter = new RateLimiter({ maxTokens: 2, refillRatePerSec: 100 })
    limiter.consume()
    limiter.consume()
    expect(limiter.consume().allowed).toBe(false)
    // 10ms per token at 100/sec; 5ms is still not enough for one whole token.
    vi.advanceTimersByTime(5)
    expect(limiter.consume().allowed).toBe(false)
    vi.advanceTimersByTime(5)
    expect(limiter.consume().allowed).toBe(true)
  })

  it('preserves fractional elapsed time across calls', () => {
    // 100ms per token; sub-token time must accumulate instead of being discarded.
    const limiter = new RateLimiter({ maxTokens: 2, refillRatePerSec: 10 })
    limiter.consume()
    limiter.consume()

    vi.advanceTimersByTime(40)
    const first = limiter.consume()
    expect(first.allowed).toBe(false)
    expect(first.resetAfterMs).toBe(60)

    vi.advanceTimersByTime(40)
    const second = limiter.consume()
    expect(second.allowed).toBe(false)
    expect(second.resetAfterMs).toBe(20)

    vi.advanceTimersByTime(20)
    const third = limiter.consume()
    expect(third.allowed).toBe(true)
    expect(third.remainingTokens).toBe(0)
  })

  it('never produces floating-point drift under rapid consumes', () => {
    const limiter = new RateLimiter(baseConfig)
    for (let i = 0; i < 5; i++) {
      vi.advanceTimersByTime(1)
      expect(limiter.consume().allowed).toBe(true)
    }
    const denied = limiter.consume()
    expect(denied.allowed).toBe(false)
    expect(denied.remainingTokens).toBe(0)
    expect(denied.resetAfterMs).toBeGreaterThan(0)
  })

  it('caps refill at maxTokens after long idle or forward clock jump', () => {
    const limiter = new RateLimiter({ maxTokens: 3, refillRatePerSec: 10 })
    for (let i = 0; i < 3; i++) expect(limiter.consume().allowed).toBe(true)

    vi.advanceTimersByTime(60 * 60 * 1000)
    expect(limiter.consume().allowed).toBe(true)
    expect(limiter.consume().allowed).toBe(true)
    const third = limiter.consume()
    expect(third.allowed).toBe(true)
    expect(third.remainingTokens).toBe(0)
    // After capping, the next-token timer starts from now.
    expect(limiter.consume().resetAfterMs).toBe(100)
  })

  it('computes exact retry timing', () => {
    const limiter = new RateLimiter({ maxTokens: 1, refillRatePerSec: 5 })
    expect(limiter.consume().allowed).toBe(true)
    vi.advanceTimersByTime(199)
    expect(limiter.consume().resetAfterMs).toBe(1)
    vi.advanceTimersByTime(1)
    expect(limiter.consume().allowed).toBe(true)
  })

  it('handles concurrent requests without oversubscribing', async () => {
    const limiter = new RateLimiter({ maxTokens: 3, refillRatePerSec: 10 })
    const results = await Promise.all(Array.from({ length: 8 }, () => limiter.consume()))
    expect(results.filter((r) => r.allowed)).toHaveLength(3)
    expect(results.filter((r) => !r.allowed)).toHaveLength(5)
    expect(results[7].remainingTokens).toBe(0)
  })

  it('handles zero or negative elapsed time from clock adjustments', () => {
    const limiter = new RateLimiter({ maxTokens: 1, refillRatePerSec: 10 })
    expect(limiter.consume().allowed).toBe(true)
    vi.setSystemTime(new Date(START.getTime() - 5_000))
    const denied = limiter.consume()
    expect(denied.allowed).toBe(false)
    expect(denied.resetAfterMs).toBeGreaterThan(0)
    vi.setSystemTime(new Date(START.getTime() + 100))
    expect(limiter.consume().allowed).toBe(true)
  })

  it('isolates independent limiters (users, tenants, endpoints)', () => {
    const tenantA = createRateLimiter({ maxTokens: 1, refillRatePerSec: 0 })
    const tenantB = createRateLimiter({ maxTokens: 1, refillRatePerSec: 0 })
    expect(tenantA.consume().allowed).toBe(true)
    expect(tenantA.consume().allowed).toBe(false)
    expect(tenantB.consume().allowed).toBe(true)
    expect(tenantB.consume().allowed).toBe(false)
  })

  it('rejects invalid configuration and handles disabled refill', () => {
    expect(() => new RateLimiter({ maxTokens: -1, refillRatePerSec: 1 })).toThrow(RangeError)
    expect(() => new RateLimiter({ maxTokens: 1.5, refillRatePerSec: 1 })).toThrow(RangeError)
    expect(() => new RateLimiter({ maxTokens: 1, refillRatePerSec: -1 })).toThrow(RangeError)
    expect(() => new RateLimiter({ maxTokens: 1, refillRatePerSec: Number.NaN })).toThrow(RangeError)

    const disabled = createRateLimiter({ maxTokens: 1, refillRatePerSec: 0 })
    expect(disabled.consume().allowed).toBe(true)
    const denied = disabled.consume()
    expect(denied.allowed).toBe(false)
    expect(denied.resetAfterMs).toBe(Number.POSITIVE_INFINITY)

    const empty = new RateLimiter({ maxTokens: 0, refillRatePerSec: 10 })
    expect(empty.consume().allowed).toBe(false)
  })
})
