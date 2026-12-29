import { reorder } from '../../../utils/arrayUtils'
import type { PlanExerciseRow, PlanSessionState } from './workoutPlanState'

/** Which way to move an item. */
export type ReorderDirection = 'up' | 'down'

/** The sessions after a move, and which one is selected. */
export type SessionReorderState<TSession extends { id: string }> = {
  sessions: TSession[]
  activeSessionIndex: number
  movedSessionId: string | null
}

/** Removes a session and adjusts which one is selected. */
export function resolveRemovedSessionState<TSession>(
  sessions: TSession[],
  activeSessionIndex: number,
  indexToRemove: number,
): { sessions: TSession[]; activeSessionIndex: number } {
  const nextSessions = sessions.filter((_, idx) => idx !== indexToRemove)

  if (activeSessionIndex >= indexToRemove && activeSessionIndex > 0) {
    return {
      sessions: nextSessions,
      activeSessionIndex: activeSessionIndex - 1,
    }
  }

  return { sessions: nextSessions, activeSessionIndex }
}

/** Moves a session one place, keeping the same one selected. */
export function resolveReorderedSessionState<TSession extends { id: string }>(
  sessions: TSession[],
  activeSessionIndex: number,
  index: number,
  direction: ReorderDirection,
): SessionReorderState<TSession> {
  const reordered = reorder(sessions, index, direction)
  const moved = reordered[direction === 'up' ? index - 1 : index + 1] ?? null

  if (index === activeSessionIndex) {
    return {
      sessions: reordered,
      activeSessionIndex: direction === 'up' ? index - 1 : index + 1,
      movedSessionId: moved?.id ?? null,
    }
  }

  if (direction === 'up' && index - 1 === activeSessionIndex) {
    return {
      sessions: reordered,
      activeSessionIndex: activeSessionIndex + 1,
      movedSessionId: moved?.id ?? null,
    }
  }

  if (direction === 'down' && index + 1 === activeSessionIndex) {
    return {
      sessions: reordered,
      activeSessionIndex: activeSessionIndex - 1,
      movedSessionId: moved?.id ?? null,
    }
  }

  return {
    sessions: reordered,
    activeSessionIndex,
    movedSessionId: moved?.id ?? null,
  }
}

/** A new, empty session that is not saved yet. */
export function createPlanSession(id: string, name: string): PlanSessionState {
  const now = new Date().toISOString()

  return {
    id,
    name,
    created_at: now,
    plan_id: '',
    position: 0,
    updated_at: now,
    planItems: [],
  }
}

/** Appends a template's exercises to the end of a session. */
export function addTemplateExercises(
  session: PlanSessionState,
  exercises: Array<{ exercise_id: string; exercise_name?: string | null }>,
  createId: () => string = () => crypto.randomUUID(),
): PlanSessionState {
  const now = new Date().toISOString()
  const added: PlanExerciseRow[] = exercises.map((exercise, index) => ({
    id: createId(),
    created_at: now,
    updated_at: now,
    plan_id: '',
    exercise_id: exercise.exercise_id,
    exercise_name: exercise.exercise_name ?? '',
    position: session.planItems.length + index,
    session_id: session.id,
  }))

  return { ...session, planItems: [...session.planItems, ...added] }
}

/** Why the plan can't be saved yet, or null when it can. */
export function validatePlanForSave(
  planName: string,
  sessions: PlanSessionState[],
): string | null {
  if (!planName.trim()) {
    return 'Plan name is required.'
  }

  if (sessions.some((session) => !session.name.trim())) {
    return 'All session names must be provided.'
  }

  if (sessions.every((session) => session.planItems.length === 0)) {
    return 'Plan must contain at least one exercise across all sessions.'
  }

  return null
}
