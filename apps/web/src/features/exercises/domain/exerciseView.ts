import { exercises } from '@gym-pilot/shared/src/exerciseData'
import { getExerciseSlug } from '../../../utils/exerciseRouteUtils'

type ExercisePageViewModel = {
  exercise: (typeof exercises)[number] | undefined
  mediaGif: string
}

/** Finds the exercise for the exercise page by slug or id. */
export function resolveExercisePageViewModel(
  slug: string | undefined,
  exerciseList: Array<(typeof exercises)[number]> = exercises,
) {
  const exercise = slug
    ? exerciseList.find(
        (item) => getExerciseSlug(item) === slug || item.id === slug,
      )
    : undefined

  return {
    exercise,
    mediaGif: exercise ? exercise.gif_url : '',
  } satisfies ExercisePageViewModel
}
