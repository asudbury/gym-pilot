import { getSupabaseClient } from '@gym-pilot/shared'
import { TableNames } from '@gym-pilot/shared/src/dataServices/tableNames'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createFakeClient,
  createFakeDatabase,
  type FakeDatabase,
} from '../../../test/fakeSupabase'
import type { PlanSessionState } from '../domain/workoutPlanState'
import { loadWorkoutPlan, persistWorkoutPlan } from './workoutPlansService'

vi.mock('@gym-pilot/shared', () => ({
  getSupabaseClient: vi.fn(),
  logger: { error: vi.fn(), warn: vi.fn() },
}))

const {
  WorkoutPlan: PLAN,
  WorkoutPlanSession: SESSION,
  WorkoutPlanExercise: EXERCISE,
} = TableNames

let db: FakeDatabase

/** A plan session as the edit page holds it. */
const session = (id: string, name: string, exercises: string[]) =>
  ({
    id,
    name,
    planItems: exercises.map((exercise) => ({
      id: `${id}-${exercise}`,
      exercise_id: exercise,
      exercise_name: exercise,
    })),
  }) as unknown as PlanSessionState

/** What the user would see on opening the plan: each session and its exercises. */
async function shownPlan(planId = 'plan-1') {
  const { data } = await loadWorkoutPlan(planId)
  return data?.sessions.map((item) => [
    item.name,
    item.planItems.map((exercise) => exercise.exercise_id),
  ])
}

const saveEdit = (sessions: PlanSessionState[]) =>
  persistWorkoutPlan({
    planId: 'plan-1',
    planName: ' New name ',
    isEditMode: true,
    sessions,
  })

const createPlan = () =>
  persistWorkoutPlan({
    planId: undefined,
    planName: '  Strength Plan  ',
    isEditMode: false,
    sessions: [session('s1', 'Day 1', ['squat'])],
  })

describe('persistWorkoutPlan', () => {
  beforeEach(() => {
    db = createFakeDatabase()
    db.cascades = [
      { parent: PLAN, child: SESSION, column: 'plan_id' },
      { parent: SESSION, child: EXERCISE, column: 'session_id' },
    ]
    db.tables = {
      [PLAN]: [{ id: 'plan-1', plan_name: 'Old name', user_id: 'user-1' }],
      [SESSION]: [
        { id: 's1', plan_id: 'plan-1', name: 'Day 1', position: 0 },
        { id: 's2', plan_id: 'plan-1', name: 'Day 2', position: 1 },
      ],
      [EXERCISE]: [
        {
          id: 'e1',
          plan_id: 'plan-1',
          session_id: 's1',
          exercise_id: 'squat',
          position: 0,
        },
        {
          id: 'e2',
          plan_id: 'plan-1',
          session_id: 's2',
          exercise_id: 'row',
          position: 0,
        },
      ],
    }
    vi.mocked(getSupabaseClient).mockReturnValue(createFakeClient(db) as never)
  })

  it('returns a client error when Supabase is unavailable', async () => {
    vi.mocked(getSupabaseClient).mockReturnValue(null as never)

    expect(await createPlan()).toEqual({
      planId: null,
      error: 'Supabase client not available.',
    })
  })

  it('creates a plan with its sessions and exercises', async () => {
    const { planId, error } = await createPlan()

    expect(error).toBeNull()
    expect(db.tables[PLAN][1]).toMatchObject({
      id: planId,
      plan_name: 'Strength Plan',
      user_id: 'user-1',
    })
    expect(await shownPlan(planId ?? '')).toEqual([['Day 1', ['squat']]])
  })

  it('leaves no half-made plan behind when creating fails', async () => {
    db.failOn.add(`insert ${EXERCISE}`)

    expect((await createPlan()).error).toBe(`insert ${EXERCISE} failed`)
    expect(db.tables[PLAN]).toHaveLength(1)
  })

  it('replaces the sessions and exercises when editing', async () => {
    const result = await saveEdit([
      session('s2', 'Day 2', ['row', 'curl']),
      session('new', 'Day 3', ['bench']),
    ])

    expect(result).toEqual({ planId: 'plan-1', error: null })
    expect(db.tables[PLAN][0].plan_name).toBe('New name')
    expect(await shownPlan()).toEqual([
      ['Day 2', ['row', 'curl']],
      ['Day 3', ['bench']],
    ])
    expect(db.tables[EXERCISE]).toHaveLength(3)
  })

  it('does not touch other plans', async () => {
    db.tables[SESSION].push({ id: 'other', plan_id: 'plan-2', position: 0 })

    await saveEdit([session('s1', 'Day 1', ['bench'])])

    expect(db.tables[SESSION]).toContainEqual(
      expect.objectContaining({ id: 'other' }),
    )
  })

  it.each([`select ${SESSION}`, `insert ${SESSION}`, `insert ${EXERCISE}`])(
    'keeps the saved plan when "%s" fails',
    async (request) => {
      db.failOn.add(request)

      const result = await saveEdit([session('s1', 'Day 1', ['bench'])])

      db.failOn.clear()
      expect(result.error).toBe(`${request} failed`)
      expect(await shownPlan()).toEqual([
        ['Day 1', ['squat']],
        ['Day 2', ['row']],
      ])
    },
  )

  it('can be saved again after the connection drops part way', async () => {
    const edited = [session('s1', 'Day 1', ['bench'])]
    db.failOn.add(`insert ${EXERCISE}`).add(`delete ${SESSION}`)
    await saveEdit(edited)
    expect(await shownPlan()).toEqual(
      expect.arrayContaining([
        ['Day 1', ['squat']],
        ['Day 2', ['row']],
      ]),
    )

    db.failOn.clear()
    expect((await saveEdit(edited)).error).toBeNull()
    expect(await shownPlan()).toEqual([['Day 1', ['bench']]])
  })
})
