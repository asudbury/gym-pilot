import type { ImportedWorkout, WorkoutHistorySession } from '@gym-pilot/shared'

const DAYS_PER_WEEK = 7
const MS_PER_DAY = 24 * 60 * 60 * 1000
const NOT_ATTENDED_STATUSES = new Set([
  'booked',
  'cancelled',
  'declined',
  'no_show',
])

/** How many weeks in a row the user has trained. */
export type WorkoutStreak = {
  currentWeeks: number
  bestWeeks: number
  sessionsThisWeek: number
}

/** Returns true for a past session the user trained in, rather than taught. */
export function isTrainingSession(
  session: Pick<
    WorkoutHistorySession,
    'start_at' | 'status' | 'attendance_type'
  >,
  now = new Date(),
): boolean {
  return (
    Date.parse(session.start_at) <= now.getTime() &&
    session.attendance_type !== 'taught' &&
    !NOT_ATTENDED_STATUSES.has(session.status ?? '')
  )
}

/** Numbers weeks that start on Monday, using the user's local date. */
function getWeekNumber(date: Date): number {
  const localDay =
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / MS_PER_DAY
  // Day 0, 1 January 1970, was a Thursday, three days after a Monday
  return Math.floor((localDay + 3) / DAYS_PER_WEEK)
}

/**
 * Collects training dates from recorded sessions and imported workouts. An
 * import that is linked to a session is skipped, so it isn't counted twice.
 */
export function collectTrainingDates(
  sessions: WorkoutHistorySession[],
  importedWorkouts: Pick<ImportedWorkout, 'session_id' | 'start_date'>[],
  now = new Date(),
): Date[] {
  return [
    ...sessions
      .filter((session) => isTrainingSession(session, now))
      .map((session) => new Date(session.start_at)),
    ...importedWorkouts
      .filter((workout) => !workout.session_id)
      .map((workout) => new Date(workout.start_date))
      .filter((date) => date.getTime() <= now.getTime()),
  ]
}

/**
 * Counts consecutive weeks with at least one workout. A week that is still in
 * progress never breaks the streak.
 */
export function calculateWorkoutStreak(
  trainingDates: Date[],
  now = new Date(),
): WorkoutStreak {
  const thisWeek = getWeekNumber(now)
  const weeks = trainingDates.map(getWeekNumber)
  const trainedWeeks = [...new Set(weeks)].sort((left, right) => left - right)

  let run = 0
  let bestWeeks = 0
  trainedWeeks.forEach((week, index) => {
    run = trainedWeeks[index - 1] === week - 1 ? run + 1 : 1
    bestWeeks = Math.max(bestWeeks, run)
  })

  const lastWeek = trainedWeeks.at(-1)

  return {
    currentWeeks: lastWeek !== undefined && lastWeek >= thisWeek - 1 ? run : 0,
    bestWeeks,
    sessionsThisWeek: weeks.filter((week) => week === thisWeek).length,
  }
}
