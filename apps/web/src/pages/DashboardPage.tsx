import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { PageCard } from '../components/PageCard'
import { RepeatLastSessionButton } from '../components/RepeatLastSessionButton'
import SessionActions from '../components/SessionActions'
import { WorkoutStreakCard } from '../components/dashboard/WorkoutStreakCard'
import { DecorativeIcon } from '../components/ui/DecorativeIcon'
import WorkoutCalendar from '../components/WorkoutCalendar'
import { resolveDashboardViewModel } from '../features/dashboard/domain/dashboardLayout'
import {
  canAccessTimetable,
  canAccessPTSessions,
} from '../features/dashboard/domain/capabilityResolution'
import { useImportedWorkouts } from '../hooks/useImportedWorkouts'
import { PageLayout } from '../layouts/PageLayout'

export function DashboardPage() {
  const { user } = useAuth()
  const viewModel = useMemo(
    () => resolveDashboardViewModel(user?.role, user?.roles),
    [user?.role, user?.roles],
  )
  const [selectedRole, setSelectedRole] = useState<string | null>(
    () => user?.role ?? viewModel.availableRoles[0] ?? null,
  )

  const layouts = viewModel.layouts

  const canShowTimetable = canAccessTimetable(user)
  const canShowPTSession = canAccessPTSessions(user)

  const { workouts } = useImportedWorkouts()

  useEffect(() => {
    if (!layouts.some((layout) => layout.key === selectedRole)) {
      setSelectedRole(layouts[0]?.key ?? null)
    }
  }, [layouts, selectedRole])

  return (
    <PageLayout className="w-full gap-6">
      <PageCard as="section" className="w-full space-y-6">
        <div className="flex items-start gap-3">
          <div className="flex flex-col items-start gap-2">
            <div className="inline-flex items-center gap-2 pl-2">
              <DecorativeIcon icon="chart" />
              <p className="text-sm font-semibold uppercase tracking-[0.24em] text-slate-600 dark:text-slate-300">
                Dashboard
              </p>
            </div>
          </div>
        </div>

        <div className="mt-4">
          <PageCard as="section" className="w-full">
            {user ? (
              <WorkoutStreakCard userId={user.id} importedWorkouts={workouts} />
            ) : null}
            {(() => {
              const sessionActionsProps = {
                showViewSessionsButton: true,
                showClassSessionAction: canShowTimetable,
                showPTSessionAction: canShowPTSession,
                showViewWorkoutsTemplateButton: true,
                showPersonalBestsButton: true,
              }
              return (
                <>
                  <div className="hidden lg:flex lg:items-center lg:justify-between lg:gap-4">
                    <div className="flex-1">
                      <SessionActions {...sessionActionsProps} />
                    </div>
                  </div>
                  <div className="lg:hidden">
                    <SessionActions {...sessionActionsProps} />
                  </div>
                </>
              )
            })()}
            {user ? (
              <div className="mt-3 flex px-4">
                <RepeatLastSessionButton userId={user.id} />
              </div>
            ) : null}
            {workouts.length > 0 && <WorkoutCalendar workouts={workouts} />}
          </PageCard>
        </div>
      </PageCard>
    </PageLayout>
  )
}
