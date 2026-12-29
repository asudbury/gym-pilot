import { Heading2 } from '../Typography'

type ExerciseResultsHeaderProps = {
  filteredExercisesCount: number
  totalExercises: number
  shouldShowResults: boolean
  searchText: string
  normalizedCategory?: string | null
}

/** Heading above the exercise results, with the count and current filters. */
export function ExerciseResultsHeader({
  filteredExercisesCount,
  totalExercises,
  shouldShowResults,
  searchText,
  normalizedCategory,
}: Readonly<ExerciseResultsHeaderProps>) {
  return (
    <div className="mb-5 border-b border-slate-200 pb-4">
      <div>
        <Heading2>Exercises</Heading2>
        <p className="text-sm text-slate-600">
          {shouldShowResults &&
            `Showing ${filteredExercisesCount} of ${totalExercises} exercises.`}
        </p>
        {normalizedCategory && (
          <p className="text-sm text-slate-600">{normalizedCategory}</p>
        )}
        {searchText && <p className="text-sm text-slate-600">{searchText}</p>}
      </div>
    </div>
  )
}
