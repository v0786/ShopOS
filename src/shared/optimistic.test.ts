/**
 * UX-05 — Optimistic UI unit tests.
 */
import { describe, expect, it, afterEach } from 'vitest'
import { OptimisticUI, optimisticUpdate } from './optimistic'

describe('Optimistic UI (UX-05)', () => {
  it('applies optimistic update and calls onSuccess', async () => {
    const ui = new OptimisticUI<string>()
    let value = 'original'
    let successCalled = false

    const result = await ui.run(
      {
        id: 'a',
        snapshotPrevious: () => value,
        apply: () => {
          value = 'optimistic'
          return value
        },
        revert: () => {},
        onSuccess: () => {
          successCalled = true
        },
      },
      () => Promise.resolve(),
    )

    expect(result).toBe('optimistic')
    expect(successCalled).toBe(true)
    expect(value).toBe('optimistic')
    expect(ui.pendingCount()).toBe(0)
  })

  it('reverts on failure', async () => {
    const ui = new OptimisticUI<string>()
    let value = 'original'
    let revertCalled = false

    const result = await ui
      .run(
        {
          id: 'b',
          snapshotPrevious: () => value,
          apply: () => {
            value = 'optimistic'
            return value
          },
          revert: (previous) => {
            value = previous
            revertCalled = true
          },
          onFailure: () => {},
        },
        () => Promise.reject(new Error('server failed')),
      )
      .catch(() => 'recovered')

    expect(result).toBe('recovered')
    expect(revertCalled).toBe(true)
    expect(value).toBe('original')
    expect(ui.pendingCount()).toBe(0)
  })

  it('optimisticUpdate applies and reverts', () => {
    let state = 0
    const { apply, revert, value } = optimisticUpdate(state, (draft) => draft + 1)
    expect(apply()).toBe(1)
    expect(value()).toBe(1)
    revert(0)
    expect(value()).toBe(0)
  })

  it('pendingCount starts at 0', () => {
    const ui = new OptimisticUI<string>()
    expect(ui.pendingCount()).toBe(0)
  })
})
