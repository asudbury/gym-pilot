import { getSupabaseClient, logger } from '@gym-pilot/shared'
import type { TablesInsert } from '@gym-pilot/shared/src/dataServices/databaseTypes'
import { TableNames } from '@gym-pilot/shared/src/dataServices/tableNames'
import {
  buildPersistedPlanRows,
  buildPlanSessionsFromRows,
} from '../domain/workoutPlanState'
import type { PlanSessionState } from '../domain/workoutPlanState'

/** Shape returned by `loadWorkoutPlan`. */
export type LoadedWorkoutPlan = {
  planName: string
  sessions: PlanSessionState[]
}

/**
 * Loads a workout plan with its sessions and exercises by plan id.
 */
export async function loadWorkoutPlan(id: string): Promise<{
  data: LoadedWorkoutPlan | null
  error: string | null
}> {
  const client = getSupabaseClient()
  if (!client) {
    return { data: null, error: 'Supabase client not available.' }
  }

  try {
    const { data: planData, error: planError } = await client
      .from(TableNames.WorkoutPlan)
      .select('id, plan_name')
      .eq('id', id)
      .maybeSingle()

    if (planError || !planData) {
      throw planError ?? new Error('Plan not found')
    }

    const { data: sessionsData, error: sessionsError } = await client
      .from(TableNames.WorkoutPlanSession)
      .select('id, plan_id, name, position, created_at, updated_at')
      .eq('plan_id', id)
      .order('position', { ascending: true })

    if (sessionsError) {
      throw sessionsError
    }

    const { data: exercisesData, error: exercisesError } = await client
      .from(TableNames.WorkoutPlanExercise)
      .select(
        'id, plan_id, session_id, exercise_id, exercise_name, position, created_at, updated_at',
      )
      .eq('plan_id', id)
      .order('position', { ascending: true })

    if (exercisesError) {
      throw exercisesError
    }

    return {
      data: {
        planName: planData.plan_name ?? '',
        sessions: buildPlanSessionsFromRows(
          sessionsData ?? [],
          exercisesData ?? [],
        ),
      },
      error: null,
    }
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : 'Failed to load plan for editing.'
    logger.error('[workoutPlansService] Error loading plan:', err)
    return { data: null, error: message }
  }
}

/** The plan to save, and whether it already exists. */
export type PersistPlanOptions = {
  planId: string | undefined
  planName: string
  isEditMode: boolean
  sessions: PlanSessionState[]
}

type SupabaseClientInstance = NonNullable<ReturnType<typeof getSupabaseClient>>

/** Creates the plan row, or renames it in edit mode, and returns its id. */
async function savePlanRow(
  client: SupabaseClientInstance,
  input: {
    planId: string | undefined
    planName: string
    isEditMode: boolean
    userId: string
  },
): Promise<{ planId: string; error: null } | { error: string }> {
  if (!input.isEditMode) {
    const { data: createdPlan, error } = await client
      .from(TableNames.WorkoutPlan)
      .insert({ user_id: input.userId, plan_name: input.planName })
      .select('id')
      .maybeSingle()

    if (error || !createdPlan?.id) {
      return { error: error?.message ?? 'Failed to create plan' }
    }
    return { planId: createdPlan.id, error: null }
  }

  if (!input.planId) {
    return { error: 'Unable to determine plan id for save.' }
  }

  const { error } = await client
    .from(TableNames.WorkoutPlan)
    .update({ plan_name: input.planName })
    .eq('id', input.planId)

  return error
    ? { error: error.message }
    : { planId: input.planId, error: null }
}

/** The ids of a plan's saved sessions. */
async function loadPlanSessionIds(
  client: SupabaseClientInstance,
  planId: string,
): Promise<{ ids: string[]; error: string | null }> {
  const { data, error } = await client
    .from(TableNames.WorkoutPlanSession)
    .select('id')
    .eq('plan_id', planId)

  return {
    ids: (data ?? []).map((session) => session.id),
    error: error?.message ?? null,
  }
}

/**
 * Deletes these sessions. The database deletes their exercises with them.
 * Returns an error message, or null.
 */
