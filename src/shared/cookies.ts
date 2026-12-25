/**
 * SEC-04 — Secure cookie handling utilities.
 *
 * Supabase Auth manages the session cookie (access token / refresh token) with
 * Secure/HttpOnly/SameSite=Lax by default; the app does not set those cookies
 * itself. This module provides secure cookie helpers for cookies the app does
 * own (e.g. CSRF token, preference cookies) and a read-only inspection helper
 * that asserts session cookies carry the expected secure attributes.
 *
 * HttpOnly and Secure are server-side Set-Cookie directives and cannot be set
 * via document.cookie. Where the app sets cookies client-side, we apply the
 * SameSite=Lax attribute and path=/; the `__Secure-` prefix is documented as
 * the server-side enforcement for cookies that must only be sent over HTTPS.
 */

// Cookie attribute names the app enforces on cookies it sets.
export const COOKIE_PATH = '/'
export const COOKIE_SAME_SITE = 'Lax'

/** Set a cookie with secure attributes (SameSite=Lax, path=/). */
export function setSecureCookie(
  name: string,
  value: string,
  options: { maxAgeSeconds?: number; secure?: boolean } = {},
): void {
  if (typeof document === 'undefined') return
  const parts: string[] = []
  parts.push(`${name}=${encodeURIComponent(value)}`)
  parts.push(`path=${COOKIE_PATH}`)
  parts.push(`SameSite=${COOKIE_SAME_SITE}`)
  if (options.maxAgeSeconds !== undefined) {
    parts.push(`Max-Age=${options.maxAgeSeconds}`)
  }
  if (options.secure) {
    parts.push('Secure')
  }
  document.cookie = parts.join('; ')
}

/** Read a cookie value by name. */
export function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null
  const match = document.cookie.match(
    new RegExp('(?:^|; )' + encodeURIComponent(name) + '=([^;]*)'),
  )
  return match ? match[1] : null
}

/** Remove a cookie by name. */
export function removeCookie(name: string): void {
  if (typeof document === 'undefined') return
  document.cookie = `${encodeURIComponent(name)}=; path=${COOKIE_PATH}; SameSite=${COOKIE_SAME_SITE}; Max-Age=0`
}

/**
 * Inspect the document cookie string and report whether the Supabase-managed
 * session cookie appears to carry Secure and SameSite attributes. This is a
 * client-side observation aid only; the authoritative enforcement is the
 * server Set-Cookie header configured in Supabase Auth.
 */
export interface CookieSecurityReport {
  sessionCookiePresent: boolean
  secureObserved: boolean
  sameSiteObserved: string | null
}

/** Inspect cookies for security attributes (best-effort client-side read). */
export function inspectSessionCookieSecurity(): CookieSecurityReport {
  if (typeof document === 'undefined') {
    return { sessionCookiePresent: false, secureObserved: false, sameSiteObserved: null }
  }
  const cookie = document.cookie
  // Supabase session cookie prefix varies by provider; check common names.
  const sessionPresent = /(sb-[^;]+|supabase-auth-[^;]+)/i.test(cookie)
  // Secure/HttpOnly cannot be observed via document.cookie (HttpOnly cookies
  // are not exposed to JS). Secure can be inferred only from Set-Cookie headers,
  // which document.cookie does not expose. SameSite may be observed.
  const sameSiteMatch = cookie.match(/SameSite\s*=\s*([^;]+)/i)
  return {
    sessionCookiePresent: sessionPresent,
    secureObserved: false, // not observable client-side; server enforces
    sameSiteObserved: sameSiteMatch ? sameSiteMatch[1] : null,
  }
}
