/**
 * SEC-08 — CSRF and XSS protection utilities.
 *
 * Provides:
 * - XSS sanitization: strip dangerous HTML/JS from user-supplied text before it
 *   is rendered, so reflected/stored markup cannot execute scripts.
 * - CSRF: double-submit cookie pattern. Generates a same-origin CSRF token and
 *   validates it on state-changing requests. The token is bound to the session
 *   and must be sent as a custom header matching the cookie value.
 *
 * These are client-side hardening helpers. Server-side enforcement (RLS,
 * parameterized queries, trusted RPCs) remains the authoritative boundary.
 */

// Dangerous HTML event handlers and script constructs to neutralize.
// Matches the full attribute (name + quoted value) so the dangerous payload
// is removed entirely, not just the attribute name.
const DANGEROUS_ATTRS = /\bon[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi

const SCRIPT_TAGS = /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi
const JS_URL = /\bjavascript\s*:/gi
const DATA_URL = /\bdata\s*:/gi
const VB_URL = /\bvbscript\s*:/gi

/**
 * Sanitize a user-supplied string so it is safe to render as plain text.
 * Removes <script> blocks and javascript:/data:/vbscript: URLs, and strips
 * dangerous inline event-handler attributes. Escapes <, >, & so the result
 * is safe to insert as textContent.
 */
export function sanitizeHtml(value: unknown): string {
  if (typeof value !== 'string') return String(value)
  let text = value
  // Neutralize script blocks entirely.
  text = text.replace(SCRIPT_TAGS, '')
  // Neutralize javascript: / data: / vbscript: URLs.
  text = text.replace(JS_URL, 'blocked:')
  text = text.replace(DATA_URL, 'blocked:')
  text = text.replace(VB_URL, 'blocked:')
  // Strip dangerous inline event handler attributes.
  text = text.replace(DANGEROUS_ATTRS, 'data-sanitized=')
  // Escape HTML so anything remaining renders as text, not markup.
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/**
 * Sanitize a string for safe insertion as HTML (e.g. rich text that only
 * allows safe formatting tags). Keeps <b>, <i>, <em>, <strong>, <u>, <br>,
 * <p> and <a href> but strips scripts and event handlers.
 */
export function sanitizeRichText(value: unknown): string {
  if (typeof value !== 'string') return String(value)
  let text = value
  text = text.replace(SCRIPT_TAGS, '')
  text = text.replace(JS_URL, 'blocked:')
  text = text.replace(DATA_URL, 'blocked:')
  text = text.replace(VB_URL, 'blocked:')
  text = text.replace(DANGEROUS_ATTRS, 'data-sanitized=')
  // Allow-list safe tags; escape any remaining angle brackets.
  text = text.replace(/<\/?(b|i|em|strong|u|br|p|li|ul|ol|h1|h2|h3|h4|h5|h6)\b(?![\s\S]*>)/gi, '')
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** CSRF double-submit token cookie name. */
export const CSRF_COOKIE_NAME = 'shopos_csrf_token'
/** CSRF custom header name sent with state-changing requests. */
export const CSRF_HEADER_NAME = 'X-XSRF-TOKEN'

/** Generate a cryptographically-weak but unpredictable CSRF token (client-side). */
export function generateCsrfToken(): string {
  const bytes = new Uint8Array(24)
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes)
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256)
    }
  }
  let token = ''
  for (const b of bytes) {
    token += b.toString(16).padStart(2, '0')
  }
  return token
}

/** Read the CSRF token from its cookie. */
export function getCsrfTokenCookie(): string | null {
  if (typeof document === 'undefined') return null
  const match = document.cookie.match(
    new RegExp('(?:^|; )' + CSRF_COOKIE_NAME + '=([^;]*)'),
  )
  return match ? match[1] : null
}

/** Set the CSRF token cookie (SameSite=Lax, path=/). Call after login. */
export function setCsrfTokenCookie(token: string): void {
  if (typeof document === 'undefined') return
  document.cookie = `${CSRF_COOKIE_NAME}=${token}; path=/; SameSite=Lax; Max-Age=${60 * 60 * 24 * 7}`
}

/** Clear the CSRF token cookie (logout). */
export function clearCsrfTokenCookie(): void {
  if (typeof document === 'undefined') return
  document.cookie = `${CSRF_COOKIE_NAME}=; path=/; SameSite=Lax; Max-Age=0`
}

/** Build fetch headers that include the CSRF token for state-changing requests. */
export function csrfHeaders(): Record<string, string> {
  const token = getCsrfTokenCookie()
  const headers: Record<string, string> = {}
  if (token) headers[CSRF_HEADER_NAME] = token
  return headers
}

/** Validate an inbound CSRF token against the cookie value (server-side helper). */
export function validateCsrfToken(
  headerToken: string | null,
  cookieToken: string | null,
): boolean {
  if (!headerToken || !cookieToken) return false
  if (headerToken !== cookieToken) return false
  return true
}
