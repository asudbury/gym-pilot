import type { WorkoutHistoryItem } from '@gym-pilot/shared'
import { describe, expect, it } from 'vitest'
import {
  applyLastPerformance,
  buildLastPerformanceLookup,
  describePerformance,
  getExerciseKey,
} from './lastPerformance'

function item(overrides: Partial<WorkoutHistoryItem>): WorkoutHistoryItem {
  return {
    id: 'item',
    session_id: 'session',
    exercise_id: null,
    exercise_name: null,
    sets: null,
    reps: null,
    weight: null,
    duration_minutes: null,
    distance_km: null,
    created_at: '2026-01-01T10:00:00Z',
    ...overrides,
  }
}

describe('getExerciseKey', () => {
  it('prefers the exercise id, else the name ignoring case', () => {
    expect(getExerciseKey({ exercise_id: 'squat', exercise_name: 'X' })).toBe(
      'squat',
    )
    expect(getExerciseKey({ exercise_name: '  Bench Press ' })).toBe(
      'bench press',
    )
    expect(getExerciseKey({})).toBe('')
  })
})

describe('buildLastPerformanceLookup', () => {
  it('keeps the most recent session with numbers for each exercise', () => {
    const lookup = buildLastPerformanceLookup(
      [
        item({ session_id: 'old', exercise_id: 'squat', weight: '40' }),
        item({ session_id: 'new', exercise_id: 'squat', weight: '50' }),
        item({ session_id: 'newest', exercise_id: 'squat' }),
      ],
      [
        {
          id: 'old',
          session_id: null,
          start_at: '2026-01-01T10:00:00Z',
          status: null,
          attendance_type: null,
        },
        {
          id: 'new-row',
          session_id: 'new',
          start_at: '2026-02-01T10:00:00Z',
          status: null,
          attendance_type: null,
        },
        {
          id: 'newest',
          session_id: null,
          start_at: '2026-03-01T10:00:00Z',
          status: null,
          attendance_type: null,
        },
      ],
    )

    expect(lookup.get('squat')).toEqual({
      date: '2026-02-01T10:00:00Z',
      values: { weight: '50' },
    })
  })

  it('falls back to the row date when the session is unknown', () => {
    const lookup = buildLastPerformanceLookup(
      [item({ exercise_name: 'Row', distance_km: '2' })],
      [],
    )

    expect(lookup.get('row')?.date).toBe('2026-01-01T10:00:00Z')
  })
})

describe('describePerformance', () => {
  it('summarises strength and cardio numbers', () => {
    expect(describePerformance({ sets: '3', reps: '10', weight: '40' })).toBe(
      '3 × 10 @ 40 kg',
    )
    expect(describePerformance({ weight: '20 lb' })).toBe('20 lb')
    expect(
      describePerformance({ duration_minutes: '20', distance_km: '5' }),
    ).toBe('20 min · 5 km')
  })
})

describe('applyLastPerformance', () => {
  it('fills only the fields that are still empty', () => {
    expect(
      applyLastPerformance(
        { sets: '4', reps: '' },
        { sets: '3', reps: '10', weight: '40' },
      ),
    ).toEqual({ reps: '10', weight: '40' })
  })
})
