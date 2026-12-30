/**
 * SEC-02 — Local token-bucket rate limiter.
 *
 * Intended for local/client-side request pacing only. It is an in-memory
 * limiter per instance and is NOT a reliable global rate limit across
 * serverless instances, browsers, or tenants. Server-side RPCs, RLS and
 * authoritative distributed enforcement remain required for production.
 */

export interface RateLimitConfig {
  /** Maximum whole tokens in the bucket. */
  maxTokens: number
  /** Whole tokens added per second (0 disables refill). */
  refillRatePerSec: number
}

export interface RateLimitResult {
  allowed: boolean
  /** Whole tokens currently available to consume. */
  remainingTokens: number
  /** Milliseconds until the next token is available (Infinity when refill is disabled). */
  resetAfterMs: number
}

/**
 * Whole-token bucket rate limiter. Sub-token elapsed time is retained between
 * calls so steady drip refills stay accurate without floating-point drift.
 */
export class RateLimiter {
  private tokens: number
  private lastRefill: number
  private config: RateLimitConfig

  constructor(config: RateLimitConfig) {
    if (!Number.isInteger(config.maxTokens) || config.maxTokens < 0
      || !Number.isFinite(config.refillRatePerSec) || config.refillRatePerSec < 0) {
      throw new RangeError('RateLimiter requires integer maxTokens >= 0 and finite refillRatePerSec >= 0')
    }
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

    const msPerToken = 1000 / this.config.refillRatePerSec
    return {
      allowed: false,
      remainingTokens: this.tokens,
      resetAfterMs: Number.isFinite(msPerToken)
        ? Math.max(1, Math.ceil(msPerToken - (Date.now() - this.lastRefill)))
        : Number.POSITIVE_INFINITY,
    }
  }

  private refill(): void {
    const now = Date.now()
    const elapsedMs = now - this.lastRefill
    // Guard against negative/zero elapsed time (clock adjustments).
    if (elapsedMs <= 0) return
    const msPerToken = 1000 / this.config.refillRatePerSec
    if (!Number.isFinite(msPerToken) || msPerToken <= 0) return
    const accrued = Math.floor(elapsedMs / msPerToken)
    if (accrued <= 0) return
    this.tokens = Math.min(this.config.maxTokens, this.tokens + accrued)
    // Keep sub-token remainder; cap at now after long idle or forward clock jump.
    this.lastRefill = Math.min(now, this.lastRefill + accrued * msPerToken)
  }
}

/**
 * Create a limiter for a given endpoint/key.
 * Multiple limiters can be used for different endpoints or tenants.
 */
export function createRateLimiter(config: RateLimitConfig): RateLimiter {
  return new RateLimiter(config)
}