async function deletePlanSessions(
  client: SupabaseClientInstance,
  sessionIds: string[],
): Promise<string | null> {
  if (sessionIds.length === 0) {
    return null
  }

  const { error } = await client
    .from(TableNames.WorkoutPlanSession)
    .delete()
    .in('id', sessionIds)
  return error?.message ?? null
}

/**
 * Inserts a plan's sessions and exercises. If that fails, removes the sessions
 * it added. Returns an error message, or null.
 */
async function insertPlanContents(
  client: SupabaseClientInstance,
  sessions: PlanSessionState[],
  planId: string,
): Promise<string | null> {
  const { persistedSessions, persistedExercises } = buildPersistedPlanRows(
    sessions,
    planId,
  )

  if (persistedSessions.length === 0) {
    return null
  }

  const { error: sessionsError } = await client
    .from(TableNames.WorkoutPlanSession)
    .insert(persistedSessions)

  const { error } =
    sessionsError || persistedExercises.length === 0
      ? { error: sessionsError }
      : await client
          .from(TableNames.WorkoutPlanExercise)
          .insert(persistedExercises)

  if (!error) {
    return null
  }

  const cleanupError = await deletePlanSessions(
    client,
    persistedSessions.map((session) => session.id),
  )
  if (cleanupError) {
    logger.warn(
      '[workoutPlansService] Could not remove partly saved sessions',
      cleanupError,
    )
  }
  return error.message
}

/**
 * Replaces a plan's sessions and exercises. The old ones are deleted only once
 * the new ones are saved, so a failed save cannot lose them. Returns an error
 * message, or null.
 */
async function replacePlanContents(
  client: SupabaseClientInstance,
  sessions: PlanSessionState[],
  planId: string,
): Promise<string | null> {
  const saved = await loadPlanSessionIds(client, planId)
  return (
    saved.error ??
    (await insertPlanContents(client, sessions, planId)) ??
    (await deletePlanSessions(client, saved.ids))
  )
}

/**
 * Creates or updates a workout plan together with its sessions and exercises.
 * Returns the resolved plan id on success.
 */
export async function persistWorkoutPlan(
  options: PersistPlanOptions,
): Promise<{ planId: string | null; error: string | null }> {
  const { planId, planName, isEditMode, sessions } = options

  const client = getSupabaseClient()
  if (!client) {
    return { planId: null, error: 'Supabase client not available.' }
  }

  const { data: authData, error: authErr } = await client.auth.getUser()
  if (authErr || !authData?.user) {
    return {
      planId: null,
      error: 'Unable to determine current user for plan save.',
    }
  }

  const saved = await savePlanRow(client, {
    planId,
    planName: planName.trim(),
    isEditMode,
    userId: authData.user.id,
  })
  if (saved.error !== null) {
    return { planId: null, error: saved.error }
  }

  const contentError = isEditMode
    ? await replacePlanContents(client, sessions, saved.planId)
    : await insertPlanContents(client, sessions, saved.planId)
  if (contentError) {
    if (!isEditMode) {
      // Clean up the empty plan, so that trying again does not leave two.
      await client.from(TableNames.WorkoutPlan).delete().eq('id', saved.planId)
    }
    return { planId: null, error: contentError }
  }

  return { planId: saved.planId, error: null }
}

/**
 * Deletes a workout plan and all its associated sessions and exercises.
 */
export async function deleteWorkoutPlan(
  id: string,
): Promise<{ error: string | null }> {
  const client = getSupabaseClient()
  if (!client) {
    return { error: 'Supabase client not available.' }
  }

  try {
    const { error: deleteExercisesError } = await client
      .from(TableNames.WorkoutPlanExercise)
      .delete()
      .eq('plan_id', id)

    if (deleteExercisesError) {
      return { error: deleteExercisesError.message }
    }

    const { error: deleteSessionsError } = await client
      .from(TableNames.WorkoutPlanSession)
      .delete()
      .eq('plan_id', id)

    if (deleteSessionsError) {
      return { error: deleteSessionsError.message }
    }

    const { error: deletePlanError } = await client
      .from(TableNames.WorkoutPlan)
      .delete()
      .eq('id', id)

    if (deletePlanError) {
      return { error: deletePlanError.message }
    }

    return { error: null }
  } catch (err: unknown) {
    const message =
      err instanceof Error
        ? err.message
        : 'An unexpected error occurred while deleting the plan.'
    logger.error('[workoutPlansService] Error deleting plan:', err)
    return { error: message }
  }
}

