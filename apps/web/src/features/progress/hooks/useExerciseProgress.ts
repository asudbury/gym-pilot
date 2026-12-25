import {
  loadWorkoutHistoryItems,
  loadWorkoutHistorySessions,
  logger,
} from '@gym-pilot/shared'
import { useEffect, useState } from 'react'
import {
  buildExerciseProgress,
  type ExerciseProgress,
} from '../domain/personalBests'

type ExerciseProgressState = {
  status: 'loading' | 'ready' | 'error'
  progress: ExerciseProgress[]
}

/** Loads a user's bests and progress, for one exercise or for all of them. */
export function useExerciseProgress(
  userId: string | undefined,
  exerciseId?: string,
): ExerciseProgressState {
  const [state, setState] = useState<ExerciseProgressState>({
    status: 'loading',
    progress: [],
  })

  useEffect(() => {
    if (!userId) {
      return
    }

    let isActive = true
    setState({ status: 'loading', progress: [] })

    void (async () => {
      try {
        const [items, sessions] = await Promise.all([
          loadWorkoutHistoryItems(userId, exerciseId),
          loadWorkoutHistorySessions(userId),
        ])
        if (isActive) {
          setState({
            status: 'ready',
            progress: buildExerciseProgress(items, sessions),
          })
        }
      } catch (error) {
        logger.warn('[useExerciseProgress] Could not load progress', error)
        if (isActive) {
          setState({ status: 'error', progress: [] })
        }
      }
    })()

    return () => {
      isActive = false
    }
  }, [userId, exerciseId])

  return state
}
