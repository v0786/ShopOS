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

type RouteModule = Record<string, unknown>
type RouteComponent = ComponentType<Record<string, unknown>>
type RouteLoader = () => Promise<RouteModule>

interface LazyRouteProps {
  loader: RouteLoader
  /** Named export to render. Defaults to "default" for backward compatibility. */
  exportName?: string
  locale?: Locale
  fallbackElement?: React.ReactNode
}

const lazyCache = new WeakMap<RouteLoader, Map<string, React.LazyExoticComponent<RouteComponent>>>()

/** Resolve a specific route component export from a dynamic-import module. */
function resolveComponent(mod: RouteModule, exportName = 'default'): RouteComponent {
  const resolved = (mod as Record<string, unknown>)[exportName]
  if (typeof resolved === 'function') {
    return resolved as RouteComponent
  }

  const available = Object.keys(mod).filter((key) => typeof mod[key] === 'function')
  const availableMessage = available.length > 0 ? ` Available function exports: ${available.join(', ')}` : ' No function exports were found.'
  throw new Error(`LazyRoute: export "${exportName}" is missing or not a component.${availableMessage}`)
}

function getLazyComponent(loader: RouteLoader, exportName: string): React.LazyExoticComponent<RouteComponent> {
  let byName = lazyCache.get(loader)
  if (!byName) {
    byName = new Map<string, React.LazyExoticComponent<RouteComponent>>()
    lazyCache.set(loader, byName)
  }

  const cached = byName.get(exportName)
  if (cached) return cached

  const component = lazy(async () => {
    const mod = await loader()
    return { default: resolveComponent(mod, exportName) }
  })
  byName.set(exportName, component)
  return component
}

/** Render a lazily-loaded route with a loading fallback. */
export function LazyRoute({
  loader,
  exportName = 'default',
  locale,
  fallbackElement,
}: LazyRouteProps) {
  const LazyComponent = React.useMemo(() => getLazyComponent(loader, exportName), [loader, exportName])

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
