// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { LazyRoute } from './LazyRoute'

afterEach(() => cleanup())

describe('PERF-10 — Route-level code splitting (LazyRoute)', () => {
  it('renders the lazily-loaded component once the chunk resolves', async () => {
    const Loading = () => <div data-testid="loading">Loading industry…</div>
    render(
      <LazyRoute loader={() => Promise.resolve({ default: Loading })} />,
    )
    await screen.findByTestId('loading')
  })

  it('renders fallback element when provided', () => {
    const fallback = <div data-testid="custom-fallback">Custom</div>
    render(
      <LazyRoute
        loader={() => Promise.resolve({ default: () => null })}
        fallbackElement={fallback}
      />,
    )
    expect(screen.getByTestId('custom-fallback')).toBeInTheDocument()
  })

  it('passes locale prop to the loaded route component', async () => {
    const Received = ({ locale }: { locale?: string }) => (
      <div data-testid="locale">{locale ?? 'none'}</div>
    )
    render(
      <LazyRoute
        loader={() => Promise.resolve({ default: Received })}
        locale="en"
      />,
    )
    await screen.findByTestId('locale')
    expect(screen.getByTestId('locale')).toHaveTextContent('en')
  })
})
