import type { UserSession, UserSessionWorkoutItem } from '@gym-pilot/shared'

/** Session types that are recorded on the record page and can be repeated. */
const REPEATABLE_TYPES = new Set(['solo', 'personal_training'])

/**
 * The link that starts a new session from an earlier one, or null for
 * sessions recorded elsewhere (classes come from the timetable).
 */
export function getRepeatSessionLink(session: UserSession): string | null {
  if (!REPEATABLE_TYPES.has(session.session_type)) {
    return null
  }

  const params = new URLSearchParams({
    type: session.session_type,
    repeat: session.id,
  })
  return `/record-session?${params.toString()}`
}

/** The most recent session that can be repeated, if any. */
export function findLastRepeatableSession(
  sessions: UserSession[],
): UserSession | null {
  let latest: UserSession | null = null
  for (const session of sessions) {
    if (
      REPEATABLE_TYPES.has(session.session_type) &&
      (!latest || session.start_at > latest.start_at)
    ) {
      latest = session
    }
  }
  return latest
}

/**
 * Copies an earlier session's exercises and numbers into new items for this
 * session, in their original order and with new ids.
 */
export function buildRepeatedWorkoutItems(
  items: UserSessionWorkoutItem[],
  createId: () => string = () => crypto.randomUUID(),
): Partial<UserSessionWorkoutItem>[] {
  return [...items]
    .sort(
      (left, right) =>
        (left.sort_order ?? left.item_index) -
        (right.sort_order ?? right.item_index),
    )
    .map((item, index) => ({
      id: createId(),
      category: item.category,
      exercise_id: item.exercise_id,
      exercise_name: item.exercise_name,
      sets: item.sets,
      reps: item.reps,
      weight: item.weight,
      duration_minutes: item.duration_minutes,
      distance_km: item.distance_km,
      speed_kph: item.speed_kph,
      notes: item.notes,
      item_index: index,
      sort_order: index,
    }))
}
