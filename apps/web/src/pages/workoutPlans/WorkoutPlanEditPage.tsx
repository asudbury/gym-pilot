import { logger } from '@gym-pilot/shared'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { PageCard } from '../../components/PageCard'
import { Heading1, Paragraph } from '../../components/Typography'
import { BackLink } from '../../components/ui/BackLink'
import { Button } from '../../components/ui/Button'
import { DecorativeIcon } from '../../components/ui/DecorativeIcon'
import { StatusMessageNotification } from '../../components/ui/StatusMessageNotification'
import { WorkoutTemplatePickerModal } from '../../components/WorkoutTemplatePickerModal'
import { PlanSessionExercises } from '../../components/workoutPlans/PlanSessionExercises'
import { PlanSessionTabs } from '../../components/workoutPlans/PlanSessionTabs'
import {
  addTemplateExercises,
  createPlanSession,
  resolveRemovedSessionState,
  resolveReorderedSessionState,
  validatePlanForSave,
  type ReorderDirection,
} from '../../features/workoutPlans/domain/workoutPlanEditState'
import type { PlanSessionState } from '../../features/workoutPlans/domain/workoutPlanState'
import {
  copyWorkoutPlan,
  deleteWorkoutPlan,
  loadWorkoutPlan,
  persistWorkoutPlan,
} from '../../features/workoutPlans/services/workoutPlansService'
import { useChangeTracker } from '../../hooks/useChangeTracker'
import { useUnsavedChangesGuard } from '../../hooks/useUnsavedChangesGuard'
import { PageLayout } from '../../layouts/PageLayout'
import { reorder } from '../../utils/arrayUtils'

type TemplateSelection = {
  workout_template_exercise: Array<{
    exercise_id: string
    exercise_name?: string | null
  }>
}

/** Clears a "just moved" highlight after half a second. */
function useClearAfterDelay(
  value: string | null,
  clear: (value: null) => void,
) {
  useEffect(() => {
    if (!value) {
      return
    }

    const timer = setTimeout(() => clear(null), 500)
    return () => clearTimeout(timer)
  }, [value, clear])
}

/**
 * Creates a plan (`/workout-plans/create`) or edits one
 * (`/workout-plans/:id/edit`). All changes stay local until Save.
 */
function getSaveButtonLabel(isSaving: boolean, isEditMode: boolean): string {
  if (isSaving) {
    return 'Saving...'
  }
  return isEditMode ? 'Save Changes' : 'Create Plan'
}

