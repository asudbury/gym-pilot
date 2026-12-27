import {
  loadWorkoutHistoryItems,
  loadWorkoutHistorySessions,
  logger,
} from '@gym-pilot/shared'
import { useEffect, useState } from 'react'
import {
  buildLastPerformanceLookup,
  type LastPerformance,
} from '../domain/lastPerformance'

const EMPTY_LOOKUP = new Map<string, LastPerformance>()

/**
 * Loads each exercise's most recent numbers for the signed-in user. Returns an
 * empty lookup while loading or offline, so callers can simply show nothing.
 */
export function useLastPerformance(
  userId: string | undefined,
): Map<string, LastPerformance> {
  const [lookup, setLookup] = useState(EMPTY_LOOKUP)

  useEffect(() => {
    if (!userId) {
      setLookup(EMPTY_LOOKUP)
      return
    }

    let isActive = true
    void (async () => {
      try {
        const [items, sessions] = await Promise.all([
          loadWorkoutHistoryItems(userId),
          loadWorkoutHistorySessions(userId),
        ])
        if (isActive) {
          setLookup(buildLastPerformanceLookup(items, sessions))
        }
      } catch (error) {
        logger.warn('[useLastPerformance] Could not load history', error)
      }
    })()

    return () => {
      isActive = false
    }
  }, [userId])

  return lookup
}
