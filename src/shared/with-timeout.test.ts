/**
 * REL-03 — API request timeout unit tests.
 */
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { fetchWithTimeout } from './with-timeout'

function mockResponse(
  ok: boolean,
  status: number,
  data: unknown,
  contentType = 'application/json',
) {
  return {
    ok,
    status,
    headers: { get: (key: string) => (key === 'content-type' ? contentType : null) },
    json: async () => data,
  } as unknown as Response
}

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn())
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('REL-03 — fetchWithTimeout', () => {
  it('returns parsed JSON on success', async () => {
    ;(fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      mockResponse(true, 200, { id: 1 }),
    )
    const result = await fetchWithTimeout<{ id: number }>('/api/x')
    expect(result.ok).toBe(true)
    expect(result.timedOut).toBe(false)
    expect(result.data).toEqual({ id: 1 })
  })

  it('returns ok:false on HTTP error', async () => {
    ;(fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      mockResponse(false, 404, null),
    )
    const result = await fetchWithTimeout('/api/x')
    expect(result.ok).toBe(false)
    expect(result.status).toBe(404)
    expect(result.error).toContain('404')
  })
})
