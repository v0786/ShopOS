/**
 * UX-02 — Smooth transitions utility.
 *
 * Provides consistent transition classes for enter/exit animations.
 * All transitions respect `prefers-reduced-motion`.
 */

import { useEffect, useState } from 'react'

/**
 * Standard transition durations.
 */
export const transitionDuration = {
  fast: 'duration-150',
  normal: 'duration-300',
  slow: 'duration-500',
} as const

/**
 * Standard easing curves.
 */
export const transitionEase = {
  easeOut: 'ease-out',
  easeIn: 'ease-in',
  easeInOut: 'ease-in-out',
} as const

/**
 * Transition classes for common enter/exit animations.
 */
export const transition = {
  enter: 'transition-all duration-300 ease-out opacity-100 translate-y-0',
  enterFrom: 'opacity-0 translate-y-4',
  enterTo: 'opacity-100 translate-y-0',
  exit: 'transition-all duration-300 ease-in',
  exitFrom: 'opacity-100 translate-y-0',
  exitTo: 'opacity-0 translate-y-4',
  fadeIn: 'transition-all duration-300 ease-out opacity-100',
  fadeOut: 'transition-all duration-300 ease-in opacity-0',
} as const

/**
 * Returns true if the user prefers reduced motion.
 */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia === 'undefined') {
    return false
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * PageTransition — wraps route content with an enter opacity transition.
 * Disables animation when prefers-reduced-motion is set.
 */
export function PageTransition({
  children,
  className = '',
}: {
  children: React.ReactNode
  className?: string
}) {
  const [mounted, setMounted] = useState(false)
  const reduced = prefersReducedMotion()

  useEffect(() => {
    setMounted(true)
  }, [])

  const style: React.CSSProperties = {
    opacity: reduced || mounted ? 1 : 0,
    transition: reduced ? 'none' : 'opacity 300ms ease-out',
  }

  return <div style={style} className={className}>
    {children}
  </div>
}
