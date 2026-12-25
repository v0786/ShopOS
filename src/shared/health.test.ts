/**
 * REL-08 — Health check unit tests.
 */
// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { healthCheck, readinessCheck } from './health'

vi.mock('../lib/supabase', () => {
  const mockGetSession = vi.fn(() => Promise.resolve({ data: { session: null }, error: null }))
  const mockSelect = vi.fn(() => Promise.resolve({ error: null }))
  return {
    supabase: {
      from: vi.fn(() => ({ select: mockSelect })),
      auth: { getSession: mockGetSession },
    },
  }
})

describe('health check (REL-08)', () => {
  it('returns healthy when all checks pass', async () => {
    const result = await healthCheck()
    expect(result.status).toBe('healthy')
    expect(result.checks.supabase.ok).toBe(true)
    expect(result.checks.auth.ok).toBe(true)
    expect(result.timestamp).toBeDefined()
  })

  it('readinessCheck returns true when healthy', async () => {
    const ready = await readinessCheck()
    expect(ready).toBe(true)
  })
})
