import type {
  Exercise,
  WorkoutTemplate,
  WorkoutTemplateExercise,
} from '@gym-pilot/shared'
import { getSupabaseClient, logger } from '@gym-pilot/shared'
import type { TablesInsert } from '@gym-pilot/shared/src/dataServices/databaseTypes'
import { TableNames } from '@gym-pilot/shared/src/dataServices/tableNames'
import { formatLabel } from '../../../utils/formatUtils'

const CHANGE_NOT_ACCEPTED = 'The database did not accept the change.'

/** A workout template and its exercises. */
export type WorkoutTemplateWithExercises = WorkoutTemplate & {
  workout_template_exercise: WorkoutTemplateExercise[]
}

/**
 * Loads all workout templates (with their exercises) for the current user,
 * ordered by most recently created.
 */
export async function loadWorkoutTemplates(): Promise<{
  data: WorkoutTemplateWithExercises[]
  error: string | null
}> {
  const client = getSupabaseClient()
  if (!client) {
    return { data: [], error: 'Supabase client not available.' }
  }

  const { data, error } = await client
    .from(TableNames.WorkoutTemplate)
    .select('*, workout_template_exercise(*)')
    .order('created_at', { ascending: false })

  if (error) {
    logger.error(
      '[workoutTemplatesService] Could not load workout templates',
      error,
    )
    return { data: [], error: error.message }
  }

  return {
    data: Array.isArray(data) ? (data as WorkoutTemplateWithExercises[]) : [],
    error: null,
  }
}

/**
 * Loads a single workout template by id, including its exercises sorted by position.
 */
export async function loadWorkoutTemplate(id: string): Promise<{
  data: WorkoutTemplateWithExercises | null
  error: string | null
}> {
  const client = getSupabaseClient()
  if (!client) {
    return { data: null, error: 'Supabase client not available.' }
  }

  const { data, error } = await client
    .from(TableNames.WorkoutTemplate)
    .select('*, workout_template_exercise(*)')
    .eq('id', id)
    .single()

  if (error) {
    logger.error('[workoutTemplatesService] Could not load template', error)
    return { data: null, error: error.message }
  }

  const sortedExercises = Array.isArray(data.workout_template_exercise)
    ? [...data.workout_template_exercise].sort(
        (a: WorkoutTemplateExercise, b: WorkoutTemplateExercise) =>
          (a.position ?? 0) - (b.position ?? 0),
      )
    : []

  return {
    data: {
      ...data,
      workout_template_exercise: sortedExercises,
    } as WorkoutTemplateWithExercises,
    error: null,
  }
}

/**
 * Deletes the removed exercises and saves the order of the rest, updating only
 * those that moved. Returns an error message, or null.
 */
async function saveTemplateExercises(
  client: NonNullable<ReturnType<typeof getSupabaseClient>>,
  templateId: string,
  exercises: WorkoutTemplateExercise[],
  removedIds: string[],
): Promise<string | null> {
  if (removedIds.length > 0) {
    const { error: deleteError } = await client
      .from(TableNames.WorkoutTemplateExercise)
      .delete()
      .eq('template_id', templateId)
      .in('id', removedIds)

    if (deleteError) {
      return deleteError.message
    }
  }

  const { data, error } = await client
    .from(TableNames.WorkoutTemplateExercise)
    .select('id, position')
    .eq('template_id', templateId)

  if (error) {
    return error.message
  }

  const savedPositions = new Map(data.map((row) => [row.id, row.position]))

  // A change that the access rules block affects no rows and gives no error.
  if (removedIds.some((id) => savedPositions.has(id))) {
    return CHANGE_NOT_ACCEPTED
  }

  const moved = exercises
    .map(({ id }, position) => ({ id, position }))
    .filter(
      ({ id, position }) =>
        savedPositions.has(id) && savedPositions.get(id) !== position,
    )

  const results = await Promise.all(
    moved.map(({ id, position }) =>
      client
        .from(TableNames.WorkoutTemplateExercise)
        .update({ position })
        .eq('id', id)
        .select('id'),
    ),
  )

  const failed = results.find((result) => result.error)
  if (failed?.error) {
    return failed.error.message
  }

  return results.some((result) => !result.data?.length)
    ? CHANGE_NOT_ACCEPTED
    : null
}

/**
 * Updates a template's name and description, deletes the exercises in
 * `removedIds` and saves the order of the rest.
 */
export async function saveWorkoutTemplate(
  id: string,
  name: string,
  description: string,
  exercises: WorkoutTemplateExercise[],
  removedIds: string[],
): Promise<{ error: string | null }> {
  const client = getSupabaseClient()
  if (!client) {
    return { error: 'Supabase client not available.' }
  }

  const { error: updateError } = await client
    .from(TableNames.WorkoutTemplate)
    .update({ name, description: description || null })
    .eq('id', id)

  if (updateError) {
    return { error: updateError.message }
  }

  const exercisesError = await saveTemplateExercises(
    client,
    id,
    exercises,
    removedIds,
  )
  if (exercisesError) {
    logger.error(
      '[workoutTemplatesService] Could not save exercises',
      exercisesError,
    )
    return {
      error: `The name and description were saved, but the changes to the exercises (order or removals) were not: ${exercisesError}`,
    }
  }

  return { error: null }
}

/**
 * Deletes a workout template by id.
 */
