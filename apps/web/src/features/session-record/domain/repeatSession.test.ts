import type { UserSession, UserSessionWorkoutItem } from '@gym-pilot/shared'
import { describe, expect, it } from 'vitest'
import {
  buildRepeatedWorkoutItems,
  findLastRepeatableSession,
  getRepeatSessionLink,
} from './repeatSession'

function session(overrides: Partial<UserSession>): UserSession {
  return {
    id: 'row-1',
    session_type: 'solo',
    start_at: '2026-01-01T10:00:00Z',
    ...overrides,
  } as UserSession
}

describe('getRepeatSessionLink', () => {
  it('links solo and PT sessions to the record page', () => {
    expect(getRepeatSessionLink(session({ id: 'abc' }))).toBe(
      '/record-session?type=solo&repeat=abc',
    )
    expect(
      getRepeatSessionLink(
        session({ id: 'pt', session_type: 'personal_training' }),
      ),
    ).toBe('/record-session?type=personal_training&repeat=pt')
  })

  it('returns null for classes', () => {
    expect(getRepeatSessionLink(session({ session_type: 'class' }))).toBeNull()
  })
})

describe('findLastRepeatableSession', () => {
  it('picks the latest solo or PT session', () => {
    const latest = findLastRepeatableSession([
      session({ id: 'old', start_at: '2026-01-01T10:00:00Z' }),
      session({
        id: 'class',
        session_type: 'class',
        start_at: '2026-03-01T10:00:00Z',
      }),
      session({
        id: 'new',
        session_type: 'personal_training',
        start_at: '2026-02-01T10:00:00Z',
      }),
    ])

    expect(latest?.id).toBe('new')
  })

  it('returns null when there is nothing to repeat', () => {
    expect(findLastRepeatableSession([])).toBeNull()
  })
})

describe('buildRepeatedWorkoutItems', () => {
  it('copies exercises in order with new ids and without session links', () => {
    let next = 0
    const items = buildRepeatedWorkoutItems(
      [
        {
          id: 'b',
          session_id: 's',
          user_id: 'u',
          item_index: 1,
          sort_order: 1,
          category: 'exercise',
          exercise_name: 'Row',
          weight: '30',
        },
        {
          id: 'a',
          session_id: 's',
          user_id: 'u',
          item_index: 0,
          sort_order: 0,
          category: 'exercise',
          exercise_name: 'Squat',
          sets: '3',
        },
      ] as unknown as UserSessionWorkoutItem[],
      () => `new-${next++}`,
    )

    expect(items.map((item) => item.exercise_name)).toEqual(['Squat', 'Row'])
    expect(items[0]).toMatchObject({ id: 'new-0', sets: '3', sort_order: 0 })
    expect(items[1]).toMatchObject({ id: 'new-1', weight: '30', sort_order: 1 })
    expect(items[0]).not.toHaveProperty('session_id')
    expect(items[0]).not.toHaveProperty('user_id')
  })
})
