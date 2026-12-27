import type { UserSession } from '@gym-pilot/shared'
import { describe, expect, it } from 'vitest'
import {
  EMPTY_SESSION_FILTERS,
  filterSessionEntries,
  groupExerciseNamesBySession,
  hasActiveFilters,
} from './sessionFilters'

function session(overrides: Partial<UserSession>): UserSession {
  return {
    id: 'row',
    session_id: null,
    session_type: 'solo',
    start_at: '2026-03-10T12:00:00Z',
    class_name: null,
    trainer_name: null,
    notes: null,
    attendance_type: null,
    ...overrides,
  } as UserSession
}

const entries = [
  session({
    id: 'legs',
    class_name: 'Leg day',
    start_at: '2026-03-01T12:00:00Z',
  }),
  session({
    id: 'pt',
    session_id: 'pt-session',
    session_type: 'personal_training',
    trainer_name: 'Sam',
    start_at: '2026-03-05T12:00:00Z',
  }),
  session({
    id: 'spin',
    session_type: 'class',
    class_name: 'Spin',
    notes: 'Hard climb',
    start_at: '2026-03-09T12:00:00Z',
  }),
]

const ids = (list: UserSession[]) => list.map((entry) => entry.id)

describe('filterSessionEntries', () => {
  it('returns everything with no filters', () => {
    expect(ids(filterSessionEntries(entries, EMPTY_SESSION_FILTERS))).toEqual([
      'legs',
      'pt',
      'spin',
    ])
  })

  it('filters by type', () => {
    expect(
      ids(
        filterSessionEntries(entries, {
          ...EMPTY_SESSION_FILTERS,
          type: 'class',
        }),
      ),
    ).toEqual(['spin'])
  })

  it('filters by an inclusive date range', () => {
    expect(
      ids(
        filterSessionEntries(entries, {
          ...EMPTY_SESSION_FILTERS,
          from: '2026-03-05',
          to: '2026-03-09',
        }),
      ),
    ).toEqual(['pt', 'spin'])
  })

  it('searches names, instructors, notes and exercises, ignoring case', () => {
    const search = (query: string) =>
      ids(
        filterSessionEntries(
          entries,
          { ...EMPTY_SESSION_FILTERS, query },
          groupExerciseNamesBySession([
            { session_id: 'pt-session', exercise_name: 'Deadlift' },
            { session_id: 'legs', exercise_name: 'Squat' },
          ]),
        ),
      )

    expect(search('leg')).toEqual(['legs'])
    expect(search('sam')).toEqual(['pt'])
    expect(search('CLIMB')).toEqual(['spin'])
    expect(search('deadlift')).toEqual(['pt'])
    expect(search('squat leg')).toEqual(['legs'])
    expect(search('squat spin')).toEqual([])
  })
})

describe('hasActiveFilters', () => {
  it('is false only for the empty filters', () => {
    expect(hasActiveFilters(EMPTY_SESSION_FILTERS)).toBe(false)
    expect(hasActiveFilters({ ...EMPTY_SESSION_FILTERS, query: ' x ' })).toBe(
      true,
    )
  })
})