export async function deleteWorkoutTemplate(
  id: string,
): Promise<{ error: string | null }> {
  const client = getSupabaseClient()
  if (!client) {
    return { error: 'Supabase client not available.' }
  }

  const { error } = await client
    .from(TableNames.WorkoutTemplate)
    .delete()
    .eq('id', id)

  return { error: error?.message ?? null }
}

/**
 * Creates a copy of an existing workout template (name gets " Copy" appended).
 * Returns the new template's id on success.
 */
export async function copyWorkoutTemplate(id: string): Promise<{
  newTemplateId: string | null
  error: string | null
}> {
  const client = getSupabaseClient()
  if (!client) {
    return { newTemplateId: null, error: 'Supabase client not available.' }
  }

  const { data, error } = await client
    .from(TableNames.WorkoutTemplate)
    .select('*, workout_template_exercise(*)')
    .eq('id', id)
    .single()

  if (error || !data) {
    return {
      newTemplateId: null,
      error: error?.message ?? 'Could not copy template',
    }
  }

  const { data: authData, error: authErr } = await client.auth.getUser()
  if (authErr || !authData?.user) {
    return {
      newTemplateId: null,
      error: 'Unable to determine current user for template copy',
    }
  }

  const { data: newTemplate, error: insertError } = await client
    .from(TableNames.WorkoutTemplate)
    .insert({
      name: `${data.name} Copy`,
      description: data.description,
      user_id: authData.user.id,
    })
    .select()
    .single()

  if (insertError || !newTemplate) {
    return {
      newTemplateId: null,
      error: insertError?.message ?? 'Could not copy template',
    }
  }

  if (data.workout_template_exercise?.length) {
    const exerciseRows = (
      data.workout_template_exercise as WorkoutTemplateExercise[]
    ).map((ex, idx) => ({
      template_id: newTemplate.id,
      exercise_id: ex.exercise_id,
      exercise_name: ex.exercise_name,
      position: idx,
    }))
    const { error: exerciseError } = await client
      .from(TableNames.WorkoutTemplateExercise)
      .insert(exerciseRows)
    if (exerciseError) {
      // Clean up the orphaned template record before returning the error
      await client
        .from(TableNames.WorkoutTemplate)
        .delete()
        .eq('id', newTemplate.id)
      return { newTemplateId: null, error: exerciseError.message }
    }
  }

  return { newTemplateId: newTemplate.id, error: null }
}

/**
 * Removes a single exercise row from a template.
 */
export async function removeTemplateExercise(
  rowId: string,
): Promise<{ error: string | null }> {
  const client = getSupabaseClient()
  if (!client) {
    return { error: 'Supabase client not available.' }
  }

  const { data, error } = await client
    .from(TableNames.WorkoutTemplateExercise)
    .delete()
    .eq('id', rowId)
    .select('id')

  if (error) {
    return { error: error.message }
  }

  // A delete that the access rules block affects no rows and gives no error.
  return {
    error:
      data.length > 0 ? null : `Exercise not removed. ${CHANGE_NOT_ACCEPTED}`,
  }
}

/**
 * Appends new exercises to a template, starting positions after the current last exercise.
 */
export async function addExercisesToTemplate(
  templateId: string,
  exercises: Exercise[],
  startIndex: number,
): Promise<{ error: string | null }> {
  const client = getSupabaseClient()
  if (!client) {
    return { error: 'Supabase client not available.' }
  }

  const rows: TablesInsert<typeof TableNames.WorkoutTemplateExercise>[] =
    exercises.map((ex, idx) => ({
      template_id: templateId,
      exercise_id: ex.id,
      exercise_name: formatLabel(ex.name) || null,
      position: startIndex + idx,
    }))

  const { error } = await client
    .from(TableNames.WorkoutTemplateExercise)
    .insert(rows)

  return { error: error?.message ?? null }
}

/**
 * Creates a new workout template with the given exercises.
 * Returns the new template's id on success.
 */
export async function createWorkoutTemplate(
  name: string,
  description: string | null,
  exercises: { id: string; name: string }[],
): Promise<{ templateId: string | null; error: string | null }> {
  const client = getSupabaseClient()
  if (!client) {
    return { templateId: null, error: 'Supabase client not available.' }
  }

  const { data: authData, error: authErr } = await client.auth.getUser()
  if (authErr || !authData?.user) {
    logger.error(
      '[workoutTemplatesService] Unable to determine current user for template save',
      authErr,
    )
    return {
      templateId: null,
      error: 'Unable to determine current user for template save',
    }
  }

  const { data: insertedTemplate, error: insertError } = await client
    .from(TableNames.WorkoutTemplate)
    .insert({
      name,
      description: description || null,
      metadata: {},
      user_id: authData.user.id,
    })
    .select('*')
    .single()

  if (insertError || !insertedTemplate) {
    return {
      templateId: null,
      error: insertError?.message ?? 'Error inserting template',
    }
  }

  const exerciseRows: TablesInsert<
    typeof TableNames.WorkoutTemplateExercise
  >[] = exercises.map((ex, idx) => ({
    template_id: insertedTemplate.id,
    exercise_id: ex.id,
    position: idx,
    exercise_name: formatLabel(ex.name) || null,
  }))

  const { error: exInsertErr } = await client
    .from(TableNames.WorkoutTemplateExercise)
    .insert(exerciseRows)

  if (exInsertErr) {
    // Clean up the orphaned template record before returning the error
    await client
      .from(TableNames.WorkoutTemplate)
      .delete()
      .eq('id', insertedTemplate.id)
    return { templateId: null, error: exInsertErr.message }
  }

  return { templateId: insertedTemplate.id, error: null }
}
