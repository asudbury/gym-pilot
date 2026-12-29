import { formatLabel } from './formatUtils'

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
export function getExerciseSlug(exercise: {
  id: string
  name?: string | null
}) {
  const label = exercise.name ?? exercise.id
  const slug = slugify(formatLabel(label))
  return slug || exercise.id
}

/** The path of an exercise's page. */
export function getExercisePath(exercise: {
  id: string
  name?: string | null
}) {
  return `/exercise/${getExerciseSlug(exercise)}`
}
