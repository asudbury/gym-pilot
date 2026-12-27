import { NavLink } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { PageCard } from '../components/PageCard'
import RecordButtons from '../components/RecordButtons'
import { RepeatLastSessionButton } from '../components/RepeatLastSessionButton'
import { WorkoutStreakCard } from '../components/dashboard/WorkoutStreakCard'
import {
  DecorativeIcon,
  type DecorativeIconName,
} from '../components/ui/DecorativeIcon'
import {
  canAccessPTSessions,
  canAccessTimetable,
} from '../features/dashboard/domain/capabilityResolution'
import { useImportedWorkouts } from '../hooks/useImportedWorkouts'
import { PageLayout } from '../layouts/PageLayout'

const TRAINING_LINKS: {
  to: string
  label: string
  icon: DecorativeIconName
}[] = [
  { to: '/sessions', label: 'Session history', icon: 'tasks' },
  { to: '/personal-bests', label: 'Personal bests', icon: 'chart' },
  { to: '/workout-templates', label: 'Workout templates', icon: 'clipboard' },
  { to: '/apple-fitness', label: 'Apple Fitness', icon: 'apple' },
]

const headingClass =
  'text-sm font-semibold uppercase tracking-[0.2em] text-slate-600 dark:text-slate-300'

/**
 * The signed-in home page, in three parts: this week's streak, the ways to
 * record a session, and links to everything already recorded.
 */
export function DashboardPage() {
  const { user } = useAuth()
  const { workouts } = useImportedWorkouts()

  return (
    <PageLayout className="w-full gap-6">
      <PageCard as="section" className="w-full space-y-6">
        {user ? (
          <WorkoutStreakCard userId={user.id} importedWorkouts={workouts} />
        ) : null}

        <section aria-labelledby="record-heading" className="space-y-3 px-4">
          <h2 id="record-heading" className={headingClass}>
            Record a session
          </h2>
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            {user ? <RepeatLastSessionButton userId={user.id} /> : null}
            <RecordButtons
              recordText=""
              showClassSessionAction={canAccessTimetable(user)}
              showPTSessionAction={canAccessPTSessions(user)}
            />
          </div>
        </section>

        <nav aria-labelledby="training-heading" className="space-y-3 px-4">
          <h2 id="training-heading" className={headingClass}>
            Your training
          </h2>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {TRAINING_LINKS.map(({ to, label, icon }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  className="flex h-full flex-col items-center gap-2 rounded-2xl border border-slate-200 bg-white p-4 text-center text-sm font-medium text-slate-800 transition hover:border-emerald-400 hover:bg-emerald-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-emerald-500 dark:hover:bg-slate-800"
                >
                  <DecorativeIcon icon={icon} className="h-6 w-6" />
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </PageCard>
    </PageLayout>
  )
}