/** Form for creating or editing a workout plan. */
export default function WorkoutPlanEditPage() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const isEditMode = Boolean(id)

  const [planName, setPlanName] = useState('')
  // The starting sessions for a new plan, kept to compare against for unsaved changes.
  const newPlanSessions = useMemo<PlanSessionState[]>(
    () => [createPlanSession(crypto.randomUUID(), 'Session 1')],
    [],
  )
  const [planSessions, setPlanSessions] = useState(newPlanSessions)
  const [activeSessionIndex, setActiveSessionIndex] = useState(0)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showTemplatePicker, setShowTemplatePicker] = useState(false)
  const [movedItemId, setMovedItemId] = useState<string | null>(null)
  const [movedSessionId, setMovedSessionId] = useState<string | null>(null)
  const [isLoadingPlan, setIsLoadingPlan] = useState(isEditMode)
  // Saving replaces the whole plan, so a plan that did not load must not be saved.
  const [hasLoadFailed, setHasLoadFailed] = useState(false)
  const [pendingDelete, setPendingDelete] = useState(false)
  const { isDirty, markClean } = useChangeTracker({ planName, planSessions })
  const { prompt: unsavedChangesPrompt, allowLeave } =
    useUnsavedChangesGuard(isDirty)

  const activeSession = planSessions[activeSessionIndex]

  useClearAfterDelay(movedItemId, setMovedItemId)
  useClearAfterDelay(movedSessionId, setMovedSessionId)

  useEffect(() => {
    if (!id) {
      markClean({ planName: '', planSessions: newPlanSessions })
      setIsLoadingPlan(false)
      return
    }

    void loadWorkoutPlan(id).then(({ data, error }) => {
      if (error || !data) {
        setError(error ?? 'Failed to load plan for editing.')
        setHasLoadFailed(true)
      } else {
        setHasLoadFailed(false)
        setPlanName(data.planName)
        setPlanSessions(data.sessions)
        setActiveSessionIndex(0)
        markClean({ planName: data.planName, planSessions: data.sessions })
      }
      setIsLoadingPlan(false)
    })
  }, [id, markClean, newPlanSessions])

  /** Applies `update` to the session at `index`. */
  const updateSession = (
    index: number,
    update: (session: PlanSessionState) => PlanSessionState,
  ) => {
    setPlanSessions((current) =>
      current.map((session, i) => (i === index ? update(session) : session)),
    )
  }

  const handleAddSession = () => {
    setPlanSessions((current) => [
      ...current,
      createPlanSession(crypto.randomUUID(), `Session ${current.length + 1}`),
    ])
    setActiveSessionIndex(planSessions.length)
  }

  const handleRemoveSession = (index: number) => {
    if (planSessions.length === 1) {
      setError('A plan must have at least one session.')
      return
    }

    const next = resolveRemovedSessionState(
      planSessions,
      activeSessionIndex,
      index,
    )
    setPlanSessions(next.sessions)
    setActiveSessionIndex(next.activeSessionIndex)
  }

  const handleReorderSession = (index: number, direction: ReorderDirection) => {
    const next = resolveReorderedSessionState(
      planSessions,
      activeSessionIndex,
      index,
      direction,
    )
    setPlanSessions(next.sessions)
    setActiveSessionIndex(next.activeSessionIndex)
    setMovedSessionId(next.movedSessionId)
  }

  // Names are trimmed when saving, so spaces can be typed between words.
  const handleRenameSession = (name: string) =>
    updateSession(activeSessionIndex, (session) => ({ ...session, name }))

  const handleSelectTemplate = (template: TemplateSelection) => {
    updateSession(activeSessionIndex, (session) =>
      addTemplateExercises(session, template.workout_template_exercise),
    )
    setShowTemplatePicker(false)
  }

  const handleRemoveExercise = (itemIndex: number) =>
    updateSession(activeSessionIndex, (session) => ({
      ...session,
      planItems: session.planItems.filter((_, i) => i !== itemIndex),
    }))

  const handleReorderExercise = (
    itemIndex: number,
    direction: ReorderDirection,
  ) => {
    if (!activeSession) {
      return
    }

    const planItems = reorder(activeSession.planItems, itemIndex, direction)
    const moved = planItems[direction === 'up' ? itemIndex - 1 : itemIndex + 1]

    updateSession(activeSessionIndex, (session) => ({ ...session, planItems }))
    setMovedItemId(moved?.id ?? null)
  }

  const handleClearExercises = () =>
    updateSession(activeSessionIndex, (session) => ({
      ...session,
      planItems: [],
    }))

  const handleSavePlan = async () => {
    const validationError = validatePlanForSave(planName, planSessions)

    if (validationError) {
      setError(validationError)
      return
    }

    if (isSaving) {
      return
    }

    setIsSaving(true)
    setError(null)

    try {
      const { planId, error: persistError } = await persistWorkoutPlan({
        planId: id,
        planName,
        isEditMode,
        sessions: planSessions,
      })

      if (persistError || !planId) {
        setError(persistError ?? 'Could not save the plan.')
        return
      }

      allowLeave()
      void navigate('/workout-plans')
    } catch (err: unknown) {
      logger.error('[WorkoutPlanEditPage] Error saving plan:', err)
      setError(
        err instanceof Error
          ? err.message
          : 'An unexpected error occurred while saving the plan.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!id) return

    const { error: deleteError } = await deleteWorkoutPlan(id)
    if (deleteError) {
      setError(deleteError)
      return
    }
    allowLeave()
    void navigate('/workout-plans')
  }

  const handleCopy = async () => {
    if (!id) return

    const { newPlanId, error: copyError } = await copyWorkoutPlan(id, planName)
    if (copyError || !newPlanId) {
      setError(copyError ?? 'Could not copy plan.')
      return
    }
    void navigate(`/workout-plans/${newPlanId}/edit`)
  }

  return (
    <PageLayout className="max-w-4xl">
      <PageCard padding="spacious">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <DecorativeIcon icon="clipboard" />
            <div>
              <Paragraph>Workout Plans</Paragraph>
              <Heading1 className="mt-2">
                {isEditMode ? 'Edit Plan' : 'Create Plan'}
              </Heading1>
            </div>
          </div>
          <BackLink />
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6">
          <div>
            <label
              htmlFor="plan-name"
              className="block text-sm font-medium text-slate-700"
            >
              Plan name
            </label>
            <input
              id="plan-name"
              value={planName}
              onChange={(e) => setPlanName(e.target.value)}
              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
              placeholder="e.g. 4-Week Strength Program"
            />
          </div>

          <div className="mt-4">
            <h3 className="text-sm font-medium">Sessions</h3>
            <PlanSessionTabs
              sessions={planSessions}
              activeIndex={activeSessionIndex}
              movedSessionId={movedSessionId}
              onSelect={setActiveSessionIndex}
              onRename={handleRenameSession}
              onRemove={handleRemoveSession}
              onReorder={handleReorderSession}
              onAdd={handleAddSession}
            />

            {activeSession ? (
              <PlanSessionExercises
                session={activeSession}
                movedItemId={movedItemId}
                onAddFromTemplate={() => setShowTemplatePicker(true)}
                onClear={handleClearExercises}
                onRemove={handleRemoveExercise}
                onReorder={handleReorderExercise}
              />
            ) : (
              <p className="mt-4 text-sm text-slate-500">
                No sessions available. Add a new day to start.
              </p>
            )}
          </div>

          {error ? (
            <StatusMessageNotification
              message={error}
              tone="error"
              className="mt-2"
            />
          ) : null}
        </div>
        <div className="mt-6">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              tone="emerald"
              className="w-fit rounded-full px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:bg-slate-400"
              onClick={handleSavePlan}
              disabled={isSaving || isLoadingPlan || hasLoadFailed}
            >
              {getSaveButtonLabel(isSaving, isEditMode)}
            </Button>
            <Button tone="default" onClick={() => navigate('/workout-plans')}>
              Cancel
            </Button>
            {isEditMode && pendingDelete ? (
              <>
                <Button tone="chip" onClick={() => setPendingDelete(false)}>
                  Cancel
                </Button>
                <Button tone="chip-destructive" onClick={handleDelete}>
                  Confirm delete
                </Button>
              </>
            ) : null}
            {isEditMode && !pendingDelete ? (
              <Button tone="chip-rose" onClick={() => setPendingDelete(true)}>
                Delete
              </Button>
            ) : null}
            <div className="ml-auto">
              {isEditMode ? (
                <Button tone="blue" onClick={handleCopy}>
                  Copy
                </Button>
              ) : null}
            </div>
          </div>
        </div>

        <WorkoutTemplatePickerModal
          isOpen={showTemplatePicker}
          onSelectTemplate={handleSelectTemplate}
          onCancel={() => setShowTemplatePicker(false)}
        />
      </PageCard>
      {unsavedChangesPrompt}
    </PageLayout>
  )
}
