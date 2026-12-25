import type {
  WorkoutHistoryItem,
  WorkoutHistorySession,
} from '@gym-pilot/shared'
import { describe, expect, it } from 'vitest'
import {
  buildExerciseProgress,
  estimateOneRepMax,
  formatMetricValue,
  parseDistanceKm,
  parseReps,
  parseWeightKg,
} from './personalBests'

const now = new Date('2026-06-30T12:00:00Z')

const makeItem = (
  overrides: Partial<WorkoutHistoryItem> = {},
): WorkoutHistoryItem => ({
  id: 'item',
  session_id: 's1',
  exercise_id: 'squat',
  exercise_name: 'Squat',
  sets: null,
  reps: null,
  weight: null,
  duration_minutes: null,
  distance_km: null,
  created_at: '2026-06-01T12:00:00Z',
  ...overrides,
})

const makeSession = (
  id: string,
  start_at: string,
  overrides: Partial<WorkoutHistorySession> = {},
): WorkoutHistorySession => ({
  id,
  session_id: id,
  start_at,
  status: null,
  attendance_type: null,
  ...overrides,
})

const sessions = [
  makeSession('s1', '2026-06-01T12:00:00Z'),
  makeSession('s2', '2026-06-08T12:00:00Z'),
  makeSession('s3', '2026-06-15T12:00:00Z'),
]

describe('free-text parsing', () => {
  it.each([
    ['60', 60],
    ['62.5kg', 62.5],
    ['62,5', 62.5],
    ['60/70/80', 80],
    ['60,70,80', 80],
    ['3x10 60kg', 60],
    ['bodyweight', null],
    ['0', null],
    ['', null],
    [null, null],
  ])('reads weight %j as %j', (value, expected) => {
    expect(parseWeightKg(value)).toBe(expected)
  })

  it('converts pounds to kg', () => {
    expect(parseWeightKg('100 lbs')).toBeCloseTo(45.36, 2)
  })

  it('reads the lowest number of reps', () => {
    expect(parseReps('8-12')).toBe(8)
    expect(parseReps('AMRAP')).toBeNull()
  })

  it.each([
    ['5', 5],
    ['5km', 5],
    ['500m', 0.5],
  ])('reads distance %j as %j km', (value, expected) => {
    expect(parseDistanceKm(value)).toBe(expected)
  })

  it('converts miles to km', () => {
    expect(parseDistanceKm('1 mile')).toBeCloseTo(1.609, 3)
  })
})

describe('estimateOneRepMax', () => {
  it('uses the Epley formula, and the weight itself for a single', () => {
    expect(estimateOneRepMax(100, 1)).toBe(100)
    expect(estimateOneRepMax(90, 10)).toBe(120)
  })

  it('gives no estimate for missing or high reps', () => {
    expect(estimateOneRepMax(100, null)).toBeNull()
    expect(estimateOneRepMax(100, 13)).toBeNull()
  })
})

describe('buildExerciseProgress', () => {
  it('finds the heaviest lift and best estimate separately', () => {
    const [squat] = buildExerciseProgress(
      [
        makeItem({ session_id: 's3', weight: '100', reps: '1' }),
        makeItem({ session_id: 's1', weight: '80', reps: '5' }),
        makeItem({ session_id: 's2', weight: '90', reps: '10' }),
      ],
      sessions,
      now,
    )

    expect(squat.best).toMatchObject({ value: 100, reps: 1 })
    expect(squat.estimatedOneRepMax).toMatchObject({ value: 120, reps: 10 })
    expect(squat.points).toEqual([
      { date: '2026-06-01', value: 80 },
      { date: '2026-06-08', value: 90 },
      { date: '2026-06-15', value: 100 },
    ])
  })

  it('keeps the date a best was first set, and one point per day', () => {
    const [squat] = buildExerciseProgress(
      [
        makeItem({ session_id: 's2', weight: '80' }),
        makeItem({ session_id: 's1', weight: '80' }),
        makeItem({ session_id: 's1', weight: '70' }),
      ],
      sessions,
      now,
    )

    expect(squat.best.date).toBe('2026-06-01T12:00:00Z')
    expect(squat.points).toHaveLength(2)
  })

  it('picks a metric that suits the exercise', () => {
    const progress = buildExerciseProgress(
      [
        makeItem({
          exercise_id: 'run',
          exercise_name: 'Run',
          distance_km: '5',
          duration_minutes: '30',
        }),
        makeItem({
          exercise_id: 'pull-up',
          exercise_name: 'Pull Up',
          reps: '12',
        }),
        makeItem({ exercise_id: 'empty', exercise_name: 'Empty' }),
      ],
      sessions,
      now,
    )

    expect(progress.map(({ name, metric }) => [name, metric])).toEqual([
      ['Pull Up', 'reps'],
      ['Run', 'distance'],
    ])
  })

  it('ignores cancelled, taught and future sessions', () => {
    expect(
      buildExerciseProgress(
        ['a', 'b', 'c'].map((session_id) =>
          makeItem({ session_id, weight: '200' }),
        ),
        [
          makeSession('a', '2026-06-01T12:00:00Z', { status: 'cancelled' }),
          makeSession('b', '2026-06-01T12:00:00Z', {
            attendance_type: 'taught',
          }),
          makeSession('c', '2026-07-01T12:00:00Z'),
        ],
        now,
      ),
    ).toEqual([])
  })
})

it('formats values with their unit', () => {
  expect(formatMetricValue(45.359, 'weight')).toBe('45.4 kg')
  expect(formatMetricValue(5, 'distance')).toBe('5 km')
  expect(formatMetricValue(1, 'reps')).toBe('1 rep')
})
