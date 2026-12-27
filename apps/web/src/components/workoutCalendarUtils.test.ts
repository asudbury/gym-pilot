import { describe, expect, it } from 'vitest'
import {
  buildDailyWorkoutSummary,
  filterWorkoutsInMonth,
  filterWorkoutsOnDay,
  NO_LINK_SESSION_ID,
  resolveWorkoutLinkState,
  toLocalDateKey,
} from './workoutCalendarUtils'

describe('resolveWorkoutLinkState', () => {
  it('treats null as unassigned and the no-link sentinel as explicit no-link', () => {
    expect(resolveWorkoutLinkState(null)).toBe('unassigned')
    expect(resolveWorkoutLinkState(NO_LINK_SESSION_ID)).toBe('no-link')
    expect(resolveWorkoutLinkState('0')).toBe('no-link')
    expect(resolveWorkoutLinkState('session-123')).toBe('linked')
  })
})

describe('toLocalDateKey', () => {
  it('uses the local date, not the UTC one', () => {
    expect(toLocalDateKey(new Date(2026, 6, 1, 0, 30))).toBe('2026-07-01')
  })
})

describe('buildDailyWorkoutSummary', () => {
  const at = (hour: number, day = 1) =>
    new Date(2026, 6, day, hour).toISOString()

  it('counts workouts per local day, including just after midnight', () => {
    const summary = buildDailyWorkoutSummary([
      { start_date: at(0), session_id: 'a' },
      { start_date: at(23), session_id: 'b' },
      { start_date: at(9, 2), session_id: 'c' },
      { start_date: 'not a date', session_id: 'd' },
    ])

    expect(Object.fromEntries(summary)).toEqual({
      '2026-07-01': { count: 2, linkState: 'linked' },
      '2026-07-02': { count: 1, linkState: 'linked' },
    })
  })

  it('shows the state needing most attention for the day', () => {
    const day = (ids: Array<string | null>) =>
      buildDailyWorkoutSummary(
        ids.map((session_id) => ({ start_date: at(9), session_id })),
      ).get('2026-07-01')?.linkState

    expect(day(['a', null])).toBe('unassigned')
    expect(day([null, NO_LINK_SESSION_ID, 'a'])).toBe('no-link')
    expect(day(['a', 'b'])).toBe('linked')
  })
})

describe('filterWorkoutsInMonth', () => {
  it('includes the whole last day of the month', () => {
    const workouts = [
      { id: 'first', start_date: new Date(2026, 6, 1, 0, 0).toISOString() },
      { id: 'last', start_date: new Date(2026, 6, 31, 21, 0).toISOString() },
      { id: 'next', start_date: new Date(2026, 7, 1, 0, 0).toISOString() },
    ]

    expect(
      filterWorkoutsInMonth(workouts, new Date(2026, 6, 15)).map((w) => w.id),
    ).toEqual(['first', 'last'])
  })
})

describe('filterWorkoutsOnDay', () => {
  it('matches the local day', () => {
    const workouts = [
      { id: 'early', start_date: new Date(2026, 6, 1, 0, 30).toISOString() },
      { id: 'other', start_date: new Date(2026, 6, 2, 0, 30).toISOString() },
    ]

    expect(
      filterWorkoutsOnDay(workouts, new Date(2026, 6, 1)).map((w) => w.id),
    ).toEqual(['early'])
  })
})
