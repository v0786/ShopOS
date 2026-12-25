// @vitest-environment jsdom
/**
 * UX-10 — Offline indicator unit tests.
 */
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { render, cleanup, fireEvent } from '@testing-library/react'
import { OfflineIndicator } from './offline-indicator'
import '@testing-library/jest-dom/vitest'

afterEach(() => cleanup())

describe('UX-10 — OfflineIndicator', () => {
  beforeEach(() => {
    vi.stubGlobal('navigator', { onLine: true } as unknown as Navigator)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('renders nothing when online', () => {
    render(<OfflineIndicator />)
    expect(document.querySelector('[role="status"]')).toBeNull()
  })

  it('shows the offline banner when offline', () => {
    vi.stubGlobal('navigator', { onLine: false } as unknown as Navigator)
    render(<OfflineIndicator />)
    expect(
      document.querySelector('[role="status"]'),
    ).toHaveTextContent('You are offline')
  })

  it('updates when online/offline events fire', () => {
    render(<OfflineIndicator />)
    expect(document.querySelector('[role="status"]')).toBeNull()
    fireEvent.offline(window)
    expect(
      document.querySelector('[role="status"]'),
    ).toHaveTextContent('You are offline')
    fireEvent.online(window)
    expect(document.querySelector('[role="status"]')).toBeNull()
  })
})
