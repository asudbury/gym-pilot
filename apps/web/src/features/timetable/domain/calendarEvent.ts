import type { TimetableSession } from './timetableView'

/** Used when the timetable gives no end time. */
const DEFAULT_LENGTH_MINUTES = 60
/** How long before a class its calendar reminder goes off. */
export const REMINDER_MINUTES = 30

/** Reads a date, or null when it is missing or invalid. */
function parseDate(value: string | null | undefined): Date | null {
  if (!value) {
    return null
  }
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

/** 2026-03-01T09:30:00.000Z -> 20260301T093000Z */
function toIcsDate(date: Date): string {
  return date
    .toISOString()
    .replaceAll(/[-:]/g, '')
    .replace(/\.\d{3}/, '')
}

/** Escapes text for an iCalendar property value (RFC 5545, 3.3.11). */
function escapeText(value: string): string {
  return value
    .replaceAll('\\', '\\\\')
    .replaceAll(';', String.raw`\;`)
    .replaceAll(',', String.raw`\,`)
    .replaceAll(/\r?\n/g, String.raw`\n`)
}

/**
 * Builds a calendar file for one class, with a reminder before it starts.
 * Returns null when the session has no usable start time.
 */
export function buildTimetableCalendarEvent(
  session: TimetableSession,
  location: string | null,
  now = new Date(),
): string | null {
  const start = parseDate(session.startTime)
  if (!start) {
    return null
  }

  const parsedEnd = parseDate(session.endTime)
  const end =
    parsedEnd && parsedEnd > start
      ? parsedEnd
      : new Date(start.getTime() + DEFAULT_LENGTH_MINUTES * 60_000)
  const title = session.className?.trim() || 'Gym session'
  const details = [
    session.instructorName ? `Instructor: ${session.instructorName}` : null,
    session.room ? `Room: ${session.room}` : null,
  ].filter((line): line is string => line !== null)
  const place = [session.room, location].filter(Boolean).join(', ')
  const uid = `${session.id ?? toIcsDate(start)}-${session.classId ?? 'class'}@gym-pilot`

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Gym-Pilot//Timetable//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${escapeText(uid)}`,
    `DTSTAMP:${toIcsDate(now)}`,
    `DTSTART:${toIcsDate(start)}`,
    `DTEND:${toIcsDate(end)}`,
    `SUMMARY:${escapeText(title)}`,
    ...(place ? [`LOCATION:${escapeText(place)}`] : []),
    ...(details.length > 0
      ? [`DESCRIPTION:${escapeText(details.join('\n'))}`]
      : []),
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeText(title)}`,
    `TRIGGER:-PT${REMINDER_MINUTES}M`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ]

  return `${lines.join('\r\n')}\r\n`
}

/** A file name such as "spin-2026-03-01.ics". */
export function getCalendarFileName(session: TimetableSession): string {
  const slug =
    (session.className ?? 'class')
      .toLowerCase()
      .replaceAll(/[^a-z0-9]+/g, '-')
      .replaceAll(/(^-|-$)/g, '') || 'class'
  const day = parseDate(session.startTime)?.toISOString().slice(0, 10)
  return day ? `${slug}-${day}.ics` : `${slug}.ics`
}

/**
 * Hands the event to the device. Phones open it in their calendar app;
 * desktops download it for the calendar app to open.
 */
export function openCalendarEvent(fileName: string, content: string): void {
  const url = URL.createObjectURL(
    new Blob([content], { type: 'text/calendar;charset=utf-8' }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  globalThis.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
