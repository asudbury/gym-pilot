import { useCallback, useState } from 'react'

/**
 * Tracks whether a form differs from its last loaded or saved values. Call
 * `markClean(values)` with the values as loaded; until then nothing is dirty.
 */
export function useChangeTracker<T>(current: T) {
  const [baseline, setBaseline] = useState<string | null>(null)

  const markClean = useCallback((values: T) => {
    setBaseline(JSON.stringify(values))
  }, [])

  const isDirty = baseline !== null && JSON.stringify(current) !== baseline

  return { isDirty, markClean }
}
