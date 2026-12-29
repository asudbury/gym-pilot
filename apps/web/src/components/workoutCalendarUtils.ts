/**
 * Whether an imported workout is linked to a session, still to be linked, or
 * marked as not needing a link.
 */
export type WorkoutLinkState = 'linked' | 'unassigned' | 'no-link'

/** Session id saved on a workout that the user marked as having no session. */
export const NO_LINK_SESSION_ID = '00000000-0000-0000-0000-000000000000'

/** Works out a workout's link state from its session id. */
export function resolveWorkoutLinkState(
  sessionId: string | null | undefined,
): WorkoutLinkState {
  if (sessionId === NO_LINK_SESSION_ID || sessionId === '0') {
    return 'no-link'
  }

  if (sessionId == null) {
    return 'unassigned'
  }

  return 'linked'
}

/** "YYYY-MM-DD" for the date in the device's time zone. */
export function toLocalDateKey(date: Date): string {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}

/** What the calendar shows for one day. */
export type DailyWorkoutSummary = {
  count: number
  /** The most attention-needing state on the day: no-link, then unassigned. */
  linkState: WorkoutLinkState
}

const LINK_STATE_PRIORITY: WorkoutLinkState[] = [
  'no-link',
  'unassigned',
  'linked',
]

/**
 * Workout counts and combined link state per local day, keyed by
 * `toLocalDateKey`. Workouts with an invalid start date are skipped.
 */
export function buildDailyWorkoutSummary(
  workouts: Array<{ start_date: string; session_id: string | null }>,
): Map<string, DailyWorkoutSummary> {
  const summary = new Map<string, DailyWorkoutSummary>()

  for (const workout of workouts) {
    const date = new Date(workout.start_date)

    if (Number.isNaN(date.getTime())) {
      continue
    }

    const key = toLocalDateKey(date)
    const current = summary.get(key)
    const linkState = resolveWorkoutLinkState(workout.session_id)

    summary.set(key, {
      count: (current?.count ?? 0) + 1,
      linkState:
        LINK_STATE_PRIORITY.find(
          (state) => state === linkState || state === current?.linkState,
        ) ?? 'linked',
    })
  }

  return summary
}

/** Workouts that start in the local calendar month containing `month`. */
export function filterWorkoutsInMonth<T extends { start_date: string }>(
  workouts: T[],
  month: Date,
): T[] {
  return workouts.filter((workout) => {
    const date = new Date(workout.start_date)

    return (
      date.getFullYear() === month.getFullYear() &&
      date.getMonth() === month.getMonth()
    )
  })
}

/** Workouts that start on the same local day as `day`. */
export function filterWorkoutsOnDay<T extends { start_date: string }>(
  workouts: T[],
  day: Date,
): T[] {
  const key = toLocalDateKey(day)

  return workouts.filter(
    (workout) => toLocalDateKey(new Date(workout.start_date)) === key,
  )
}
