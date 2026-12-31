/**
 * PERF-07 — Search debounce utility.
 *
 * Debounces a callback so it only fires after `delay` ms of inactivity.
 * Used for search inputs to avoid sending a query on every keystroke.
 * Returns a cancel function and a flush function.
 */
export interface DebouncedFunction<T extends (...args: unknown[]) => unknown> {
  (...args: Parameters<T>): void
  cancel: () => void
  flush: () => void
  pending: () => boolean
}

export function debounce<T extends (...args: unknown[]) => unknown>(
  callback: T,
  delay: number,
): DebouncedFunction<T> {
  let timer: ReturnType<typeof setTimeout> | null = null
  let lastArgs: Parameters<T> | null = null
  let lastThis: unknown = null

  const invoke = () => {
    timer = null
    if (lastArgs) {
      const args = lastArgs
      lastArgs = null
      callback.apply(lastThis, args)
      lastThis = null
    }
  }

  const debounced = function (this: unknown, ...args: Parameters<T>) {
    lastThis = this
    lastArgs = args
    if (timer) {
      clearTimeout(timer)
    }
    timer = setTimeout(invoke, delay)
  } as DebouncedFunction<T>

  debounced.cancel = () => {
    if (timer) {
      clearTimeout(timer)
      timer = null
    }
    lastArgs = null
    lastThis = null
  }

  debounced.flush = () => {
    if (timer) {
      clearTimeout(timer)
      timer = null
    }
    if (lastArgs) {
      invoke()
    }
  }

  debounced.pending = () => timer !== null

  return debounced
}
