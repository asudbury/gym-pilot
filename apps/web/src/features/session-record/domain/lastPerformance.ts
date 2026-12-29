import type {
  UserSessionWorkoutItem,
  WorkoutHistoryItem,
  WorkoutHistorySession,
} from '@gym-pilot/shared'

/** The fields a user can copy from last time into the current session. */
const PERFORMANCE_FIELDS = [
  'sets',
  'reps',
  'weight',
  'duration_minutes',
  'distance_km',
] as const

type PerformanceField = (typeof PERFORMANCE_FIELDS)[number]

/** The recorded numbers of an exercise, without the blank ones. */
export type PerformanceValues = Partial<Record<PerformanceField, string>>

/** The numbers from the last time an exercise was done. */
export type LastPerformance = {
  /** When it was done: the session's start, else when the row was saved. */
  date: string
  values: PerformanceValues
}

type ExerciseRef = Pick<
  Partial<UserSessionWorkoutItem>,
  'exercise_id' | 'exercise_name'
>

/** Matches an exercise by id, else by its name ignoring case and spacing. */
export function getExerciseKey(item: ExerciseRef): string {
  return item.exercise_id || item.exercise_name?.trim().toLowerCase() || ''
}

/** The numbers filled in on a workout item. */
function readValues(item: WorkoutHistoryItem): PerformanceValues {
  const values: PerformanceValues = {}
  for (const field of PERFORMANCE_FIELDS) {
    const value = item[field]?.trim()
    if (value) {
      values[field] = value
    }
  }
  return values
}

/**
 * Finds the most recent recorded numbers for each exercise. Rows without any
 * numbers are skipped, so an exercise that was added but not filled in does
 * not hide the time before.
 */
export function buildLastPerformanceLookup(
  items: WorkoutHistoryItem[],
  sessions: WorkoutHistorySession[],
): Map<string, LastPerformance> {
  const startBySession = new Map<string, string>()
  for (const session of sessions) {
    startBySession.set(session.id, session.start_at)
    if (session.session_id) {
      startBySession.set(session.session_id, session.start_at)
    }
  }

  const lookup = new Map<string, LastPerformance>()
  for (const item of items) {
    const key = getExerciseKey(item)
    const date = startBySession.get(item.session_id) ?? item.created_at
    const values = readValues(item)

    if (!key || !date || Object.keys(values).length === 0) {
      continue
    }

    const current = lookup.get(key)
    if (!current || Date.parse(date) > Date.parse(current.date)) {
      lookup.set(key, { date, values })
    }
  }

  return lookup
}

/** Adds "kg" to a bare number; leaves values like "20 lb" alone. */
function withUnit(value: string, unit: string): string {
  return /^\d+(?:[.,]\d+)?$/.test(value) ? `${value} ${unit}` : value
}

/** A short summary such as "3 × 10 @ 40 kg · 20 min". */
export function describePerformance(values: PerformanceValues): string {
  const parts: string[] = []
  const { sets, reps, weight, duration_minutes, distance_km } = values

  let strength = [sets, reps].filter(Boolean).join(' × ')
  if (weight) {
    const load = withUnit(weight, 'kg')
    strength = strength ? `${strength} @ ${load}` : load
  }
  if (strength) {
    parts.push(strength)
  }
  if (duration_minutes) {
    parts.push(withUnit(duration_minutes, 'min'))
  }
  if (distance_km) {
    parts.push(withUnit(distance_km, 'km'))
  }

  return parts.join(' · ')
}

/**
 * Copies last time's numbers into an item, keeping anything already typed in
 * for this session.
 */
export function applyLastPerformance(
  item: Partial<UserSessionWorkoutItem>,
  values: PerformanceValues,
): Partial<UserSessionWorkoutItem> {
  const updates: Partial<UserSessionWorkoutItem> = {}
  for (const field of PERFORMANCE_FIELDS) {
    if (!item[field]?.trim() && values[field]) {
      updates[field] = values[field]
    }
  }
  return updates
}
