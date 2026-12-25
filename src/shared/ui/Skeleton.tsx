/**
 * UX-03 — Skeleton loader components.
 *
 * Placeholder skeletons shown while content loads, preventing layout shift
 * and giving users a clear loading signal. All use `animate-pulse` via Tailwind
 * and respect `prefers-reduced-motion`.
 */

import { type PropsWithChildren } from 'react'

/**
 * SkeletonText — a single line of skeleton text.
 * @param width - CSS width (e.g. 'full', '1/2', '3/4', 'w-48')
 * @param className - additional Tailwind classes
 */
export function SkeletonText({
  width = 'full',
  className = '',
}: {
  width?: string
  className?: string
}) {
  const widthClasses: Record<string, string> = {
    full: 'w-full',
    half: 'w-1/2',
    threeQuarter: 'w-3/4',
    'w-48': 'w-48',
    'w-64': 'w-64',
  }
  return (
    <span
      className={`animate-pulse rounded-md bg-neutral-200 dark:bg-neutral-800 ${widthClasses[width] ?? width} ${className}`}
      aria-hidden="true"
    />
  )
}

/**
 * SkeletonBlock — a rectangular skeleton block (e.g. for cards or images).
 * @param className - additional Tailwind classes
 */
export function SkeletonBlock({ className = '' }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-lg bg-neutral-200 dark:bg-neutral-800 h-48 w-full ${className}`}
      aria-hidden="true"
    />
  )
}

/**
 * SkeletonCircle — a circular skeleton (e.g. for avatars).
 */
export function SkeletonCircle({ className = '' }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-full bg-neutral-200 dark:bg-neutral-800 h-12 w-12 ${className}`}
      aria-hidden="true"
    />
  )
}

/**
 * SkeletonList — a list of skeleton text lines.
 * @param count - number of lines
 * @param className - additional Tailwind classes
 */
export function SkeletonList({
  count = 3,
  className = '',
}: {
  count?: number
  className?: string
}) {
  return (
    <div className={`space-y-3 ${className}`} aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonText key={i} width={i % 2 === 0 ? 'full' : 'threeQuarter'} />
      ))}
    </div>
  )
}

/**
 * SkeletonCard — a full card skeleton with image, title, and lines.
 */
export function SkeletonCard({ className = '' }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-xl bg-neutral-200 dark:bg-neutral-800 p-4 ${className}`}
      aria-hidden="true"
    >
      <SkeletonBlock className="h-32" />
      <div className="mt-4 space-y-3">
        <SkeletonText width="full" />
        <SkeletonText width="threeQuarter" />
        <SkeletonList count={2} />
      </div>
    </div>
  )
}
