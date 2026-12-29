import type {
  WorkoutHistoryItem,
  WorkoutHistorySession,
} from '@gym-pilot/shared'
import { isTrainingSession } from '../../streaks/domain/workoutStreak'

const KG_PER_LB = 0.45359237
const KM_PER_MILE = 1.609344
/** Estimated one-rep maxes get unreliable beyond this many reps. */
const MAX_REPS_FOR_ESTIMATE = 12

/** What an exercise's progress is measured by. */
export type ProgressMetric = 'weight' | 'distance' | 'reps' | 'duration'

type ProgressEntry = {
  date: string
  weightKg: number | null
  reps: number | null
  distanceKm: number | null
  durationMinutes: number | null
}

/** A best result, when it was set and the reps it was done for. */
export type PersonalBest = { value: number; date: string; reps: number | null }

/** A user's results for one exercise. */
export type ExerciseProgress = {
  key: string
  exerciseId: string | null
  name: string
  metric: ProgressMetric
  best: PersonalBest
  /** Only set for weighted exercises with a usable rep count. */
  estimatedOneRepMax: PersonalBest | null
  /** The best value of each day, oldest first. */
  points: Array<{ date: string; value: number }>
}

/** The positive numbers in a piece of text. */
function extractNumbers(value: string): number[] {
  return (
    (
      value
        // Read "62,5" as a decimal, but leave lists such as "60,70" alone
        .replaceAll(/(\d),(\d)(?!\d)/g, '$1.$2')
        .match(/\d+(?:\.\d+)?/g) ?? []
    )
      .map(Number)
      .filter((number) => number > 0)
  )
}

/** Reads the heaviest weight in a free-text field, in kg unless marked as lb. */
export function parseWeightKg(value: string | null | undefined): number | null {
  if (!value) {
    return null
  }

  const isPounds = /\d\s*(lb|lbs|pounds?)\b/i.test(value)
  // Prefer numbers with a unit, so "3x10 60kg" reads as 60
  const withUnits = value.match(
    /(?<!\d)\d+(?:[.,]\d+)?\s*(kgs?|lbs?|pounds?)\b/gi,
  )
  const numbers = extractNumbers(withUnits ? withUnits.join(' ') : value)

  if (numbers.length === 0) {
    return null
  }

  return Math.max(...numbers) * (isPounds ? KG_PER_LB : 1)
}

/** Reads the lowest rep count, so ranges like "8-12" never overstate a lift. */
export function parseReps(value: string | null | undefined): number | null {
  const numbers = extractNumbers(value ?? '')
  return numbers.length > 0 ? Math.min(...numbers) : null
}

/**
 * Reads a distance in km. Miles and metres are converted; a bare number is
 * taken as km.
 */
export function parseDistanceKm(
  value: string | null | undefined,
): number | null {
  const distance = extractNumbers(value ?? '').at(0)
  if (!value || distance === undefined) {
    return null
  }

  if (/\d\s*(mi|miles?)\b/i.test(value)) {
    return distance * KM_PER_MILE
  }

  return /\d\s*(m|metres?|meters?)\b/i.test(value) ? distance / 1000 : distance
}

/** Estimates a one-rep max with the Epley formula. */
export function estimateOneRepMax(
  weightKg: number,
  reps: number | null,
): number | null {
  if (reps === null || reps < 1 || reps > MAX_REPS_FOR_ESTIMATE) {
    return null
  }

  return reps === 1 ? weightKg : weightKg * (1 + reps / 30)
}

/** The entry's value for the metric. */
function getMetricValue(entry: ProgressEntry, metric: ProgressMetric) {
  switch (metric) {
    case 'weight':
      return entry.weightKg
    case 'distance':
      return entry.distanceKm
    case 'reps':
      return entry.reps
    case 'duration':
      return entry.durationMinutes
  }
}

/** Finds the highest value. The earliest date wins a tie, as when it was set. */
function findBest(
  entries: ProgressEntry[],
  getValue: (entry: ProgressEntry) => number | null,
): PersonalBest | null {
  let best: PersonalBest | null = null

  for (const entry of entries) {
    const value = getValue(entry)
    if (value !== null && (best === null || value > best.value)) {
      best = { value, date: entry.date, reps: entry.reps }
    }
  }

  return best
}

