import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'

type PublicSource = Record<string, string | undefined>

export function createPublicEnvDefines(source: PublicSource) {
  return {
    'import.meta.env.SHOPOS_PUBLIC_SUPABASE_URL': JSON.stringify(
      source.SHOPOS_PUBLIC_SUPABASE_URL ?? '',
    ),
    'import.meta.env.SHOPOS_PUBLIC_SUPABASE_ANON_KEY': JSON.stringify(
      source.SHOPOS_PUBLIC_SUPABASE_ANON_KEY ?? '',
    ),
  }
}

export default defineConfig(({ mode }) => {
  const environment = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [react(), tailwindcss()],
    // Disable Vite's prefix-based browser env exposure; define only exact public keys.
    envPrefix: [],
    define: createPublicEnvDefines(environment),
    test: {
      // Cap concurrent test workers. On low-resource devices (e.g. Android
      // Termux), ~20 parallel PGlite/jsdom workers starve timing-sensitive UI
      // tests (waitFor timeouts). 4 workers keeps the full suite deterministic
      // here and is well within typical CI runner capacity.
      maxWorkers: 4,
      // Heavy multi-RPC acceptance tests (e.g. mobile IMEI/serial scoping with
      // ~18 PGlite round-trips) need headroom on slow devices; assertions still
      // fail fast, so a generous ceiling only absorbs hardware variance.
      testTimeout: 20_000,
      // PGlite setup applies the full additive migration chain; on slow or
      // loaded devices this exceeds the 60s default hook budget even with
      // capped workers. Hook timeout is environment budget, not test logic.
      hookTimeout: 180_000,
    },
  }
})
