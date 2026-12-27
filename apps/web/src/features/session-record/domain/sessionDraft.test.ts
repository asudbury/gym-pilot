import { describe, expect, it } from 'vitest'
import {
  clearSessionDraft,
  getSessionDraftKey,
  hasDraftContent,
  readSessionDraft,
  writeSessionDraft,
  type SessionDraftFields,
} from './sessionDraft'

function createStorage() {
  const values = new Map<string, string>()
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value)
    },
    removeItem: (key: string) => {
      values.delete(key)
    },
  }
}

const EMPTY: SessionDraftFields = {
  name: '',
  startAt: '2026-01-01T10:00',
  duration: undefined,
  activeKwh: '',
  notes: '',
  rating: null,
  workoutItems: [],
}

describe('hasDraftContent', () => {
  it('ignores the automatic start time', () => {
    expect(hasDraftContent(EMPTY)).toBe(false)
  })

  it('counts any field the user filled in', () => {
    expect(hasDraftContent({ ...EMPTY, notes: 'Felt good' })).toBe(true)
    expect(hasDraftContent({ ...EMPTY, rating: 4 })).toBe(true)
    expect(hasDraftContent({ ...EMPTY, workoutItems: [{ id: 'x' }] })).toBe(
      true,
    )
  })
})

describe('session drafts in storage', () => {
  const key = getSessionDraftKey('user-1', 'solo')

  it('uses a separate key per user and session type', () => {
    expect(key).not.toBe(getSessionDraftKey('user-1', 'personal_training'))
    expect(key).not.toBe(getSessionDraftKey('user-2', 'solo'))
  })

  it('round-trips a draft with its save time', () => {
    const storage = createStorage()
    const fields = { ...EMPTY, name: 'Legs', duration: 45, rating: 3 }

    writeSessionDraft(storage, key, fields, new Date('2026-01-01T11:00:00Z'))

    expect(readSessionDraft(storage, key)).toEqual({
      ...fields,
      savedAt: '2026-01-01T11:00:00.000Z',
    })
  })

  it('removes the draft once it is empty, or when cleared', () => {
    const storage = createStorage()
    writeSessionDraft(storage, key, { ...EMPTY, name: 'Legs' })
    writeSessionDraft(storage, key, EMPTY)
    expect(readSessionDraft(storage, key)).toBeNull()

    writeSessionDraft(storage, key, { ...EMPTY, name: 'Legs' })
    clearSessionDraft(storage, key)
    expect(readSessionDraft(storage, key)).toBeNull()
  })

  it('ignores damaged data', () => {
    const storage = createStorage()
    storage.setItem(key, '{not json')
    expect(readSessionDraft(storage, key)).toBeNull()
    storage.setItem(key, JSON.stringify({ name: 'only a name' }))
    expect(readSessionDraft(storage, key)).toBeNull()
  })
})
