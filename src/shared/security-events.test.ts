/**
 * SEC-11 — Security audit event taxonomy unit tests.
 */
import { describe, expect, it } from 'vitest'
import {
  buildSecurityEvent,
  isSecurityEvent,
  SECURITY_ACTIONS,
  type SecurityEvent,
  type SecurityEventCategory,
} from './security-events'

describe('Security event taxonomy (SEC-11)', () => {
  it('exposes well-known security actions', () => {
    expect(SECURITY_ACTIONS.LOGIN_FAILED).toBe('login_failed')
    expect(SECURITY_ACTIONS.TENANT_READ_DENIED).toBe('tenant_read_denied')
    expect(SECURITY_ACTIONS.PAYMENT_DUPLICATE_BLOCKED).toBe(
      'payment_duplicate_blocked',
    )
  })

  it('builds a namespaced audit payload', () => {
    const event: SecurityEvent = {
      category: 'access',
      action: SECURITY_ACTIONS.TENANT_READ_DENIED,
      actorId: 'user-1',
      organizationId: 'org-1',
      storeId: 'store-1',
      entityType: 'sale',
      entityId: 'sale-1',
      outcome: 'denied',
      detail: { attemptedBy: 'staff' },
    }
    const payload = buildSecurityEvent(event)
    expect(payload.action).toBe('security.tenant_read_denied')
    expect(payload.actor_id).toBe('user-1')
    expect(payload.organization_id).toBe('org-1')
    expect(payload.entity_type).toBe('sale')
    expect(payload.entity_id).toBe('sale-1')
    const reason = JSON.parse(payload.reason as string)
    expect(reason.category).toBe('access')
    expect(reason.outcome).toBe('denied')
    expect(reason.store_id).toBe('store-1')
  })

  it('omits secrets from the payload', () => {
    const event: SecurityEvent = {
      category: 'auth',
      action: SECURITY_ACTIONS.LOGIN_FAILED,
      outcome: 'denied',
      detail: { password: 'must-not-appear', token: 'must-not-appear' },
    }
    const payload = buildSecurityEvent(event)
    const reason = JSON.parse(payload.reason as string)
    expect(reason.detail.password).toBeUndefined()
    expect(reason.detail.token).toBeUndefined()
  })

  it('identifies security events by action prefix', () => {
    expect(isSecurityEvent('security.login_failed')).toBe(true)
    expect(isSecurityEvent('sale.posted')).toBe(false)
    expect(isSecurityEvent('')).toBe(false)
  })

  it('validates category type', () => {
    const valid: SecurityEventCategory = 'payment'
    expect(valid).toBe('payment')
  })
})
