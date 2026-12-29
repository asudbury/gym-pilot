import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { PageCard } from '../../components/PageCard'
import { SearchableCardList } from '../../components/SearchableCardList'
import { Button } from '../../components/ui/Button'
import { formatDateTimeForDisplay } from '../../dateTimeFormatter'
import { PageCardLayout } from '../../layouts/PageCardLayout'
import { PageLayout } from '../../layouts/PageLayout'
import type { WorkoutTemplateWithExercises } from '../../features/workoutTemplates/services/workoutTemplatesService'
import { loadWorkoutTemplates } from '../../features/workoutTemplates/services/workoutTemplatesService'
import { getListNotice } from '../../utils/listNotice'

/** The list of workout templates. */
export function WorkoutTemplatesPage() {
  const navigate = useNavigate()
  const [templates, setTemplates] = useState<WorkoutTemplateWithExercises[]>([])
  const [loading, setLoading] = useState(false)
  const [filterText, setFilterText] = useState('')

  const description = 'Create a workout template to define exercises.'

  useEffect(() => {
    setLoading(true)
    void loadWorkoutTemplates()
      .then(({ data }) => {
        setTemplates(data)
      })
      .catch(() => {
        setTemplates([])
      })
      .finally(() => {
        setLoading(false)
      })
  }, [])

  const filteredTemplates = useMemo(
    () =>
      templates.filter((t) =>
        t.name.toLowerCase().includes(filterText.toLowerCase()),
      ),
    [templates, filterText],
  )

  const listNotice = getListNotice({
    isLoading: loading,
    totalCount: templates.length,
    shownCount: filteredTemplates.length,
    loadingText: 'Loading templates…',
    emptyText: 'No templates yet. Create one using the button above.',
    noMatchesText: 'No templates match your search.',
  })

  return (
    <PageLayout>
      <PageCardLayout
        title="Workout Templates"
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
                to="/workout-plans"
                tone="default"
                className="mr-2"
              >
                Plans
              </Button>
              <Button as={Link} to="/workout-templates/create" tone="blue">
                Create template
              </Button>
            </>
          }
        >
          {filteredTemplates.map((t) => (
            <PageCard
              key={t.id}
              padding="compact"
              onClick={() => navigate(`/workout-templates/${t.id}/edit`)}
              className="cursor-pointer"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h2 className="text-xl font-semibold text-slate-900">
                    {t.name}{' '}
                    <span className="text-xs text-slate-500">(template)</span>
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">{t.description}</p>
                  <p className="mt-2 text-sm text-slate-700">
                    Exercises:{' '}
                    {Array.isArray(t.workout_template_exercise)
                      ? t.workout_template_exercise.length
                      : 0}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Last updated:{' '}
                    {formatDateTimeForDisplay(t.created_at, {
                      includeYear: false,
                    })}
                  </p>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <Button
                    as={Link}
                    to={`/workout-templates/${t.id}/edit`}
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
