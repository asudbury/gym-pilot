import type { Tables } from '@gym-pilot/shared/src/dataServices/databaseTypes'
import type { TableNames } from '@gym-pilot/shared/src/dataServices/tableNames'
import { createUUID } from '@gym-pilot/shared/src/utils'

/** A row of the plan session table. */
export type PlanSessionRow = Tables<typeof TableNames.WorkoutPlanSession>
/** A row of the plan exercise table. */
export type PlanExerciseRow = Tables<typeof TableNames.WorkoutPlanExercise> & {
  session_id?: string | null
}

/** A plan session and its exercises, as edited. */
export type PlanSessionState = PlanSessionRow & {
  planItems: PlanExerciseRow[]
}

/** A plan session as it is saved. */
export type PersistedPlanSessionRow = {
  id: string
  plan_id: string
  name: string
  position: number
}

/** A plan exercise as it is saved. */
export type PersistedPlanExerciseRow = {
  id: string
  plan_id: string
  session_id: string
  exercise_id: string
  exercise_name: string | null
  position: number
}

/**
 * Builds the rows to save for a plan. Positions follow the order on screen.
 * Sessions and exercises get new ids, so they can be saved alongside the old rows.
 */
export function buildPersistedPlanRows(
  sessions: PlanSessionState[],
  planId: string,
  createId: () => string = createUUID,
): {
  persistedSessions: PersistedPlanSessionRow[]
  persistedExercises: PersistedPlanExerciseRow[]
} {
  const persistedSessions = sessions.map((session, index) => ({
    id: createId(),
    plan_id: planId,
    name: session.name.trim(),
    position: index,
  }))

  const persistedExercises = sessions.flatMap((session, sessionIndex) =>
    session.planItems.map((item, itemIndex) => ({
      id: createId(),
      plan_id: planId,
      session_id: persistedSessions[sessionIndex].id,
      exercise_id: item.exercise_id,
      exercise_name: item.exercise_name ?? null,
      position: itemIndex,
    })),
  )

  return {
    persistedSessions,
    persistedExercises,
  }
}

/** Puts saved exercises back into their sessions, all in order. */
export function buildPlanSessionsFromRows(
  sessions: PlanSessionRow[],
  exercises: PlanExerciseRow[],
): PlanSessionState[] {
  if (sessions.length === 0) {
    return []
  }

  const sortedSessions = [...sessions].sort(
    (left, right) => left.position - right.position,
  )
  const exercisesBySessionId = new Map<string, PlanExerciseRow[]>()

  sortedSessions.forEach((session) => {
    exercisesBySessionId.set(session.id, [])
  })

  const orderedExercises = [...exercises].sort(
    (left, right) => left.position - right.position,
  )

  orderedExercises.forEach((exercise) => {
    const targetSession = sortedSessions.find(
      (session) => session.id === exercise.session_id,
    )

    if (targetSession) {
      const sessionExercises = exercisesBySessionId.get(targetSession.id) ?? []
      sessionExercises.push(exercise)
      exercisesBySessionId.set(targetSession.id, sessionExercises)
    }
  })

  return sortedSessions.map((session) => ({
    ...session,
    planItems: exercisesBySessionId.get(session.id) ?? [],
  }))
}
