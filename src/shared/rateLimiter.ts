/**
 * SEC-02 — Distributed rate limiting (client-side token bucket).
 *
 * Provides a token-bucket rate limiter for client-side API calls.
 * In production, this should be backed by a server-side rate limiter
 * (e.g. Redis-backed) since client-side limits can be bypassed.
 */

export interface RateLimitConfig {
  /** Maximum tokens in the bucket. */
  maxTokens: number
  /** Tokens added per second. */
  refillRatePerSec: number
}

export interface RateLimitResult {
  allowed: boolean
  remainingTokens: number
  resetAfterMs: number
}

/**
 * Token bucket rate limiter.
 */
export class RateLimiter {
  private tokens: number
  private lastRefill: number
  private config: RateLimitConfig

  constructor(config: RateLimitConfig) {
    this.config = config
    this.tokens = config.maxTokens
    this.lastRefill = Date.now()
  }

  /**
   * Try to consume one token. Returns whether the request is allowed.
   */
  consume(): RateLimitResult {
    this.refill()

    if (this.tokens >= 1) {
      this.tokens -= 1
      return {
        allowed: true,
        remainingTokens: this.tokens,
        resetAfterMs: 0,
      }
    }

    // Not enough tokens — compute when the next token will be available
    const needed = 1 - this.tokens
    const msPerToken = 1000 / this.config.refillRatePerSec
    return {
      allowed: false,
      remainingTokens: this.tokens,
      resetAfterMs: Math.ceil(needed * msPerToken),
    }
  }

  private refill(): void {
    const now = Date.now()
    const elapsedSec = (now - this.lastRefill) / 1000
    const refill = elapsedSec * this.config.refillRatePerSec
    this.tokens = Math.min(this.config.maxTokens, this.tokens + refill)
    this.lastRefill = now
  }
}

/**
 * Create a rate limiter for a given endpoint/key.
 * Multiple limiters can be used for different endpoints or tenants.
 */
export function createRateLimiter(config: RateLimitConfig): RateLimiter {
  return new RateLimiter(config)
}
