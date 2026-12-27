import { describe, expect, it } from 'vitest'
import {
  buildTimetableCalendarEvent,
  getCalendarFileName,
} from './calendarEvent'

const NOW = new Date('2026-02-28T08:00:00Z')

describe('buildTimetableCalendarEvent', () => {
  it('builds an event with times, place, details and a reminder', () => {
    const ics = buildTimetableCalendarEvent(
      {
        id: 42,
        classId: 7,
        className: 'Spin, Express',
        room: 'Studio 1',
        instructorName: 'Sam',
        startTime: '2026-03-01T09:30:00Z',
        endTime: '2026-03-01T10:15:00Z',
      },
      'Virgin Active Bank',
      NOW,
    )

    expect(ics).not.toBeNull()
    const lines = ics!.split('\r\n')
    expect(lines).toContain('UID:42-7@gym-pilot')
    expect(lines).toContain('DTSTAMP:20260228T080000Z')
    expect(lines).toContain('DTSTART:20260301T093000Z')
    expect(lines).toContain('DTEND:20260301T101500Z')
    expect(lines).toContain(String.raw`SUMMARY:Spin\, Express`)
    expect(lines).toContain(String.raw`LOCATION:Studio 1\, Virgin Active Bank`)
    expect(lines).toContain(
      String.raw`DESCRIPTION:Instructor: Sam\nRoom: Studio 1`,
    )
    expect(lines).toContain('TRIGGER:-PT30M')
    expect(ics!.endsWith('END:VCALENDAR\r\n')).toBe(true)
  })

  it('assumes an hour when there is no end time', () => {
    const ics = buildTimetableCalendarEvent(
      { startTime: '2026-03-01T09:30:00Z' },
      null,
      NOW,
    )

    expect(ics).toContain('DTEND:20260301T103000Z')
    expect(ics).toContain('SUMMARY:Gym session')
    expect(ics).not.toContain('LOCATION:')
  })

  it('returns null without a usable start time', () => {
    expect(buildTimetableCalendarEvent({ startTime: null }, null)).toBeNull()
    expect(
      buildTimetableCalendarEvent({ startTime: 'not a date' }, null),
    ).toBeNull()
  })
})

describe('getCalendarFileName', () => {
  it('uses the class name and day', () => {
    expect(
      getCalendarFileName({
        className: 'Body Pump!',
        startTime: '2026-03-01T09:30:00Z',
      }),
    ).toBe('body-pump-2026-03-01.ics')
    expect(getCalendarFileName({})).toBe('class.ics')
  })
})
