/**
 * REL-08 — Health and readiness checks.
 *
 * Client-side health check for the ShopOS app. Verifies Supabase connectivity
 * and auth session state. Results are structured for monitoring integration.
 */

import { supabase } from '../lib/supabase'

export interface HealthCheckResult {
  status: 'healthy' | 'degraded' | 'unhealthy'
  checks: Record<string, { ok: boolean; latencyMs?: number; error?: string }>
  timestamp: string
}

/**
 * Run a timed check and record latency/result.
 */
async function timedCheck(name: string, fn: () => Promise<unknown>) {
  const start = performance.now()
  try {
    await fn()
    return { ok: true, latencyMs: Math.round(performance.now() - start) }
  } catch (err) {
    return {
      ok: false,
      latencyMs: Math.round(performance.now() - start),
      error: err instanceof Error ? err.message : String(err),
    }
  }
}

/**
 * Run all health checks and return an aggregated result.
 */
export async function healthCheck(): Promise<HealthCheckResult> {
  const checks: Record<string, { ok: boolean; latencyMs?: number; error?: string }> = {}

  // Supabase connectivity check
  checks.supabase = await timedCheck('supabase', async () => {
    const { error } = await supabase.from('profiles').select('count', { head: true })
    if (error) throw error
  })

  // Auth session check
  checks.auth = await timedCheck('auth', async () => {
    const { data, error } = await supabase.auth.getSession()
    if (error) throw error
    // Session may be null (not logged in) — that's still healthy
    void data
  })

  const unhealthy = Object.values(checks).some((c) => !c.ok)
  const degraded = Object.values(checks).some((c) => c.ok && (c.latencyMs ?? 0) > 1000)

  return {
    status: unhealthy ? 'unhealthy' : degraded ? 'degraded' : 'healthy',
    checks,
    timestamp: new Date().toISOString(),
  }
}

/**
 * Readiness check — returns true if the app is ready to serve traffic.
 */
export async function readinessCheck(): Promise<boolean> {
  const health = await healthCheck()
  return health.status !== 'unhealthy'
}
