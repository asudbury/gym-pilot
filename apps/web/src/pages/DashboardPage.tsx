import { useAuth } from '../auth/AuthContext'
import { PageCard } from '../components/PageCard'
import { RepeatLastSessionButton } from '../components/RepeatLastSessionButton'
import SessionActions from '../components/SessionActions'
import { WorkoutStreakCard } from '../components/dashboard/WorkoutStreakCard'
import { DecorativeIcon } from '../components/ui/DecorativeIcon'
import WorkoutCalendar from '../components/WorkoutCalendar'
import {
  canAccessPTSessions,
  canAccessTimetable,
} from '../features/dashboard/domain/capabilityResolution'
import { useImportedWorkouts } from '../hooks/useImportedWorkouts'
import { PageLayout } from '../layouts/PageLayout'

/** The signed-in home page: streak, quick actions and the workout calendar. */
export function DashboardPage() {
  const { user } = useAuth()
  const { workouts } = useImportedWorkouts()

  return (
    <PageLayout className="w-full gap-6">
      <PageCard as="section" className="w-full space-y-6">
        <div className="inline-flex items-center gap-2 pl-2">
          <DecorativeIcon icon="chart" />
          <p className="text-sm font-semibold uppercase tracking-[0.24em] text-slate-600 dark:text-slate-300">
            Dashboard
          </p>
        </div>

        <PageCard as="section" className="mt-4 w-full">
          {user ? (
            <WorkoutStreakCard userId={user.id} importedWorkouts={workouts} />
          ) : null}
          <SessionActions
            showViewSessionsButton
            showClassSessionAction={canAccessTimetable(user)}
            showPTSessionAction={canAccessPTSessions(user)}
            showViewWorkoutsTemplateButton
            showPersonalBestsButton
          />
          {user ? (
            <div className="mt-3 flex px-4">
              <RepeatLastSessionButton userId={user.id} />
            </div>
          ) : null}
          {workouts.length > 0 && <WorkoutCalendar workouts={workouts} />}
        </PageCard>
      </PageCard>
    </PageLayout>
  )
}
