/**
 * SEC-11 — Security audit event taxonomy.
 *
 * Defines a structured taxonomy of security-relevant events that the app can
 * record via the existing append-only `audit_events` table (E16) through the
 * trusted `record_audit_event` RPC. Security events are a subset of audit
 * events with a `security_event` context flag and a categorized `action`, so
 * they can be queried and alerted on separately from business audit records.
 *
 * No secrets are ever logged (MASTER-PLAN safeguard). All fields are
 * non-sensitive identifiers/metadata only.
 */

export type SecurityEventCategory =
  | 'auth'
  | 'access'
  | 'permission'
  | 'tenant'
  | 'payment'
  | 'data'
  | 'system'

export interface SecurityEvent {
  /** Category for filtering and alerting. */
  category: SecurityEventCategory
  /** Stable action name (e.g. 'login_failed', 'tenant_read_denied'). */
  action: string
  /** Actor (user/member) who triggered the event, if any. */
  actorId?: string | null
  /** Organization the event relates to (tenant scoping). */
  organizationId?: string | null
  /** Store/branch the event relates to. */
  storeId?: string | null
  /** Target entity type (e.g. 'sale', 'customer', 'file_object'). */
  entityType?: string | null
  /** Target entity id. */
  entityId?: string | null
  /** Outcome: 'allowed' | 'denied' | 'error'. */
  outcome: 'allowed' | 'denied' | 'error'
  /** Non-sensitive detail (never passwords, tokens, or card numbers). */
  detail?: Record<string, unknown> | null
}

/** Well-known security event actions. */
export const SECURITY_ACTIONS = {
  // Auth
  LOGIN_FAILED: 'login_failed',
  LOGIN_SUCCESS: 'login_success',
  LOGOUT: 'logout',
  SESSION_EXPIRED: 'session_expired',
  // Access / authorization
  ACCESS_DENIED: 'access_denied',
  TENANT_READ_DENIED: 'tenant_read_denied',
  TENANT_WRITE_DENIED: 'tenant_write_denied',
  PRIVILEGE_ESCALATION_ATTEMPT: 'privilege_escalation_attempt',
  // Payment / financial integrity
  PAYMENT_DUPLICATE_BLOCKED: 'payment_duplicate_blocked',
  PAYMENT_VERIFICATION_FAILED: 'payment_verification_failed',
  // Data
  SENSITIVE_EXPORT: 'sensitive_export',
  DATA_READ_DENIED: 'data_read_denied',
  // System
  CSRF_TOKEN_MISMATCH: 'csrf_token_mismatch',
  RATE_LIMIT_TRIGGERED: 'rate_limit_triggered',
} as const

/** Keys that must never be written to an audit/security log. */
const SECRET_KEYS = [
  'password',
  'passwd',
  'secret',
  'token',
  'access_token',
  'refresh_token',
  'api_key',
  'apikey',
  'key',
  'cvv',
  'card_number',
  'cardnumber',
  'pan',
  'pin',
]

function sanitizeDetail(detail: Record<string, unknown> | null | undefined) {
  if (!detail || typeof detail !== 'object') return {}
  const sanitized: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(detail)) {
    const kl = k.toLowerCase()
    if (SECRET_KEYS.some((s) => kl === s || kl.includes(s + '_') || kl.endsWith('_'+s))) continue
    sanitized[k] = v
  }
  return sanitized
}

/**
 * Build a security audit event payload suitable for `record_audit_event`.
 * `action` is namespaced with `security.` so security events are queryable
 * separately from business audit records. Secret keys are stripped from
 * `detail` so no credentials are ever logged.
 */
export function buildSecurityEvent(event: SecurityEvent) {
  return {
    actor_id: event.actorId ?? null,
    organization_id: event.organizationId ?? null,
    entity_type: event.entityType ?? 'security_event',
    entity_id: event.entityId ?? null,
    action: `security.${event.action}`,
    reason: JSON.stringify({
      category: event.category,
      outcome: event.outcome,
      store_id: event.storeId ?? null,
      detail: sanitizeDetail(event.detail),
    }),
  }
}

/** Return true if an audit event action is a security event. */
export function isSecurityEvent(action: string): boolean {
  return typeof action === 'string' && action.startsWith('security.')
}
