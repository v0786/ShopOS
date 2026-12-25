/**
 * PERF-06 — WebP/AVIF detection unit tests.
 */
// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { isWebPSupported, isAVIFSupported, bestImageFormat } from './imageFormat'

describe('image format detection (PERF-06)', () => {
  it('returns a boolean for WebP support', () => {
    expect(typeof isWebPSupported()).toBe('boolean')
  })

  it('returns a boolean for AVIF support', () => {
    expect(typeof isAVIFSupported()).toBe('boolean')
  })

  it('bestImageFormat returns jpeg when neither webp nor avif supported', () => {
    expect(bestImageFormat(['avif', 'webp', 'jpeg'])).toBe('jpeg')
    expect(bestImageFormat(['avif', 'webp'])).toBe('jpeg')
  })

  it('bestImageFormat returns the candidate itself for jpeg/png', () => {
    expect(bestImageFormat(['jpeg', 'webp'])).toBe('jpeg')
    expect(bestImageFormat(['png', 'avif'])).toBe('png')
  })
})
