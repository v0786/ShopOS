/**
 * UX-02 — Smooth transitions unit tests.
 */
// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import { PageTransition, transition, prefersReducedMotion } from './Transitions'

describe('Transitions (UX-02)', () => {
  it('transition exports expected classes', () => {
    expect(transition.enter).toContain('duration-300')
    expect(transition.fadeIn).toContain('opacity-100')
    expect(transition.fadeOut).toContain('opacity-0')
  })

  it('prefersReducedMotion returns a boolean', () => {
    expect(typeof prefersReducedMotion()).toBe('boolean')
  })

  it('renders PageTransition children', () => {
    const { getByText } = render(<PageTransition>Transition hello</PageTransition>)
    expect(getByText('Transition hello')).toBeDefined()
  })

  it('applies className to PageTransition root', () => {
    const { getByText, container } = render(<PageTransition className="custom-wrap">Transition wrap</PageTransition>)
    expect(getByText('Transition wrap')).toBeDefined()
    const first = container.firstElementChild
    expect(first).not.toBeNull()
    expect(first?.className).toContain('custom-wrap')
  })
})
