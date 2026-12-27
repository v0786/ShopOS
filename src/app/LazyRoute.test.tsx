// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup, waitFor } from '@testing-library/react'
import React from 'react'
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
    const never = new Promise<Record<string, unknown>>(() => {})
    render(
      <LazyRoute
        loader={() => never}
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

  it('selects an explicit named export when module has multiple function exports', async () => {
    const First = () => <div data-testid="first">first</div>
    const Second = () => <div data-testid="second">second</div>
    render(
      <LazyRoute
        loader={() => Promise.resolve({ First, Second })}
        exportName="Second"
      />,
    )
    await screen.findByTestId('second')
    expect(screen.queryByTestId('first')).not.toBeInTheDocument()
  })

  it('throws a clear error when exportName is missing or invalid', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    class Boundary extends React.Component<{ children: React.ReactNode }, { message: string | null }> {
      state = { message: null as string | null }
      static getDerivedStateFromError(error: unknown) {
        return { message: error instanceof Error ? error.message : String(error) }
      }
      render() {
        if (this.state.message) return <div data-testid="error">{this.state.message}</div>
        return this.props.children
      }
    }

    const Only = () => null
    render(
      <Boundary>
        <LazyRoute loader={() => Promise.resolve({ Only })} exportName="Missing" />
      </Boundary>,
    )
    await waitFor(() => expect(screen.getByTestId('error')).toHaveTextContent(/export "Missing" is missing or not a component/))
    errorSpy.mockRestore()
  })

  it('keeps lazy component identity stable across re-renders for same loader+exportName', async () => {
    const Target = () => <div data-testid="stable">stable</div>
    const loader = () => Promise.resolve({ default: Target })
    const seen: unknown[] = []

    function Probe() {
      const element = LazyRoute({ loader, exportName: 'default' })
      seen.push((element as React.ReactElement).type)
      return element
    }

    const { rerender } = render(<Probe />)
    await screen.findByTestId('stable')
    rerender(<Probe />)
    await screen.findByTestId('stable')
    expect(seen).toHaveLength(2)
    expect(seen[0]).toBe(seen[1])
  })

  it('surfaces load rejection through error boundary (no silent bad render)', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    class Boundary extends React.Component<{ children: React.ReactNode }, { message: string | null }> {
      state = { message: null as string | null }
      static getDerivedStateFromError(error: unknown) {
        return { message: error instanceof Error ? error.message : String(error) }
      }
      render() {
        if (this.state.message) return <div data-testid="error">{this.state.message}</div>
        return this.props.children
      }
    }

    render(
      <Boundary>
        <LazyRoute loader={() => Promise.reject(new Error('chunk failed'))} />
      </Boundary>,
    )

    await waitFor(() => expect(screen.getByTestId('error')).toHaveTextContent('chunk failed'))
    errorSpy.mockRestore()
  })
})
