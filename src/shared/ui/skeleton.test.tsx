/**
 * UX-03 — Skeleton loader unit tests.
 */
// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { SkeletonText, SkeletonBlock, SkeletonCircle, SkeletonList, SkeletonCard } from './Skeleton'

describe('Skeleton components (UX-03)', () => {
  it('renders SkeletonText with aria-hidden and animate-pulse', () => {
    render(<SkeletonText width="half" />)
    const els = document.querySelectorAll('[aria-hidden="true"]')
    expect(els.length).toBeGreaterThanOrEqual(1)
    expect(els[0].className).toContain('animate-pulse')
  })

  it('renders SkeletonBlock', () => {
    render(<SkeletonBlock />)
    const els = document.querySelectorAll('[aria-hidden="true"]')
    expect(els.length).toBeGreaterThanOrEqual(1)
  })

  it('renders SkeletonCircle', () => {
    render(<SkeletonCircle />)
    const els = document.querySelectorAll('[aria-hidden="true"]')
    expect(els.length).toBeGreaterThanOrEqual(1)
  })

  it('renders SkeletonList with the given number of lines', () => {
    render(<SkeletonList count={4} />)
    const textEls = document.querySelectorAll('[aria-hidden="true"]')
    expect(textEls.length).toBeGreaterThanOrEqual(4)
  })

  it('renders SkeletonCard with nested skeletons', () => {
    render(<SkeletonCard />)
    const textEls = document.querySelectorAll('[aria-hidden="true"]')
    expect(textEls.length).toBeGreaterThanOrEqual(1)
  })
})