/**
 * Copies an existing workout plan (name gets " Copy" appended).
 * Returns the new plan's id on success.
 */
export async function copyWorkoutPlan(
  id: string,
  currentPlanName: string,
): Promise<{ newPlanId: string | null; error: string | null }> {
  const client = getSupabaseClient()
  if (!client) {
    return { newPlanId: null, error: 'Supabase client not available.' }
  }

  try {
    const { data: planData, error: planError } = await client
      .from(TableNames.WorkoutPlan)
      .select('id, plan_name')
      .eq('id', id)
      .maybeSingle()

    if (planError || !planData) {
      return {
        newPlanId: null,
        error: planError?.message ?? 'Could not load plan to copy.',
      }
    }

    const { data: sessionsData, error: sessionsError } = await client
      .from(TableNames.WorkoutPlanSession)
      .select('id, plan_id, name, position, created_at, updated_at')
      .eq('plan_id', id)
      .order('position', { ascending: true })

    if (sessionsError) {
      return { newPlanId: null, error: sessionsError.message }
    }

    const { data: exercisesData, error: exercisesError } = await client
      .from(TableNames.WorkoutPlanExercise)
      .select(
        'id, plan_id, session_id, exercise_id, exercise_name, position, created_at, updated_at',
      )
      .eq('plan_id', id)
      .order('position', { ascending: true })

    if (exercisesError) {
      return { newPlanId: null, error: exercisesError.message }
    }

    const { data: authData, error: authErr } = await client.auth.getUser()
    if (authErr || !authData?.user) {
      return {
        newPlanId: null,
        error: 'Unable to determine current user for plan copy.',
      }
    }

    const sourceName =
      currentPlanName.trim() || planData.plan_name || 'Workout Plan'
    const { data: newPlan, error: insertPlanError } = await client
      .from(TableNames.WorkoutPlan)
      .insert({ user_id: authData.user.id, plan_name: `${sourceName} Copy` })
      .select('id')
      .maybeSingle()

    if (insertPlanError || !newPlan?.id) {
      return {
        newPlanId: null,
        error: insertPlanError?.message ?? 'Could not create copied plan.',
      }
    }

    const sessionIdMap = new Map<string, string>()
    const copiedSessions: TablesInsert<typeof TableNames.WorkoutPlanSession>[] =
      (sessionsData ?? []).map((session) => {
        const newId = crypto.randomUUID()
        sessionIdMap.set(session.id, newId)
        return {
          id: newId,
          plan_id: newPlan.id,
          name: session.name,
          position: session.position,
        }
      })

    if (copiedSessions.length > 0) {
      const { error: insertSessionsError } = await client
        .from(TableNames.WorkoutPlanSession)
        .insert(copiedSessions)

      if (insertSessionsError) {
        await client.from(TableNames.WorkoutPlan).delete().eq('id', newPlan.id)
        return { newPlanId: null, error: insertSessionsError.message }
      }
    }

    const copiedExercises: TablesInsert<
      typeof TableNames.WorkoutPlanExercise
    >[] = (exercisesData ?? []).map((exercise) => ({
      id: crypto.randomUUID(),
      plan_id: newPlan.id,
      session_id: exercise.session_id
        ? (sessionIdMap.get(exercise.session_id) ?? null)
        : null,
      exercise_id: exercise.exercise_id,
      exercise_name: exercise.exercise_name ?? null,
      position: exercise.position,
    }))

    if (copiedExercises.length > 0) {
      const { error: insertExercisesError } = await client
        .from(TableNames.WorkoutPlanExercise)
        .insert(copiedExercises)

      if (insertExercisesError) {
        await client.from(TableNames.WorkoutPlan).delete().eq('id', newPlan.id)
        return { newPlanId: null, error: insertExercisesError.message }
      }
    }

    return { newPlanId: newPlan.id, error: null }
  } catch (err: unknown) {
    const message =
      err instanceof Error
        ? err.message
        : 'An unexpected error occurred while copying the plan.'
    logger.error('[workoutPlansService] Error copying plan:', err)
    return { newPlanId: null, error: message }
  }
}
