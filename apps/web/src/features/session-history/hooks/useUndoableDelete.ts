import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'

export const UNDO_DELAY_MS = 6000

type Pending = { id: string; timer: ReturnType<typeof setTimeout> }

/**
 * Deletes after a short delay, so the user can undo. The item should be hidden
 * while `pendingId` matches it. Deleting another item, or leaving the page,
 * carries out the waiting delete straight away.
 */
export function useUndoableDelete(
  commit: (id: string) => Promise<void> | void,
  delayMs = UNDO_DELAY_MS,
) {
  const [pendingId, setPendingId] = useState<string | null>(null)
  const pendingRef = useRef<Pending | null>(null)
  const commitRef = useRef(commit)
  useLayoutEffect(() => {
    commitRef.current = commit
  })

  const flush = useCallback(() => {
    const pending = pendingRef.current
    if (!pending) {
      return
    }
    clearTimeout(pending.timer)
    pendingRef.current = null
    setPendingId(null)
    void commitRef.current(pending.id)
  }, [])

  const requestDelete = useCallback(
    (id: string) => {
      flush()
      const timer = setTimeout(flush, delayMs)
      pendingRef.current = { id, timer }
      setPendingId(id)
    },
    [delayMs, flush],
  )

  const undo = useCallback(() => {
    if (pendingRef.current) {
      clearTimeout(pendingRef.current.timer)
      pendingRef.current = null
    }
    setPendingId(null)
  }, [])

  // Leaving the page should not cancel a delete the user asked for.
  useEffect(() => flush, [flush])

  return { pendingId, requestDelete, undo }
}
