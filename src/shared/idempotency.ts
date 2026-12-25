/**
 * SCALE-05 — Idempotency key utilities.
 *
 * Provides helpers for generating and validating idempotency keys used in
 * trusted RPC calls. Idempotency keys prevent duplicate operations when
 * clients retry requests after network failures.
 */

import { stableRequestHash } from './hash'

/**
 * Generate an idempotency key from a namespace and payload.
 * The key is deterministic: same namespace + payload → same key.
 */
export function createIdempotencyKey(
  namespace: string,
  payload: unknown,
): string {
  return `${namespace}:${stableRequestHash(payload)}`
}

/**
 * Validate that an idempotency key has the expected format.
 * Format: `<namespace>:<hash>`
 */
export function isValidIdempotencyKey(key: string): boolean {
  if (typeof key !== 'string' || key.length === 0) return false
  const parts = key.split(':')
  return parts.length >= 2 && parts[0].length > 0 && parts[1].length > 0
}

/**
 * Extract the namespace from an idempotency key.
 */
export function getIdempotencyNamespace(key: string): string | null {
  if (!isValidIdempotencyKey(key)) return null
  return key.split(':')[0]
}
