import { TableNames } from '@gym-pilot/shared/src/dataServices/tableNames'
import { createUUID } from '@gym-pilot/shared/src/utils'
import type { Assignment, Plan } from '@gym-pilot/types'

/** The database rows that make up a new assignment. */
export type AssignmentCreatePayload = {
  assignment: {
    id: string
    user_id: string
    assignment_name: string
    assigned_to_user_id: string | null
    allocated_by_user_id: string | null
    description: string | null
    goal: string | null
    notes: string | null
    source_plan_id: string
    created_at: string
    updated_at: string
  }
  sessions: Array<{
    id: string
    assignment_id: string
    name: string
    position: number
    goal: string | null
    notes: string | null
    created_at: string
    updated_at: string
  }>
  exercises: Array<{
    id: string
    assignment_id: string
    assignment_session_id: string
    exercise_id: string
    exercise_name: string | null
    position: number
    reps: string | null
    weight: string | null
    notes: string | null
    goal: string | null
    created_at: string
    updated_at: string
  }>
}

/** What the user chose when assigning a plan. */
export type AssignmentCreateInput = {
  plan: Plan
  assignmentName: string
  creatorUserId: string
  assigneeUserId?: string | null
  allocatedByUserId?: string | null
  description?: string | null
  goal?: string | null
  notes?: string | null
  additionalItemsText?: string | null
}

/** Splits the extra items text into one item per non-empty line. */
function parseAdditionalItems(input?: string | null): string[] {
  return (input ?? '')
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean)
}

/**
 * Makes an exercise id for an extra item from its text, or its position when
 * the text has no letters or digits.
 */
function slugifyAdditionalItem(item: string, index: number): string {
  const normalized = item
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replace(/^-/, '')
    .replace(/-$/, '')

  return normalized || `additional-item-${index + 1}`
}

/**
 * Copies a plan into assignment rows with new ids. Extra items go into a
 * session of their own at the end.
 */
export function buildAssignmentCreatePayload(
  input: AssignmentCreateInput,
): AssignmentCreatePayload {
  const now = new Date().toISOString()
  const assignmentId = createUUID()

  const planSessions = (input.plan.planSessions ?? []).map(
    (session, index) => ({
      id: createUUID(),
      assignment_id: assignmentId,
      name: session.name?.trim() || session.title?.trim() || `Day ${index + 1}`,
      position: session.position ?? index + 1,
      goal: input.goal ?? null,
      notes: input.notes ?? null,
      created_at: now,
      updated_at: now,
    }),
  )

  const additionalItems = parseAdditionalItems(input.additionalItemsText)
  const sessions = [...planSessions]

  if (additionalItems.length > 0) {
    sessions.push({
      id: createUUID(),
      assignment_id: assignmentId,
      name: 'Additional items',
      position: sessions.length + 1,
      goal: input.goal ?? null,
      notes: input.notes ?? null,
      created_at: now,
      updated_at: now,
    })
  }

  const exercises = planSessions.flatMap((session, sessionIndex) => {
    const sourceSession = (input.plan.planSessions ?? [])[sessionIndex]

    return (sourceSession?.planItems ?? []).map((exercise, exerciseIndex) => ({
      id: createUUID(),
      assignment_id: assignmentId,
      assignment_session_id: session.id,
      exercise_id: exercise.exercise_id || exercise.id || '',
      exercise_name: exercise.exercise_name ?? exercise.name ?? null,
      position: exercise.position ?? exerciseIndex + 1,
      reps: exercise.reps ?? null,
      weight: exercise.weight ?? null,
      notes: exercise.notes ?? null,
      goal: exercise.goal ?? input.goal ?? null,
      created_at: now,
      updated_at: now,
    }))
  })

  if (additionalItems.length > 0) {
    const additionalSession = sessions.at(-1)

    if (additionalSession) {
      exercises.push(
        ...additionalItems.map((item, index) => ({
          id: createUUID(),
          assignment_id: assignmentId,
          assignment_session_id: additionalSession.id,
          exercise_id: slugifyAdditionalItem(item, index),
          exercise_name: item,
          position: index + 1,
          reps: null,
          weight: null,
          notes: null,
          goal: input.goal ?? null,
          created_at: now,
          updated_at: now,
        })),
      )
    }
  }

  return {
    assignment: {
      id: assignmentId,
      user_id: input.creatorUserId,
      assignment_name:
        input.assignmentName.trim() ||
        input.plan.planName ||
        'Untitled assignment',
      assigned_to_user_id: input.assigneeUserId ?? null,
      allocated_by_user_id: input.allocatedByUserId ?? null,
      description: input.description ?? null,
      goal: input.goal ?? null,
      notes: input.notes ?? null,
      source_plan_id: input.plan.id,
      created_at: now,
      updated_at: now,
    },
    sessions,
    exercises,
  }
}

/** Builds an Error from a failed insert, using `fallback` when it has no message. */
function toInsertError(
  error: { message?: string } | null | undefined,
  fallback: string,
): Error {
  return new Error(error?.message || (error ? String(error) : '') || fallback)
}

/**
 * Saves an assignment, then its sessions, then its exercises. Throws at the
 * first failed insert; rows already saved are left in place.
 */
export async function createAssignmentFromPlan(
  input: AssignmentCreateInput,
  client: { from: (table: string) => any },
): Promise<Assignment> {
  const payload = buildAssignmentCreatePayload(input)

  const { data: assignmentData, error: assignmentError } = await client
    .from(TableNames.WorkoutAssignment)
    .insert(payload.assignment)
    .select('id')
    .maybeSingle()

  if (assignmentError || !assignmentData?.id) {
    throw toInsertError(assignmentError, 'Failed to create assignment')
  }

  const sessionRows = payload.sessions.map((session) => ({
    ...session,
    assignment_id: assignmentData.id,
  }))

  if (sessionRows.length > 0) {
    const { error: sessionError } = await client
      .from(TableNames.WorkoutAssignmentSession)
      .insert(sessionRows)

    if (sessionError) {
      throw toInsertError(sessionError, 'Failed to create assignment sessions')
    }
  }

  const exerciseRows = payload.exercises.map((exercise) => ({
    ...exercise,
    assignment_id: assignmentData.id,
  }))

  if (exerciseRows.length > 0) {
    const { error: exerciseError } = await client
      .from(TableNames.WorkoutAssignmentExercise)
      .insert(exerciseRows)

    if (exerciseError) {
      throw toInsertError(
        exerciseError,
        'Failed to create assignment exercises',
      )
    }
  }

  return {
    id: assignmentData.id,
    assignmentName: payload.assignment.assignment_name,
    planId: payload.assignment.source_plan_id,
    planName: input.plan.planName,
    planSessions: input.plan.planSessions?.map((session) => ({
      ...session,
      title: session.title ?? session.name ?? 'Day 1',
      planItems: (session.planItems ?? []).map((item) => ({
        ...item,
        exercise_id: item.exercise_id || item.id || '',
        exercise_name: item.exercise_name ?? item.name ?? 'Untitled exercise',
      })),
    })),
    assignedUserId: input.assigneeUserId ?? undefined,
    allocatedByUserId: input.allocatedByUserId ?? undefined,
    description: input.description ?? undefined,
    goal: input.goal ?? undefined,
    notes: input.notes ?? undefined,
  }
}
