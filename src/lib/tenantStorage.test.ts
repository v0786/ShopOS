// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { clearTenantStorage, readTenantJson, scopedStorageKey, writeTenantJson } from './tenantStorage'

describe('tenantStorage', () => {
  afterEach(() => {
    clearTenantStorage()
    localStorage.clear()
  })

  it('scopes keys by organization and optionally by user', () => {
    expect(scopedStorageKey('shopos-inventory-v1', 'org-a')).toBe('shopos-inventory-v1:org-a')
    expect(scopedStorageKey('shopos-staff-profile', 'org-a', 'user-1')).toBe('shopos-staff-profile:org-a:user-1')
  })

  it('rejects keys without a tenant prefix or organization', () => {
    expect(() => scopedStorageKey('inventory', 'org-a')).toThrow(/must start with/)
    expect(() => scopedStorageKey('shopos-inventory-v1', '  ')).toThrow(/organization id/)
  })

  it('keeps two organizations separate', () => {
    writeTenantJson(scopedStorageKey('shopos-sales-v1', 'org-a'), [{ id: 'a' }])
    writeTenantJson(scopedStorageKey('shopos-sales-v1', 'org-b'), [{ id: 'b' }])

    expect(readTenantJson(scopedStorageKey('shopos-sales-v1', 'org-a'), [])).toEqual([{ id: 'a' }])
    expect(readTenantJson(scopedStorageKey('shopos-sales-v1', 'org-b'), [])).toEqual([{ id: 'b' }])
  })

  it('returns the fallback for missing or corrupt values', () => {
    expect(readTenantJson('shopos-missing', ['fallback'])).toEqual(['fallback'])
    localStorage.setItem('shopos-broken', '{not json')
    expect(readTenantJson('shopos-broken', ['fallback'])).toEqual(['fallback'])
  })

  it('clears ShopOS keys on sign-out but leaves auth storage alone', () => {
    localStorage.setItem('shopos-sales-v1:org-a', '[]')
    localStorage.setItem('shopos-onboarding-complete', 'true')
    localStorage.setItem('sb-example-auth-token', 'session')

    clearTenantStorage()

    expect(localStorage.getItem('shopos-sales-v1:org-a')).toBeNull()
    expect(localStorage.getItem('shopos-onboarding-complete')).toBeNull()
    expect(localStorage.getItem('sb-example-auth-token')).toBe('session')
  })
})
