import { getSupabaseClient, logger } from '@gym-pilot/shared'
import { TableNames } from '@gym-pilot/shared/src/dataServices/tableNames'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { PageCard } from '../../components/PageCard'
import { SearchableCardList } from '../../components/SearchableCardList'
import { Button } from '../../components/ui/Button'
import { formatDateTimeForDisplay } from '../../dateTimeFormatter'
import { PageCardLayout } from '../../layouts/PageCardLayout'
import { PageLayout } from '../../layouts/PageLayout'
import { getListNotice } from '../../utils/listNotice'

/** The list of workout plans. */
export function WorkoutPlansPage() {
  const navigate = useNavigate()
  const [plans, setPlans] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [filterText, setFilterText] = useState('')

  const description = 'Create a workout plan to define exercises.'

  async function loadPlans() {
    setLoading(true)
    const client = getSupabaseClient()
    if (!client) {
      setPlans([])
      setLoading(false)
      return
    }

    const { data, error } = await client
      .from(TableNames.WorkoutPlan)
      .select('*, workout_plan_exercise(*)')
      .order('created_at', { ascending: false })

    if (error) {
      logger.error('[WorkoutPlansPage] Could not load workout plans', error)
      setPlans([])
      setLoading(false)
      return
    }

    setPlans(Array.isArray(data) ? data : [])
    setLoading(false)
  }

  useEffect(() => {
    void loadPlans()
  }, [])

  const filteredPlans = useMemo(
    () =>
      plans.filter((t) =>
        t.plan_name.toLowerCase().includes(filterText.toLowerCase()),
      ),
    [plans, filterText],
  )

  const listNotice = getListNotice({
    isLoading: loading,
    totalCount: plans.length,
    shownCount: filteredPlans.length,
    loadingText: 'Loading plans…',
    emptyText: 'No plans yet. Create one using the button above.',
    noMatchesText: 'No plans match your search.',
  })

  return (
    <PageLayout>
      <PageCardLayout
        title="Workout Plans"
        subtitle="Dashboard"
        description={description}
      >
        <SearchableCardList
          searchText={filterText}
          onSearchTextChange={setFilterText}
          notice={listNotice}
          actions={
            <>
              {' '}
              <Button
                as={Link}
                to="/workout-assignments"
                tone="default"
                className="mr-2"
              >
                Assignments
              </Button>
              <Button as={Link} to="/workout-plans/create" tone="blue">
                Create plan
              </Button>
            </>
          }
        >
          {filteredPlans.map((t) => (
            <PageCard
              key={t.id}
              padding="compact"
              onClick={() => navigate(`/workout-plans/${t.id}/edit`)}
              className="cursor-pointer"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h2 className="text-xl font-semibold text-slate-900">
                    {t.plan_name}{' '}
                    <span className="text-xs text-slate-500">(plan)</span>
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">{t.description}</p>
                  <p className="mt-2 text-sm text-slate-700">
                    Exercises:{' '}
                    {Array.isArray(t.workout_plan_exercise)
                      ? t.workout_plan_exercise.length
                      : 0}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Last updated:{' '}
                    {formatDateTimeForDisplay(t.updated_at, {
                      includeYear: false,
                    })}
                  </p>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <Button
                    as={Link}
                    to={`/workout-plans/${t.id}/edit`}
                    tone="chip"
                  >
                    Update
                  </Button>
                </div>
              </div>
            </PageCard>
          ))}
        </SearchableCardList>
      </PageCardLayout>
    </PageLayout>
  )
}
