import { supabase } from '../../lib/supabase'

export interface PlatformWorkspace {
  id: string
  name: string
  slug: string
  disabled: boolean
  disabled_features: string[]
  status: string
  plan_id: string | null
  plan_version: number | null
  trial_ends_at: string | null
  paid_through: string | null
  features: string[]
}

export interface Overview {
  total: number
  disabled: number
  pending: number
  matched: number
  workspaces: PlatformWorkspace[]
}

export type Action =
  | { kind: 'diagnose' | 'disable' | 'enable' }
  | { kind: 'disable_feature' | 'enable_feature'; feature: string }

export interface Diagnostics {
  stores: number
  members: number
  status: string
}

export class PlatformDenied extends Error {}

async function request<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(name, args)
  if (error?.code === '42501') throw new PlatformDenied()
  if (error || data == null) throw new Error('Platform request failed')
  return data as T
}

export async function hasPlatformAccess() {
  return (await request<boolean>('is_platform_admin')) === true
}

export function getOverview(search: string, offset: number) {
  return request<Overview>('platform_overview', { p_search: search.trim(), p_offset: offset })
}

export function performAction(id: string, action: Action, reason: string) {
  return request<Diagnostics>('platform_action', {
    p_organization_id: id,
    p_action: action.kind,
    p_reason: reason.trim(),
    p_feature: 'feature' in action ? action.feature : null,
  })
}
