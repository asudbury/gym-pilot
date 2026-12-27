/** @vitest-environment jsdom */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useUndoableDelete } from './useUndoableDelete'

type HookResult = ReturnType<typeof useUndoableDelete>

describe('useUndoableDelete', () => {
  let container: HTMLDivElement
  let root: Root
  let result: HookResult
  const commit = vi.fn()

  function Harness() {
    result = useUndoableDelete(commit, 1000)
    return null
  }

  beforeEach(() => {
    vi.useFakeTimers()
    commit.mockReset()
    container = document.createElement('div')
    root = createRoot(container)
    act(() => {
      root.render(<Harness />)
    })
  })

  afterEach(() => {
    act(() => {
      root.unmount()
    })
    vi.useRealTimers()
  })

  it('deletes after the delay', () => {
    act(() => {
      result.requestDelete('a')
    })
    expect(result.pendingId).toBe('a')
    expect(commit).not.toHaveBeenCalled()

    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(commit).toHaveBeenCalledWith('a')
    expect(result.pendingId).toBeNull()
  })

  it('does not delete after undo', () => {
    act(() => {
      result.requestDelete('a')
    })
    act(() => {
      result.undo()
    })
    act(() => {
      vi.advanceTimersByTime(1000)
    })

    expect(commit).not.toHaveBeenCalled()
    expect(result.pendingId).toBeNull()
  })

  it('deletes the waiting item at once when another is deleted', () => {
    act(() => {
      result.requestDelete('a')
    })
    act(() => {
      result.requestDelete('b')
    })

    expect(commit).toHaveBeenCalledWith('a')
    expect(result.pendingId).toBe('b')
  })

  it('deletes the waiting item when the page closes', () => {
    act(() => {
      result.requestDelete('a')
    })
    act(() => {
      root.unmount()
    })

    expect(commit).toHaveBeenCalledWith('a')
    root = createRoot(container)
  })
})
