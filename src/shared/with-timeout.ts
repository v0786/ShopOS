/**
 * REL-03 — API request timeouts.
 *
 * A fetch wrapper that aborts requests after a configurable timeout, so slow
 * or hung supplier/provider calls cannot block the UI indefinitely. Returns a
 * structured result so callers can distinguish timeouts from other failures.
 *
 * This is a client-side timeout; server-side statement/lock timeouts remain
 * configured in the database layer.
 */

export interface FetchTimeoutResult<T> {
  ok: boolean
  data?: T
  error?: string
  status?: number
  timedOut: boolean
}

export interface FetchTimeoutOptions {
  /** Timeout in milliseconds. Defaults to 10000. */
  timeoutMs?: number
  /** Additional headers to send. */
  headers?: Record<string, string>
  /** AbortSignal to compose with the timeout. */
  signal?: AbortSignal
}

/**
 * Fetch with a timeout. On timeout the request is aborted and the result
 * reports timedOut: true. On non-timeout failure reports ok: false with the
 * error message. On success returns the parsed JSON body.
 */
export async function fetchWithTimeout<T = any>(
  input: RequestInfo | URL,
  options: FetchTimeoutOptions = {},
): Promise<FetchTimeoutResult<T>> {
  const { timeoutMs = 10_000, headers, signal: externalSignal } = options

  const controller = new AbortController()
  const internal = setTimeout(() => controller.abort(), timeoutMs)

  // Compose external signal with the internal timeout so either can abort.
  if (externalSignal) {
    const unbind = () => controller.abort()
    externalSignal.addEventListener('abort', unbind, { once: true })
  }

  try {
    const response = await fetch(input, {
      signal: controller.signal,
      headers: headers ?? undefined,
    })
    clearTimeout(internal)
    let data: T | undefined
    const contentType = response.headers.get('content-type') ?? ''
    if (contentType.includes('application/json')) {
      data = (await response.json()) as T
    } else {
      data = (await response.text()) as unknown as T
    }
    return {
      ok: response.ok,
      data,
      status: response.status,
      timedOut: false,
      error: response.ok ? undefined : `HTTP ${response.status}`,
    }
  } catch (err) {
    clearTimeout(internal)
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { ok: false, error: 'Request timed out', timedOut: true }
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
      timedOut: false,
    }
  }
}
