/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as service from '../../features/workoutPlans/services/workoutPlansService'
import {
  click,
  closePage,
  getButton,
  getField,
  hasLeftPage,
  pageText,
  renderPage,
  type,
} from '../../test/renderPage'
import WorkoutPlanEditPage from './WorkoutPlanEditPage'

vi.mock('../../features/workoutPlans/services/workoutPlansService')

const session = (id: string, exercises: string[]) => ({
  id,
  name: id,
  planItems: exercises.map((exercise) => ({
    id: exercise,
    exercise_id: exercise,
    exercise_name: exercise,
  })),
})

const openPlan = () =>
  renderPage(<WorkoutPlanEditPage />, '/plans/:id/edit', '/plans/plan-1/edit')

/** The sessions sent to be saved, each with its exercises. */
const savedSessions = () =>
  vi
    .mocked(service.persistWorkoutPlan)
    .mock.calls[0][0].sessions.map((saved) => [
      saved.name,
      saved.planItems.map((exercise) => exercise.exercise_id),
    ])

describe('WorkoutPlanEditPage', () => {
  beforeEach(() => {
    vi.mocked(service.loadWorkoutPlan).mockResolvedValue({
      data: {
        planName: 'Strength',
        sessions: [
          session('Day 1', ['squat', 'row']),
          session('Day 2', ['curl']),
        ],
      },
      error: null,
    } as never)
    vi.mocked(service.persistWorkoutPlan).mockResolvedValue({
      planId: 'plan-1',
      error: null,
    })
  })

  afterEach(async () => {
    await closePage()
    vi.clearAllMocks()
  })

  it('saves the edited session and leaves the others as they were', async () => {
    await openPlan()
    await type('#plan-name', 'Power')
    await click('Move row up')
    await click('Save Changes')

    expect(service.persistWorkoutPlan).toHaveBeenCalledWith(
      expect.objectContaining({
        planId: 'plan-1',
        planName: 'Power',
        isEditMode: true,
      }),
    )
    expect(savedSessions()).toEqual([
      ['Day 1', ['row', 'squat']],
      ['Day 2', ['curl']],
    ])
    expect(hasLeftPage()).toBe(true)
  })

  it('stays open with the changes when saving fails', async () => {
    vi.mocked(service.persistWorkoutPlan).mockResolvedValueOnce({
      planId: null,
      error: 'offline',
    })
    await openPlan()
    await type('#plan-name', 'Power')
    await click('Save Changes')

    expect(pageText()).toContain('offline')
    expect(getField('#plan-name').value).toBe('Power')
    expect(getButton('Save Changes').disabled).toBe(false)
    expect(hasLeftPage()).toBe(false)
  })

  it('cannot save over a plan that did not load', async () => {
    vi.mocked(service.loadWorkoutPlan).mockResolvedValue({
      data: null,
      error: 'offline',
    })
    await openPlan()

    expect(pageText()).toContain('offline')
    expect(getButton('Save Changes').disabled).toBe(true)
  })

  it('does not save a plan with no exercises left', async () => {
    await openPlan()
    await click('Clear')
    await click('Day 2')
    await click('Clear')
    await click('Save Changes')

    expect(service.persistWorkoutPlan).not.toHaveBeenCalled()
    expect(pageText()).toContain('at least one exercise')
  })
})
