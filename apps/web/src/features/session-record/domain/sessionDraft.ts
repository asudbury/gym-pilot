import type { UserSessionWorkoutItem } from '@gym-pilot/shared'
import { RECORD_SESSION_DRAFT_KEY } from '../../../constants/storageKeys'
import type { SessionType } from './sessionConstruction'

/** A session being recorded, kept on the device until it is saved. */
export type SessionDraft = {
  /** When the draft was last written, as an ISO string. */
  savedAt: string
  name: string
  startAt: string
  duration: number | undefined
  activeKwh: string
  notes: string
  rating: number | null
  workoutItems: Partial<UserSessionWorkoutItem>[]
}

/** The form values in a draft, without when it was saved. */
export type SessionDraftFields = Omit<SessionDraft, 'savedAt'>

/** One draft per user and session type, so a PT draft never fills a solo one. */
export function getSessionDraftKey(userId: string, type: SessionType): string {
  return `${RECORD_SESSION_DRAFT_KEY}:${userId}:${type}`
}

/**
 * True when the user has entered anything worth keeping. The start time is
 * filled in automatically, so it does not count.
 */
export function hasDraftContent(fields: SessionDraftFields): boolean {
  return Boolean(
    fields.name.trim() ||
    fields.duration !== undefined ||
    fields.activeKwh.trim() ||
    fields.notes.trim() ||
    fields.rating !== null ||
    fields.workoutItems.length > 0,
  )
}

/** Whether a stored value has the shape of a draft. */
function isSessionDraft(value: unknown): value is SessionDraft {
  if (!value || typeof value !== 'object') {
    return false
  }

  const draft = value as Record<string, unknown>
  return (
    typeof draft.savedAt === 'string' &&
    typeof draft.name === 'string' &&
    typeof draft.startAt === 'string' &&
    typeof draft.activeKwh === 'string' &&
    typeof draft.notes === 'string' &&
    Array.isArray(draft.workoutItems)
  )
}

/** Reads a saved draft, or null when there is none or it is damaged. */
export function readSessionDraft(
  storage: Pick<Storage, 'getItem'>,
  key: string,
): SessionDraft | null {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(key) ?? 'null')
    if (!isSessionDraft(parsed)) {
      return null
    }
    return {
      ...parsed,
      duration:
        typeof parsed.duration === 'number' ? parsed.duration : undefined,
      rating: typeof parsed.rating === 'number' ? parsed.rating : null,
    }
  } catch {
    return null
  }
}

/** Saves the draft, or removes it once there is nothing left to keep. */
export function writeSessionDraft(
  storage: Pick<Storage, 'setItem' | 'removeItem'>,
  key: string,
  fields: SessionDraftFields,
  now = new Date(),
): void {
  try {
    if (!hasDraftContent(fields)) {
      storage.removeItem(key)
      return
    }
    const draft: SessionDraft = { ...fields, savedAt: now.toISOString() }
    storage.setItem(key, JSON.stringify(draft))
  } catch {
    // Storage can be full or blocked (private browsing); the draft is a bonus.
  }
}

/** Removes a saved draft. */
export function clearSessionDraft(
  storage: Pick<Storage, 'removeItem'>,
  key: string,
): void {
  try {
    storage.removeItem(key)
  } catch {
    // See writeSessionDraft.
  }
}
