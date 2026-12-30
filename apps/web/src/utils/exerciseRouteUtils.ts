import { formatLabel } from './formatUtils'

/** What is needed to link to an exercise. */
export type ExerciseLink = {
  id: string
  name?: string | null
}

/** Turns text into a URL slug, dropping accents and punctuation. */
function slugify(value: string) {
  return value
    .normalize('NFKD')
    .replaceAll(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replaceAll(/(^-|-$)/g, '')
}

/**
 * The URL slug for an exercise: its name, or its id when the name is unusable.
 */
export function getExerciseSlug(exercise: ExerciseLink) {
  const label = exercise.name ?? exercise.id
  const slug = slugify(formatLabel(label))
  return slug || exercise.id
}

/** The path of an exercise's page. */
export function getExercisePath(exercise: ExerciseLink) {
  return `/exercise/${getExerciseSlug(exercise)}`
}
