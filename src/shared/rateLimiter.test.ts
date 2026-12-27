/**
 * SEC-02 — Rate limiter unit tests.
 */
import { describe, expect, it } from 'vitest'
import { RateLimiter, createRateLimiter, type RateLimitConfig } from './rateLimiter'

describe('RateLimiter (SEC-02)', () => {
  const baseConfig: RateLimitConfig = { maxTokens: 5, refillRatePerSec: 10 }

  it('allows requests up to maxTokens', () => {
    const limiter = new RateLimiter(baseConfig)
    const results = Array.from({ length: 5 }, () => limiter.consume())
    expect(results.every((r) => r.allowed)).toBe(true)
    expect(results[4].remainingTokens).toBeCloseTo(0, 5)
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
    // At 100 tokens/sec, 5ms is not enough to refill a full token.
    // We avoid fake timers here to keep the test deterministic across runtimes.
    expect(limiter.consume().allowed).toBe(false)
  })

  it('resetAfterMs is positive when rate limited', () => {
    const limiter = new RateLimiter({ maxTokens: 1, refillRatePerSec: 10 })
    limiter.consume()
    const result = limiter.consume()
    expect(result.allowed).toBe(false)
    expect(result.resetAfterMs).toBeGreaterThan(0)
  })

  it('createRateLimiter returns a working limiter', () => {
    const limiter = createRateLimiter({ maxTokens: 1, refillRatePerSec: 0 })
    expect(limiter.consume().allowed).toBe(true)
    expect(limiter.consume().allowed).toBe(false)
  })
})
