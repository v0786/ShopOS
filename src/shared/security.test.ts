/**
 * SEC-08 — CSRF and XSS protection unit tests.
 */
import { afterEach, describe, expect, it } from 'vitest'
import {
  sanitizeHtml,
  sanitizeRichText,
  generateCsrfToken,
  getCsrfTokenCookie,
  setCsrfTokenCookie,
  clearCsrfTokenCookie,
  csrfHeaders,
  validateCsrfToken,
} from './security'

describe('XSS sanitization (SEC-08)', () => {
  it('escapes plain text', () => {
    expect(sanitizeHtml('hello world')).toBe('hello world')
  })

  it('removes script blocks', () => {
    expect(sanitizeHtml('<script>alert(1)</script>')).toBe('')
  })

  it('neutralizes javascript: URLs', () => {
    expect(sanitizeHtml('<a href="javascript:alert(1)">x</a>')).toContain(
      'blocked:',
    )
    expect(sanitizeHtml('<a href="javascript:alert(1)">x</a>')).not.toContain(
      'javascript:',
    )
  })

  it('neutralizes data: and vbscript: URLs', () => {
    expect(sanitizeHtml('<a href="data:text/html,<x>">x</a>')).toContain(
      'blocked:',
    )
    expect(sanitizeHtml('<a href="vbscript:alert(1)">x</a>')).toContain(
      'blocked:',
    )
  })

  it('strips dangerous event handler attributes', () => {
    const out = sanitizeHtml('<img onerror="alert(1)" src="x.png">')
    expect(out).not.toContain('onerror=')
    expect(out).not.toContain('alert')
  })

  it('escapes angle brackets so nothing renders as markup', () => {
    expect(sanitizeHtml('<b>bold</b>')).toBe('&lt;b&gt;bold&lt;/b&gt;')
  })

  it('handles non-string input', () => {
    expect(sanitizeHtml(null)).toBe('null')
    expect(sanitizeHtml(undefined)).toBe('undefined')
  })
})

describe('Rich text sanitization (SEC-08)', () => {
  it('keeps safe formatting tags', () => {
    const out = sanitizeRichText('<b>bold</b> and <i>italic</i>')
    expect(out).toContain('bold')
    expect(out).toContain('italic')
  })

  it('removes script blocks from rich text', () => {
    expect(sanitizeRichText('<script>alert(1)</script><b>ok</b>')).toContain(
      'ok',
    )
    expect(sanitizeRichText('<script>alert(1)</script>')).not.toContain(
      'script',
    )
  })
})

describe('CSRF double-submit (SEC-08)', () => {
  const originalDocument = globalThis.document

  afterEach(() => {
    globalThis.document = originalDocument
    if (typeof document !== 'undefined' && document.cookie) {
      document.cookie.split('; ').forEach((pair) => {
        const name = pair.split('=')[0]
        document.cookie = `${name}=; path=/; Max-Age=0`
      })
    }
  })

  it('generates a non-empty token', () => {
    const t1 = generateCsrfToken()
    const t2 = generateCsrfToken()
    expect(t1.length).toBeGreaterThan(0)
    expect(t1).toMatch(/^[0-9a-f]+$/)
    expect(t1).not.toBe(t2)
  })

  it('round-trips token through cookie', () => {
    globalThis.document = {
      cookie: '',
    } as unknown as Document
    setCsrfTokenCookie('abc123')
    expect(getCsrfTokenCookie()).toBe('abc123')
  })

  it('clears the cookie', () => {
    let cookie = ''
    globalThis.document = {
      get cookie() {
        return cookie
      },
      set cookie(value: string) {
        cookie = value
      },
    } as unknown as Document
    setCsrfTokenCookie('abc123')
    clearCsrfTokenCookie()
    expect(cookie).toContain('Max-Age=0')
  })

  it('csrfHeaders includes token when cookie present', () => {
    globalThis.document = {
      cookie: 'shopos_csrf_token=mytoken; other=1',
    } as unknown as Document
    const headers = new Headers(csrfHeaders())
    expect(headers.get('X-XSRF-TOKEN')).toBe('mytoken')
  })

  it('csrfHeaders omits header when no cookie', () => {
    globalThis.document = {
      cookie: 'other=1',
    } as unknown as Document
    const headers = new Headers(csrfHeaders())
    expect(headers.get('X-XSRF-TOKEN')).toBeNull()
  })

  it('validateCsrfToken accepts matching tokens', () => {
    expect(validateCsrfToken('tok', 'tok')).toBe(true)
  })

  it('validateCsrfToken rejects missing/mismatched tokens', () => {
    expect(validateCsrfToken(null, 'tok')).toBe(false)
    expect(validateCsrfToken('tok', null)).toBe(false)
    expect(validateCsrfToken('a', 'b')).toBe(false)
    expect(validateCsrfToken('', '')).toBe(false)
  })
})
