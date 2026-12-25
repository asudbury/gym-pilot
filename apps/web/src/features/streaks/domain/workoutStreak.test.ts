import type { WorkoutHistorySession } from '@gym-pilot/shared'
import { describe, expect, it } from 'vitest'
import { calculateWorkoutStreak, collectTrainingDates } from './workoutStreak'

// A Wednesday
const now = new Date(2026, 5, 24, 12)
const day = (month: number, date: number, hour = 12) =>
  new Date(2026, month - 1, date, hour)

describe('calculateWorkoutStreak', () => {
  it('returns zeros with no workouts', () => {
    expect(calculateWorkoutStreak([], now)).toEqual({
      currentWeeks: 0,
      bestWeeks: 0,
      sessionsThisWeek: 0,
    })
  })

  it('counts consecutive weeks and this week’s workouts', () => {
    expect(
      calculateWorkoutStreak(
        [day(6, 22), day(6, 23), day(6, 17), day(6, 10)],
        now,
      ),
    ).toEqual({ currentWeeks: 3, bestWeeks: 3, sessionsThisWeek: 2 })
  })

  it('keeps the streak while this week is still in progress', () => {
    expect(calculateWorkoutStreak([day(6, 17), day(6, 10)], now)).toMatchObject(
      { currentWeeks: 2, sessionsThisWeek: 0 },
    )
  })

  it('ends the streak after a full missed week but keeps the best', () => {
    expect(
      calculateWorkoutStreak([day(6, 10), day(6, 3), day(5, 27)], now),
    ).toMatchObject({ currentWeeks: 0, bestWeeks: 3 })
  })

  it('starts weeks on Monday', () => {
    expect(
      calculateWorkoutStreak([day(6, 21, 23), day(6, 22, 0)], now),
    ).toEqual({ currentWeeks: 2, bestWeeks: 2, sessionsThisWeek: 1 })
  })

  it('carries a streak across new year', () => {
    expect(
      calculateWorkoutStreak(
        [new Date(2025, 11, 24, 12), new Date(2025, 11, 31, 12)],
        new Date(2026, 0, 7, 12),
      ).currentWeeks,
    ).toBe(2)
  })
})

describe('collectTrainingDates', () => {
  const session = (
    overrides: Partial<WorkoutHistorySession> = {},
  ): WorkoutHistorySession => ({
    id: 's1',
    session_id: 's1',
    start_at: day(6, 22).toISOString(),
    status: null,
    attendance_type: null,
    ...overrides,
  })

  it('skips sessions that were taught, missed or are in the future', () => {
    expect(
      collectTrainingDates(
        [
          session(),
          session({ attendance_type: 'taught' }),
          session({ status: 'no_show' }),
          session({ start_at: day(6, 25).toISOString() }),
        ],
        [],
        now,
      ),
    ).toHaveLength(1)
  })

  it('does not double count imports linked to a session', () => {
    const start_date = day(6, 22).toISOString()
    expect(
      collectTrainingDates(
        [session()],
        [
          { session_id: 's1', start_date },
          { session_id: null, start_date },
        ],
        now,
      ),
    ).toHaveLength(2)
  })
})