/** The local calendar day as YYYY-MM-DD. */
function toLocalDayKey(date: string) {
  const parsed = new Date(date)
  const month = String(parsed.getMonth() + 1).padStart(2, '0')
  const day = String(parsed.getDate()).padStart(2, '0')
  return `${parsed.getFullYear()}-${month}-${day}`
}

/** The best value on each day, for the progress chart. */
function buildDailyPoints(entries: ProgressEntry[], metric: ProgressMetric) {
  const byDay = new Map<string, number>()

  for (const entry of entries) {
    const value = getMetricValue(entry, metric)
    if (value !== null) {
      const day = toLocalDayKey(entry.date)
      byDay.set(day, Math.max(byDay.get(day) ?? 0, value))
    }
  }

  return [...byDay].map(([date, value]) => ({ date, value }))
}

/**
 * Groups workout rows by exercise and works out the bests for each one, sorted
 * by exercise name. Rows from cancelled, taught or future sessions are ignored.
 */
export function buildExerciseProgress(
  items: WorkoutHistoryItem[],
  sessions: WorkoutHistorySession[],
  now = new Date(),
): ExerciseProgress[] {
  const sessionsById = new Map<string, WorkoutHistorySession>()
  for (const session of sessions) {
    if (session.session_id) {
      sessionsById.set(session.session_id, session)
    }
  }
  for (const session of sessions) {
    sessionsById.set(session.id, session)
  }

  const groups = new Map<
    string,
    { exerciseId: string | null; name: string; entries: ProgressEntry[] }
  >()

  for (const item of items) {
    const name = item.exercise_name?.trim() ?? ''
    const key = item.exercise_id || name.toLowerCase()
    const session = sessionsById.get(item.session_id)
    const date = session?.start_at ?? item.created_at

    if (!key || !date || (session && !isTrainingSession(session, now))) {
      continue
    }

    const group = groups.get(key) ?? {
      exerciseId: item.exercise_id || null,
      name: name || 'Untitled exercise',
      entries: [],
    }
    group.entries.push({
      date,
      weightKg: parseWeightKg(item.weight),
      reps: parseReps(item.reps),
      distanceKm: parseDistanceKm(item.distance_km),
      durationMinutes: extractNumbers(item.duration_minutes ?? '')[0] ?? null,
    })
    groups.set(key, group)
  }

  const progress: ExerciseProgress[] = []

  for (const [key, { exerciseId, name, entries }] of groups) {
    entries.sort(
      (left, right) => Date.parse(left.date) - Date.parse(right.date),
    )

    const metric = (['weight', 'distance', 'reps', 'duration'] as const).find(
      (candidate) =>
        entries.some((entry) => getMetricValue(entry, candidate) !== null),
    )
    const best = metric
      ? findBest(entries, (entry) => getMetricValue(entry, metric))
      : null

    if (!metric || !best) {
      continue
    }

    progress.push({
      key,
      exerciseId,
      name,
      metric,
      best,
      estimatedOneRepMax: findBest(entries, (entry) =>
        entry.weightKg === null
          ? null
          : estimateOneRepMax(entry.weightKg, entry.reps),
      ),
      points: buildDailyPoints(entries, metric),
    })
  }

  return progress.sort((left, right) => left.name.localeCompare(right.name))
}

/** Label for the best result of each metric. */
export const metricLabels: Record<ProgressMetric, string> = {
  weight: 'Heaviest weight',
  distance: 'Longest distance',
  reps: 'Most reps',
  duration: 'Longest duration',
}

/** Formats a value with its unit, such as "62.5 kg". */
export function formatMetricValue(value: number, metric: ProgressMetric) {
  const rounded = Number(value.toFixed(metric === 'distance' ? 2 : 1))

  switch (metric) {
    case 'weight':
      return `${rounded} kg`
    case 'distance':
      return `${rounded} km`
    case 'reps':
      return `${rounded} ${rounded === 1 ? 'rep' : 'reps'}`
    case 'duration':
      return `${rounded} min`
  }
}
