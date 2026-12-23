/**
 * Supabase DbClient adapter for frontend services.
 *
 * Implements the DbClient interface using Supabase RPC calls.
 * This allows industry modules to use the same service layer in production
 * as they do in tests (which use PGlite).
 */
import { supabase } from './supabase'
import type { DbClient } from '../modules/catalogue/types'

export function createSupabaseDbClient(): DbClient {
  return {
    async query<T = any>(sql: string, params?: any[]): Promise<{ rows: T[] }> {
      // Extract RPC name from SQL if it's a SELECT ... RPC() call
      const rpcMatch = sql.match(/SELECT\s+public\.(\w+)\s*\(/)
      if (rpcMatch) {
        const rpcName = rpcMatch[1]
        // Convert positional params to named params for Supabase RPC
        // This is a simplified approach - in reality we'd need to parse the SQL
        // For now, we'll use a more direct approach by calling the RPC with params
        const { data, error } = await supabase.rpc(rpcName, params ? { params } : {})
        if (error) {
          throw new Error(`RPC ${rpcName} failed: ${error.message}`)
        }
        // The RPC result is returned wrapped as { result: <data> }; services
        // read rows[0].result. Cast to the generic rows type.
        return { rows: (data ? [{ result: data }] : []) as T[] }
      }

      // For direct table queries, use Supabase query builder
      // This is a fallback - most services should use RPCs
      const { data, error } = await supabase.rpc('execute_sql', { sql, params })
      if (error) {
        throw new Error(`Query failed: ${error.message}`)
      }
      return { rows: (data as T[]) || [] }
    },

    async exec(sql: string, params?: any[]): Promise<void> {
      const { error } = await supabase.rpc('execute_sql', { sql, params })
      if (error) {
        throw new Error(`Exec failed: ${error.message}`)
      }
    },
  }
}

// Export a singleton instance for convenience
export const dbClient = createSupabaseDbClient()