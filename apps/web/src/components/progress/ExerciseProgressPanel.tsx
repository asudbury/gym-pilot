import { lazy, Suspense } from 'react'
import { formatDateForDisplay } from '../../dateTimeFormatter'
import {
  formatMetricValue,
  metricLabels,
  type PersonalBest,
} from '../../features/progress/domain/personalBests'
import { useExerciseProgress } from '../../features/progress/hooks/useExerciseProgress'
import { Heading2 } from '../Typography'

const ProgressChart = lazy(() => import('./ProgressChart'))

/** One personal best with its label. */
function BestStat({
  label,
  value,
  best,
}: Readonly<{
  label: string
  value: string
  best: PersonalBest
}>) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800">
      <dt className="text-sm text-slate-600 dark:text-slate-300">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold text-slate-900 dark:text-slate-100">
        {value}
      </dd>
      <dd className="mt-1 text-sm text-slate-600 dark:text-slate-300">
        {formatDateForDisplay(best.date)}
      </dd>
    </div>
  )
}

/** Shows the signed-in user's bests and progress chart for one exercise. */
/** The message shown while there are no personal bests to list. */
function describeEmptyProgress(status: string): string {
  if (status === 'loading') {
    return 'Loading your progress…'
  }
  if (status === 'error') {
    return 'Your progress could not be loaded. Check your connection and try again.'
  }
  return 'Record a session with this exercise to see your personal bests here.'
}

/** The user's bests and progress chart for one exercise. */
export function ExerciseProgressPanel({
  userId,
  exerciseId,
  className = '',
}: Readonly<{
  userId: string
  exerciseId: string
  className?: string
}>) {
  const { status, progress } = useExerciseProgress(userId, exerciseId)
  const exercise = progress[0]

  return (
    <section className={className} aria-labelledby="your-progress">
      <Heading2 id="your-progress">Your progress</Heading2>

      {exercise ? (
        <>
          <dl className="mt-3 grid gap-3 sm:grid-cols-2">
            <BestStat
              label={metricLabels[exercise.metric]}
              value={`${formatMetricValue(exercise.best.value, exercise.metric)}${
                exercise.metric === 'weight' && exercise.best.reps
                  ? ` × ${exercise.best.reps}`
                  : ''
              }`}
              best={exercise.best}
            />
            {exercise.estimatedOneRepMax ? (
              <BestStat
                label="Estimated one-rep max"
                value={formatMetricValue(
                  exercise.estimatedOneRepMax.value,
                  'weight',
                )}
                best={exercise.estimatedOneRepMax}
              />
            ) : null}
          </dl>
          {exercise.points.length > 1 ? (
            <div className="mt-4 text-slate-600 dark:text-slate-300">
              <p className="mb-2 text-sm">
                {metricLabels[exercise.metric]} each day
              </p>
              <Suspense fallback={<div className="h-[220px]" />}>
                <ProgressChart
                  metric={exercise.metric}
                  points={exercise.points}
                />
              </Suspense>
            </div>
          ) : (
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
              Record this exercise on another day to see a chart.
            </p>
          )}
        </>
      ) : (
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          {describeEmptyProgress(status)}
        </p>
      )}
    </section>
  )
}
