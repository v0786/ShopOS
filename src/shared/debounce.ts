/**
 * PERF-07 — Search debounce utility.
 *
 * Debounces a callback so it only fires after `delay` ms of inactivity.
 * Used for search inputs to avoid sending a query on every keystroke.
 * Returns a cancel function and a flush function.
 */
export function debounce<T extends (...args: unknown[]) => unknown>(
  callback: T,
  delay: number,
): {
  cancel: () => void
  flush: () => void
  pending: () => boolean
} & T {
  let timer: ReturnType<typeof setTimeout> | null = null
  let lastArgs: unknown[] | null = null
  let lastThis: unknown = null

  const invoke = () => {
    timer = null
    if (lastArgs) {
      callback.apply(lastThis, lastArgs)
      lastArgs = null
      lastThis = null
    }
  }

  const debounced = function (this: unknown, ...args: unknown[]) {
    lastThis = this
    lastArgs = args
    if (timer) {
      clearTimeout(timer)
    }
    timer = setTimeout(invoke, delay)
    return undefined as unknown as ReturnType<T>
  } as unknown as T & { cancel: () => void; flush: () => void; pending: () => boolean }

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
