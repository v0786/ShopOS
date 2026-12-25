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
  loader: () => Promise<{ default: ComponentType<Record<string, unknown>> }>
  locale?: Locale
  fallbackElement?: React.ReactNode
}

/** Render a lazily-loaded route with a loading fallback. */
export function LazyRoute({
  loader,
  locale,
  fallbackElement,
}: LazyRouteProps) {
  const LazyComponent: React.LazyExoticComponent<
    ComponentType<Record<string, unknown>>
  > = lazy(loader as () => Promise<{ default: ComponentType<Record<string, unknown>> }>)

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
