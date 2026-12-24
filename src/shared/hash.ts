/**
 * Small deterministic hashing utilities for request idempotency hashes.
 *
 * These hashes are advisory replay-detection inputs sent as `p_request_hash`
 * to trusted stock RPCs; the server additionally binds the observed payload
 * into the stored hash (E05A stock_request_hash), so a fast non-cryptographic
 * hash is sufficient here.
 */

/** Deterministic djb2-xor hash of a string, returned as a hex string. */
export function djb2Hash(text: string): string {
  let hash = 5381
  for (let i = 0; i < text.length; i += 1) {
    hash = ((hash << 5) + hash + text.charCodeAt(i)) | 0
  }
  return (hash >>> 0).toString(16)
}

/** Stable hash of a JSON-serializable request payload. */
export function stableRequestHash(value: unknown): string {
  return djb2Hash(JSON.stringify(value))
}
