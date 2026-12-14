/**
 * Browser storage helpers for tenant-owned workspace data.
 *
 * Keys are always scoped by organization (and optionally by user) so two accounts or two
 * workspaces sharing a browser cannot read each other's drafts. These values are still
 * convenience caches, not authoritative business records.
 */

const TENANT_KEY_PREFIX = 'shopos-'

export function scopedStorageKey(baseKey: string, organizationId: string, userId?: string): string {
  if (!baseKey.startsWith(TENANT_KEY_PREFIX)) {
    throw new Error(`Tenant storage keys must start with "${TENANT_KEY_PREFIX}".`)
  }
  if (!organizationId.trim()) {
    throw new Error('A tenant storage key requires an organization id.')
  }
  return userId ? `${baseKey}:${organizationId}:${userId}` : `${baseKey}:${organizationId}`
}

function getStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null
  } catch {
    return null
  }
}

export function readTenantJson<T>(key: string, fallback: T): T {
  const storage = getStorage()
  if (!storage) return fallback
  try {
    const raw = storage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

/** Returns false when the browser refuses or is unable to persist the value. */
export function writeTenantJson(key: string, value: unknown): boolean {
  const storage = getStorage()
  if (!storage) return false
  try {
    storage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

/**
 * Remove every ShopOS browser key, including legacy unscoped keys and scoped keys for
 * every organization. Supabase auth storage uses a different prefix and is left alone.
 */
export function clearTenantStorage(): void {
  const storage = getStorage()
  if (!storage) return
  const keys: string[] = []
  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index)
    if (key?.startsWith(TENANT_KEY_PREFIX)) keys.push(key)
  }
  for (const key of keys) {
    try {
      storage.removeItem(key)
    } catch {
      // Ignore storage failures; sign-out must still complete.
    }
  }
}
