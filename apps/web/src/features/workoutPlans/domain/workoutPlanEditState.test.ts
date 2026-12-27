import { describe, expect, it } from 'vitest'
import {
  addTemplateExercises,
  createPlanSession,
  validatePlanForSave,
  resolveRemovedSessionState,
  resolveReorderedSessionState,
} from './workoutPlanEditState'

type Session = {
  id: string
  name: string
}

const sessions: Session[] = [
  { id: 's1', name: 'Session 1' },
  { id: 's2', name: 'Session 2' },
  { id: 's3', name: 'Session 3' },
]

describe('resolveRemovedSessionState', () => {
  it('moves active index back when removing an earlier session', () => {
    const result = resolveRemovedSessionState(sessions, 2, 1)

    expect(result.sessions.map((session) => session.id)).toEqual(['s1', 's3'])
    expect(result.activeSessionIndex).toBe(1)
  })

  it('keeps active index when removing a later session', () => {
    const result = resolveRemovedSessionState(sessions, 0, 2)

    expect(result.sessions.map((session) => session.id)).toEqual(['s1', 's2'])
    expect(result.activeSessionIndex).toBe(0)
  })
})

describe('resolveReorderedSessionState', () => {
  it('updates active index when active session is moved down', () => {
    const result = resolveReorderedSessionState(sessions, 0, 0, 'down')

    expect(result.sessions.map((session) => session.id)).toEqual([
      's2',
      's1',
      's3',
    ])
    expect(result.activeSessionIndex).toBe(1)
    expect(result.movedSessionId).toBe('s1')
  })

  it('updates active index when another session moves over active session', () => {
    const result = resolveReorderedSessionState(sessions, 1, 0, 'down')

    expect(result.sessions.map((session) => session.id)).toEqual([
      's2',
      's1',
      's3',
    ])
    expect(result.activeSessionIndex).toBe(0)
    expect(result.movedSessionId).toBe('s1')
  })
})

describe('createPlanSession', () => {
  it('creates an empty, unsaved session', () => {
    expect(createPlanSession('s1', 'Session 1')).toMatchObject({
      id: 's1',
      name: 'Session 1',
      plan_id: '',
      planItems: [],
    })
  })
})

describe('addTemplateExercises', () => {
  it('appends exercises after the existing ones', () => {
    let nextId = 0
    const session = addTemplateExercises(
      createPlanSession('s1', 'Legs'),
      [{ exercise_id: 'squat', exercise_name: 'Squat' }],
      () => `id-${nextId++}`,
    )
    const updated = addTemplateExercises(
      session,
      [{ exercise_id: 'lunge' }],
      () => `id-${nextId++}`,
    )

    expect(
      updated.planItems.map(
        ({ id, exercise_id, exercise_name, position, session_id }) => ({
          id,
          exercise_id,
          exercise_name,
          position,
          session_id,
        }),
      ),
    ).toEqual([
      {
        id: 'id-0',
        exercise_id: 'squat',
        exercise_name: 'Squat',
        position: 0,
        session_id: 's1',
      },
      {
        id: 'id-1',
        exercise_id: 'lunge',
        exercise_name: '',
        position: 1,
        session_id: 's1',
      },
    ])
  })
})

describe('validatePlanForSave', () => {
  const withExercise = addTemplateExercises(createPlanSession('s1', 'Legs'), [
    { exercise_id: 'squat' },
  ])

  it('requires a plan name', () => {
    expect(validatePlanForSave('  ', [withExercise])).toBe(
      'Plan name is required.',
    )
  })

  it('requires every session to have a name', () => {
    expect(
      validatePlanForSave('Plan', [withExercise, createPlanSession('s2', ' ')]),
    ).toBe('All session names must be provided.')
  })

  it('requires at least one exercise', () => {
    expect(validatePlanForSave('Plan', [createPlanSession('s1', 'Legs')])).toBe(
      'Plan must contain at least one exercise across all sessions.',
    )
  })

  it('accepts a named plan with an exercise and multi-word session names', () => {
    expect(
      validatePlanForSave('Plan', [{ ...withExercise, name: 'Leg day ' }]),
    ).toBeNull()
  })
})
