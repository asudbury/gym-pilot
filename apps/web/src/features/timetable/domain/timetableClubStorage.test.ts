import { describe, expect, it, vi } from 'vitest'
import {
  isValidTimetableClubId,
  readStoredTimetableClubId,
  resolveInitialTimetableClubId,
  writeStoredTimetableClubId,
} from './timetableClubStorage'

const KEY = 'gym-pilot:timetable-club'

describe('timetableClubStorage', () => {
  it('accepts only digit club ids', () => {
    expect(isValidTimetableClubId('123')).toBe(true)
    expect(isValidTimetableClubId(' 42 ')).toBe(true)
    expect(isValidTimetableClubId('Fulham')).toBe(false)
    expect(isValidTimetableClubId('')).toBe(false)
    expect(isValidTimetableClubId(null)).toBe(false)
  })

  it('reads a stored club id', () => {
    const storage = { getItem: vi.fn().mockReturnValue(' 418 ') }
    expect(readStoredTimetableClubId(storage, KEY)).toBe('418')
    expect(storage.getItem).toHaveBeenCalledWith(KEY)
  })

  it('ignores invalid, missing or unreadable values', () => {
    expect(
      readStoredTimetableClubId({ getItem: () => 'not-a-club' }, KEY),
    ).toBe('')
    expect(readStoredTimetableClubId({ getItem: () => null }, KEY)).toBe('')
    expect(readStoredTimetableClubId(null, KEY)).toBe('')
    expect(
      readStoredTimetableClubId(
        {
          getItem: () => {
            throw new Error('blocked')
          },
        },
        KEY,
      ),
    ).toBe('')
  })

  it('writes the club id and ignores storage errors', () => {
    const storage = { setItem: vi.fn() }
    writeStoredTimetableClubId(storage, KEY, ' 418 ')
    expect(storage.setItem).toHaveBeenCalledWith(KEY, '418')

    expect(() =>
      writeStoredTimetableClubId(
        {
          setItem: () => {
            throw new Error('full')
          },
        },
        KEY,
        '1',
      ),
    ).not.toThrow()
  })

  it('prefers the profile club over the one stored on the device', () => {
    expect(resolveInitialTimetableClubId('100', '200')).toBe('100')
    expect(resolveInitialTimetableClubId(' ', '200')).toBe('200')
    expect(resolveInitialTimetableClubId(null, '')).toBe('')
  })
})
