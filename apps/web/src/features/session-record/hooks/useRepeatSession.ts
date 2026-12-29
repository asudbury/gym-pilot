import {
  getUserSession,
  getUserSessionWorkoutItemsForSession,
  logger,
  type UserSession,
  type UserSessionWorkoutItem,
} from '@gym-pilot/shared'
import { useEffect, useState } from 'react'
import { buildRepeatedWorkoutItems } from '../domain/repeatSession'

/** A past session and its exercises, to record again. */
export type RepeatedSession = {
  session: UserSession
  workoutItems: Partial<UserSessionWorkoutItem>[]
}

/** Loads a past session and its exercises. Throws if it cannot be found. */
async function loadRepeatedSession(
  sessionRowId: string,
  userId: string,
): Promise<RepeatedSession> {
  const { data: session, error } = await getUserSession(sessionRowId, userId)
  if (error || !session) {
    throw error ?? new Error('That session could not be found.')
  }

  const { data: items, error: itemsError } =
    await getUserSessionWorkoutItemsForSession(session.session_id ?? session.id)
  if (itemsError) {
    throw itemsError
  }

  return { session, workoutItems: buildRepeatedWorkoutItems(items ?? []) }
}

/**
 * Loads an earlier session to copy into a new one. Calls `onLoaded` once with
 * its exercises; returns an error message if it could not be loaded.
 */
export function useRepeatSession(
  sessionRowId: string | null,
  userId: string | undefined,
  onLoaded: (repeated: RepeatedSession) => void,
) {
  const [isLoading, setIsLoading] = useState(Boolean(sessionRowId))
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!sessionRowId || !userId) {
      return
    }

    let isActive = true
    setIsLoading(true)
    void loadRepeatedSession(sessionRowId, userId)
      .then((repeated) => {
        if (isActive) {
          onLoaded(repeated)
          setError(null)
        }
      })
      .catch((loadError: unknown) => {
        logger.warn('[useRepeatSession] Could not load session', loadError)
        if (isActive) {
          setError(
            "Couldn't copy that session. You can still record a new one.",
          )
        }
      })
      .finally(() => {
        if (isActive) {
          setIsLoading(false)
        }
      })

    return () => {
      isActive = false
    }
  }, [sessionRowId, userId, onLoaded])

  return { isLoading, error }
}
