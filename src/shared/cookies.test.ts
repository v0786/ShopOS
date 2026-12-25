/**
 * SEC-04 — Secure cookie handling unit tests.
 */
import { afterEach, describe, expect, it } from 'vitest'
import {
  setSecureCookie,
  getCookie,
  removeCookie,
  inspectSessionCookieSecurity,
} from './cookies'

describe('Secure cookies (SEC-04)', () => {
  const originalDocument = globalThis.document

  afterEach(() => {
    globalThis.document = originalDocument
  })

  it('setSecureCookie writes SameSite=Lax path=/', () => {
    let cookie = ''
    globalThis.document = {
      get cookie() {
        return cookie
      },
      set cookie(value: string) {
        cookie = value
      },
    } as unknown as Document
    setSecureCookie('testkey', 'testvalue', { maxAgeSeconds: 100 })
    expect(cookie).toContain('testkey=')
    expect(cookie).toContain('path=/')
    expect(cookie).toContain('SameSite=Lax')
    expect(cookie).toContain('Max-Age=100')
    expect(cookie).not.toContain('Secure') // secure not requested
  })

  it('setSecureCookie adds Secure flag when requested', () => {
    let cookie = ''
    globalThis.document = {
      get cookie() {
        return cookie
      },
      set cookie(value: string) {
        cookie = value
      },
    } as unknown as Document
    setSecureCookie('skey', 'sval', { secure: true })
    expect(cookie).toContain('Secure')
  })

  it('getCookie reads back the value', () => {
    let cookie = ''
    globalThis.document = {
      get cookie() {
        return cookie
      },
      set cookie(value: string) {
        cookie = value
      },
    } as unknown as Document
    setSecureCookie('readkey', 'readvalue')
    expect(getCookie('readkey')).toBe('readvalue')
    expect(getCookie('missing')).toBeNull()
  })

  it('removeCookie sets Max-Age=0', () => {
    let cookie = ''
    globalThis.document = {
      get cookie() {
        return cookie
      },
      set cookie(value: string) {
        cookie = value
      },
    } as unknown as Document
    setSecureCookie('delkey', 'delval')
    removeCookie('delkey')
    expect(cookie).toContain('Max-Age=0')
  })

  it('inspectSessionCookieSecurity returns a report shape', () => {
    globalThis.document = { cookie: '' } as unknown as Document
    const report = inspectSessionCookieSecurity()
    expect(report).toHaveProperty('sessionCookiePresent')
    expect(report).toHaveProperty('secureObserved')
    expect(report).toHaveProperty('sameSiteObserved')
  })
})
