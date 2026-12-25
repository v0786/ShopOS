/**
 * PERF-10 — Route-level code splitting.
 *
 * Lazy-loads route modules so the initial bundle only contains the shell,
 * auth, and dashboard. Each industry module is fetched on first navigation to
 * that industry. Falls back to the shared StatePanel loading state while the
 * chunk loads.
 */

import React, { lazy, type ComponentType } from 'react'
import { StatePanel } from '../shared/patterns'
import { type Locale } from '../shared/tokens'
import { t } from '../shared/i18n/translations'

interface LazyRouteProps {
  loader: () => Promise<Record<string, unknown>>
  locale?: Locale
  fallbackElement?: React.ReactNode
}

/** Resolve the route component from a dynamic-import module (default or first named export). */
function resolveComponent(mod: Record<string, unknown>): ComponentType<Record<string, unknown>> {
  const defaultExport = (mod as { default?: unknown }).default
  if (defaultExport && typeof defaultExport === 'function') {
    return defaultExport as ComponentType<Record<string, unknown>>
  }
  const named = Object.values(mod).find(
    (v): v is ComponentType<Record<string, unknown>> => typeof v === 'function',
  )
  if (named) return named
  throw new Error('LazyRoute: module exports no renderable component')
}

/** Render a lazily-loaded route with a loading fallback. */
export function LazyRoute({
  loader,
  locale,
  fallbackElement,
}: LazyRouteProps) {
  const LazyComponent: React.LazyExoticComponent<
    ComponentType<Record<string, unknown>>
  > = lazy(async () => {
    const mod = await loader()
    return { default: resolveComponent(mod) }
  })

  const props: Record<string, unknown> = {}
  if (locale) props.locale = locale

  return (
    <React.Suspense
      fallback={
        fallbackElement ?? (
          <div className="flex items-center justify-center min-h-[400px]">
            <StatePanel kind="loading" title={t(locale ?? 'en', 'state.loading')} />
          </div>
        )
      }
    >
      <LazyComponent {...props} />
    </React.Suspense>
  )
}
