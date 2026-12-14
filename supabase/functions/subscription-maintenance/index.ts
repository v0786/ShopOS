import { createClient } from 'npm:@supabase/supabase-js@2'
import { jsonResponse, requiredEnv } from '../_shared/http.ts'

Deno.serve(async request => {
  const expected = requiredEnv('SUBSCRIPTION_MAINTENANCE_SECRET')
  if (request.headers.get('Authorization') !== `Bearer ${expected}`) return jsonResponse({ error: 'Unauthorized' }, 401)
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405)
  try {
    const client = createClient(requiredEnv('SUPABASE_URL'), requiredEnv('SUPABASE_SERVICE_ROLE_KEY'))
    const { data, error } = await client.rpc('run_subscription_maintenance')
    if (error) return jsonResponse({ error: 'Subscription maintenance failed' }, 500)
    return jsonResponse({ processed: data })
  } catch {
    return jsonResponse({ error: 'Subscription maintenance failed' }, 500)
  }
})
