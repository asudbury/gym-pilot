import { describe, expect, it } from 'vitest'
import {
  getTimetableAttendanceKey,
  resolveAttendanceInstructorName,
  resolveAttendanceSaveErrorMessage,
} from './attendanceState'

describe('getTimetableAttendanceKey', () => {
  it('uses the session id when present', () => {
    expect(getTimetableAttendanceKey({ id: 42, classId: 7 })).toBe('42')
  })

  it('falls back to class id and start time', () => {
    expect(
      getTimetableAttendanceKey({ classId: 7, startTime: '2026-01-01T09:00' }),
    ).toBe('7-2026-01-01T09:00')
  })

  it('marks missing parts as unknown', () => {
    expect(getTimetableAttendanceKey({})).toBe('unknown-unknown')
  })
})

describe('resolveAttendanceInstructorName', () => {
  it('prefers the instructor name', () => {
    expect(
      resolveAttendanceInstructorName({
        instructorName: 'Sam',
        instructorId: 3,
      }),
    ).toBe('Sam')
  })

  it('falls back to the instructor id as a string', () => {
    expect(resolveAttendanceInstructorName({ instructorId: 3 })).toBe('3')
  })

  it('returns null when neither is known', () => {
    expect(resolveAttendanceInstructorName({})).toBeNull()
  })
})

describe('resolveAttendanceSaveErrorMessage', () => {
  it('uses an Error message', () => {
    expect(resolveAttendanceSaveErrorMessage(new Error('boom'))).toBe('boom')
  })

  it('uses a message property on a plain object', () => {
    expect(resolveAttendanceSaveErrorMessage({ message: 'nope' })).toBe('nope')
  })

  it('explains row-level security rejections', () => {
    expect(
      resolveAttendanceSaveErrorMessage({
        message: 'new row violates row-level security policy for table',
      }),
    ).toMatch(/do not have permission/)
  })

  it('falls back when there is no message', () => {
    expect(resolveAttendanceSaveErrorMessage(null)).toBe(
      'Could not save session.',
    )
    expect(resolveAttendanceSaveErrorMessage('x', 'Oops')).toBe('Oops')
  })
})
