/**
 * PERF-04 — LazyImage unit tests.
 */
// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { LazyImage } from './LazyImage'

describe('LazyImage (PERF-04)', () => {
  it('renders an img with loading="lazy"', () => {
    const { getByAltText } = render(<LazyImage src="/test.png" alt="Lazy test 1" />)
    const img = getByAltText('Lazy test 1')
    expect(img.getAttribute('loading')).toBe('lazy')
  })

  it('renders img with width and height attributes', () => {
    const { getByAltText } = render(<LazyImage src="/test.png" alt="Lazy test 2" width={200} height={100} />)
    const img = getByAltText('Lazy test 2')
    expect(img.getAttribute('width')).toBe('200')
    expect(img.getAttribute('height')).toBe('100')
  })

  it('passes className to the img element', () => {
    const { getByAltText } = render(<LazyImage src="/test.png" alt="Lazy test 3" className="custom-img" />)
    const img = getByAltText('Lazy test 3')
    expect(img.className).toContain('custom-img')
  })

  it('decodes asynchronously', () => {
    const { getByAltText } = render(<LazyImage src="/test.png" alt="Lazy test 4" />)
    const img = getByAltText('Lazy test 4')
    expect(img.getAttribute('decoding')).toBe('async')
  })

  it('passes extra props to the img element', () => {
    const { getByAltText } = render(<LazyImage src="/test.png" alt="Lazy test 5" id="test-img" />)
    const img = getByAltText('Lazy test 5')
    expect(img.getAttribute('id')).toBe('test-img')
  })
})
