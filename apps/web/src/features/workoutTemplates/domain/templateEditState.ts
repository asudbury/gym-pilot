import type { WorkoutTemplateExercise } from '@gym-pilot/shared'

/** The ids of the loaded exercises that are no longer on the edited list. */
export function getRemovedExerciseIds(
  loaded: WorkoutTemplateExercise[],
  edited: WorkoutTemplateExercise[],
): string[] {
  const editedIds = new Set(edited.map((exercise) => exercise.id))
  return loaded.map(({ id }) => id).filter((id) => !editedIds.has(id))
}

/**
 * Brings the edited list up to date after the template is reloaded. Keeps the
 * user's order and removals, drops exercises that no longer exist and adds the
 * new ones at the end.
 */
export function mergeReloadedExercises(
  loaded: WorkoutTemplateExercise[],
  edited: WorkoutTemplateExercise[],
  reloaded: WorkoutTemplateExercise[],
): WorkoutTemplateExercise[] {
  const loadedIds = new Set(loaded.map((exercise) => exercise.id))
  const reloadedById = new Map(
    reloaded.map((exercise) => [exercise.id, exercise]),
  )

  return [
    ...edited.flatMap((exercise) => reloadedById.get(exercise.id) ?? []),
    ...reloaded.filter((exercise) => !loadedIds.has(exercise.id)),
  ]
}
