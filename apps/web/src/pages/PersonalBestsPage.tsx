import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { StatusMessageNotification } from '../components/ui/StatusMessageNotification'
import { formatDateForDisplay } from '../dateTimeFormatter'
import {
  formatMetricValue,
  metricLabels,
} from '../features/progress/domain/personalBests'
import { useExerciseProgress } from '../features/progress/hooks/useExerciseProgress'
import { PageCardLayout } from '../layouts/PageCardLayout'
import { PageLayout } from '../layouts/PageLayout'
import { SkeletonCards } from '../components/ui/SkeletonCards'

/** The user's best result for each exercise. */
export function PersonalBestsPage() {
  const { user } = useAuth()
  const { status, progress } = useExerciseProgress(user?.id)

  return (
    <PageLayout className="max-w-4xl">
      <PageCardLayout
        title="Progress"
        subtitle="Personal bests"
        description="Your best result for each exercise you have recorded."
        icon="chart"
      >
        {status === 'loading' ? (
          <SkeletonCards label="Loading your personal bests…" />
        ) : null}
        {status === 'error' ? (
          <StatusMessageNotification
            message="Your personal bests could not be loaded. Check your connection and try again."
            tone="error"
          />
        ) : null}
        {status === 'ready' && progress.length === 0 ? (
          <StatusMessageNotification
            message="No personal bests yet. Record a session with a weight, reps, distance or duration to set your first one."
            tone="info"
          />
        ) : null}
        {progress.length > 0 ? (
          <ul className="divide-y divide-slate-200 dark:divide-slate-700">
            {progress.map((exercise) => (
              <li
                key={exercise.key}
                className="flex items-center justify-between gap-4 py-3"
              >
                <div className="min-w-0">
                  {exercise.exerciseId ? (
                    <Link
                      to={`/exercise/${exercise.exerciseId}?backTo=/personal-bests&backLabel=Personal%20bests`}
                      className="font-semibold text-blue-700 hover:underline dark:text-blue-300"
                    >
                      {exercise.name}
                    </Link>
                  ) : (
                    <span className="font-semibold">{exercise.name}</span>
                  )}
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    {metricLabels[exercise.metric]},{' '}
                    {formatDateForDisplay(exercise.best.date)}
                  </p>
                </div>
                <div className="shrink-0 text-right text-lg font-semibold">
                  {formatMetricValue(exercise.best.value, exercise.metric)}
                </div>
              </li>
            ))}
          </ul>
        ) : null}
      </PageCardLayout>
    </PageLayout>
  )
}
