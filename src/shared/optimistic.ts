/**
 * UX-05 — Optimistic UI with failure recovery.
 *
 * Provides a pattern for optimistic updates: apply changes immediately,
 * snapshot the previous state, run the async server round-trip, and roll back
 * on failure. If `execute` rejects, `revert` is invoked with the snapshotted
 * previous state and the error is re-thrown so callers can use `.catch()` or
 * `try/catch`.
 */

export interface OptimisticAction<T> {
  id: string
  /** Snapshot the state before applying the optimistic change. */
  snapshotPrevious: () => T
  /** Apply the optimistic change immediately and return the optimistic value. */
  apply: () => T
  /** Revert to the previous state. Called with the snapshotted previous value. */
  revert: (previous: T) => void
  onSuccess?: () => void
  onFailure?: (error: unknown) => void
}

export class OptimisticUI<T> {
  private history: Array<{ id: string; previous: T }> = []

  /**
   * Apply an optimistic action, then run the async `execute` round-trip.
   * Returns the optimistic value. If `execute` rejects, reverts and re-throws
   * so callers can `.catch()` or `try/catch`.
   */
  async run(
    action: OptimisticAction<T>,
    execute?: () => Promise<unknown>,
  ): Promise<T> {
    const previous = action.snapshotPrevious()
    const optimistic = action.apply()
    this.history.push({ id: action.id, previous })

    try {
      if (execute) {
        await execute()
      }
      action.onSuccess?.()
      this.history = this.history.filter((h) => h.id !== action.id)
      return optimistic
    } catch (error) {
      const entry = this.history.find((h) => h.id === action.id)
      if (entry) {
        action.revert(entry.previous)
        this.history = this.history.filter((h) => h.id !== action.id)
      }
      action.onFailure?.(error)
      throw error
    }
  }

  /** Roll back all pending optimistic actions. */
  rollbackAll(): void {
    this.history = []
  }

  /** Number of pending optimistic actions. */
  pendingCount(): number {
    return this.history.length
  }
}

/**
 * Create an optimistic update wrapper for a mutable value.
 * `apply` mutates and returns the new value; `revert` restores `previous`.
 */
export function optimisticUpdate<T>(
  current: T,
  updater: (draft: T) => T,
): {
  apply: () => T
  revert: (previous: T) => void
  value: () => T
} {
  let value = current
  return {
    apply: () => {
      value = updater(value)
      return value
    },
    revert: (previous: T) => {
      value = previous
    },
    value: () => value,
  }
}
