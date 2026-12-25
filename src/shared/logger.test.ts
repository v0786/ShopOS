/**
 * REL-07 — Structured logger unit tests.
 */
import { describe, expect, it, vi, afterEach } from 'vitest'
import { debug, info, warn, error, setLogLevel, createLogger, type LogLevel } from './logger'

describe('structured logger (REL-07)', () => {
  const originalLog = console.log
  const originalError = console.error
  const originalWarn = console.warn

  afterEach(() => {
    console.log = originalLog
    console.error = originalError
    console.warn = originalWarn
    setLogLevel('info')
  })

  it('outputs JSON with level, message, timestamp', () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
    setLogLevel('debug')
    debug('test debug', { key: 'value' })
    expect(logSpy).toHaveBeenCalled()
    const output = logSpy.mock.calls[0][0] as string
    const parsed = JSON.parse(output)
    expect(parsed.level).toBe('debug')
    expect(parsed.message).toBe('test debug')
    expect(parsed.timestamp).toBeDefined()
    expect(parsed.context).toEqual({ key: 'value' })
  })

  it('suppresses below current level', () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    setLogLevel('error')
    debug('should not appear')
    info('should not appear')
    error('should appear')
    expect(logSpy).not.toHaveBeenCalled()
    expect(errorSpy).toHaveBeenCalled()
  })

  it('createLogger includes default context', () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
    const logger = createLogger({ service: 'pos', org: 'org-1' })
    logger.info('sale posted', { saleId: 'sale-1' })
    const output = logSpy.mock.calls[0][0] as string
    const parsed = JSON.parse(output)
    expect(parsed.context.service).toBe('pos')
    expect(parsed.context.org).toBe('org-1')
    expect(parsed.context.saleId).toBe('sale-1')
  })

  it('error outputs to console.error', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    setLogLevel('error')
    error('something failed', { code: 500 })
    expect(errorSpy).toHaveBeenCalled()
    const output = errorSpy.mock.calls[0][0] as string
    const parsed = JSON.parse(output)
    expect(parsed.level).toBe('error')
    expect(parsed.context.code).toBe(500)
  })
})
