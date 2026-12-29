import {
  loadWorkoutHistorySessions,
  logger,
  PENDING_SESSIONS_UPDATED_EVENT,
  type ImportedWorkout,
  type WorkoutHistorySession,
} from '@gym-pilot/shared'
import { useEffect, useMemo, useState } from 'react'
import {
  calculateWorkoutStreak,
  collectTrainingDates,
} from '../../features/streaks/domain/workoutStreak'

/** Formats a week count, such as "1 week" or "3 weeks". */
function formatWeeks(weeks: number) {
  return `${weeks} ${weeks === 1 ? 'week' : 'weeks'}`
}

/** Dashboard card with the user's weekly workout streak. */
export function WorkoutStreakCard({
  userId,
  importedWorkouts,
}: Readonly<{
  userId: string
  importedWorkouts: ImportedWorkout[]
}>) {
  const [sessions, setSessions] = useState<WorkoutHistorySession[] | null>(null)

  useEffect(() => {
    let isActive = true

    const loadSessions = async () => {
      try {
        const nextSessions = await loadWorkoutHistorySessions(userId)
        if (isActive) {
          setSessions(nextSessions)
        }
      } catch (error) {
        logger.warn('[WorkoutStreakCard] Could not load sessions', error)
      }
    }

    const handleSessionsUpdated = () => {
      void loadSessions()
    }

    void loadSessions()
    globalThis.addEventListener(
      PENDING_SESSIONS_UPDATED_EVENT,
      handleSessionsUpdated,
    )

    return () => {
      isActive = false
      globalThis.removeEventListener(
        PENDING_SESSIONS_UPDATED_EVENT,
        handleSessionsUpdated,
      )
    }
  }, [userId])

  const streak = useMemo(
    () =>
      sessions
        ? calculateWorkoutStreak(
            collectTrainingDates(sessions, importedWorkouts),
          )
        : null,
    [sessions, importedWorkouts],
  )

  if (!streak) {
    return null
  }

  const stats = [
    { label: 'Current streak', value: formatWeeks(streak.currentWeeks) },
    { label: 'Workouts this week', value: String(streak.sessionsThisWeek) },
    { label: 'Best streak', value: formatWeeks(streak.bestWeeks) },
  ]

  return (
    <section
      aria-label="Workout streak"
      className="mb-4 rounded-2xl sm:mx-4 border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800"
    >
      <dl className="grid grid-cols-3 gap-3">
        {stats.map(({ label, value }) => (
          <div key={label} className="flex flex-col justify-between">
            <dt className="text-sm text-slate-600 dark:text-slate-300">
              {label}
            </dt>
            <dd className="mt-1 text-lg font-semibold whitespace-nowrap text-slate-900 sm:text-xl dark:text-slate-100">
              {value}
            </dd>
          </div>
        ))}
      </dl>
      {streak.currentWeeks > 0 && streak.sessionsThisWeek === 0 ? (
        <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
          Train by Sunday to keep your streak going.
        </p>
      ) : null}
    </section>
  )
}
