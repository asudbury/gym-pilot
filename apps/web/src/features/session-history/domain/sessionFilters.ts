import type { UserSession, WorkoutHistoryItem } from '@gym-pilot/shared'
import { formatDateTimeLocalInputValueFromValue } from '../../../dateTimeFormatter'
import { getSessionEntryTitle } from './sessionHistoryViewModel'

/** A session type to show, or all of them. */
export type SessionTypeFilter = 'all' | 'solo' | 'personal_training' | 'class'

/** The session history's search and filter settings. */
export type SessionFilters = {
  query: string
  type: SessionTypeFilter
  /** Inclusive local dates as YYYY-MM-DD, or '' for no limit. */
  from: string
  to: string
}

/** Filters that show every session. */
export const EMPTY_SESSION_FILTERS: SessionFilters = {
  query: '',
  type: 'all',
  from: '',
  to: '',
}

/** Choices for the session type filter. */
export const SESSION_TYPE_OPTIONS: Array<{
  value: SessionTypeFilter
  label: string
}> = [
  { value: 'all', label: 'All types' },
  { value: 'solo', label: 'Solo' },
  { value: 'personal_training', label: 'PT' },
  { value: 'class', label: 'Class' },
]

/** Whether any filter is set. */
export function hasActiveFilters(filters: SessionFilters): boolean {
  return Boolean(
    filters.query.trim() ||
    filters.type !== 'all' ||
    filters.from ||
    filters.to,
  )
}

/** Exercise names in each session, keyed by the id its items point at. */
export function groupExerciseNamesBySession(
  items: Pick<WorkoutHistoryItem, 'session_id' | 'exercise_name'>[],
): Map<string, string[]> {
  const names = new Map<string, string[]>()
  for (const item of items) {
    const name = item.exercise_name?.trim()
    if (name) {
      names.set(item.session_id, [...(names.get(item.session_id) ?? []), name])
    }
  }
  return names
}

/**
 * The lower-case text of a session that a search looks in, including its
 * exercise names.
 */
function getSearchText(
  entry: UserSession,
  exerciseNames: Map<string, string[]>,
): string {
  return [
    getSessionEntryTitle(entry),
    entry.class_name,
    entry.trainer_name,
    entry.notes,
    // Items point at the session's session_id, or at its row id.
    ...(exerciseNames.get(entry.id) ?? []),
    ...(entry.session_id && entry.session_id !== entry.id
      ? (exerciseNames.get(entry.session_id) ?? [])
      : []),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
}

/**
 * Keeps the sessions that match every filter. The search looks at the title,
 * class or session name, instructor, notes and exercise names.
 */
export function filterSessionEntries(
  entries: UserSession[],
  filters: SessionFilters,
  exerciseNames: Map<string, string[]> = new Map(),
): UserSession[] {
  const words = filters.query.toLowerCase().split(/\s+/).filter(Boolean)

  return entries.filter((entry) => {
    if (filters.type !== 'all' && entry.session_type !== filters.type) {
      return false
    }

    const day = formatDateTimeLocalInputValueFromValue(entry.start_at).slice(
      0,
      10,
    )
    if (
      (filters.from && day < filters.from) ||
      (filters.to && day > filters.to)
    ) {
      return false
    }

    if (words.length === 0) {
      return true
    }
    const text = getSearchText(entry, exerciseNames)
    return words.every((word) => text.includes(word))
  })
}
