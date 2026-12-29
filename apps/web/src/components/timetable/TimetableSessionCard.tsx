import type { ReactNode } from 'react'
import {
  buildTimetableCalendarEvent,
  getCalendarFileName,
  openCalendarEvent,
  REMINDER_MINUTES,
} from '../../features/timetable/domain/calendarEvent'
import {
  formatTimetableAvailability,
  formatTimetableDateLabel,
  formatTimetableTimeLabel,
  isPastTimetableSession,
  type TimetableAttendanceAction,
  type TimetableSession,
} from '../../features/timetable/domain/timetableView'
import { Button } from '../ui/Button'

type TimetableSessionCardProps = {
  session: TimetableSession
  /** Show the date line. Off when the list is already grouped by day. */
  showDay: boolean
  attendanceAction: TimetableAttendanceAction
  isRecorded: boolean
  onRecord: (session: TimetableSession) => void
  /** The club's name, used as the calendar event's location. */
  location?: string | null
}

const statusBadgeClasses: Record<string, string> = {
  Available: 'bg-emerald-100 text-emerald-700',
  Waitlist: 'bg-amber-100 text-amber-700',
}

/** One labelled detail of a timetable session. */
function DetailRow({
  label,
  children,
}: Readonly<{
  label: string
  children: ReactNode
}>) {
  return (
    <p>
      <span className="font-medium text-slate-700 dark:text-slate-200">
        {label}:
      </span>{' '}
      {children}
    </p>
  )
}

/** One class or PT session in the timetable, with its record button. */
export function TimetableSessionCard({
  session,
  showDay,
  attendanceAction,
  isRecorded,
  onRecord,
  location = null,
}: Readonly<TimetableSessionCardProps>) {
  const isPast = isPastTimetableSession(session)
  const calendarEvent = isPast
    ? null
    : buildTimetableCalendarEvent(session, location)

  return (
    <article
      className={`rounded-2xl border p-4 shadow-sm ${isPast ? 'border-slate-300 bg-slate-100/70 dark:border-slate-700 dark:bg-slate-800/60' : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-950'}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-slate-900">
            {session.className ?? 'PT Session'}
          </p>
          <p className="text-sm text-slate-600">{session.room ?? 'Room TBD'}</p>
        </div>
        <div className="flex flex-col items-end gap-1">
          {isPast ? (
            <span className="rounded-full bg-slate-200 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              Ended
            </span>
          ) : (
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusBadgeClasses[session.status ?? ''] ?? 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'}`}
            >
              {session.status ?? 'Unknown'}
            </span>
          )}
        </div>
      </div>
      <div className="mt-3 space-y-1 text-sm text-slate-600 dark:text-slate-400">
        {showDay ? (
          <DetailRow label="Day">
            {formatTimetableDateLabel(session.startTime)}
          </DetailRow>
        ) : null}
        <DetailRow label="Time">
          {formatTimetableTimeLabel(session.startTime)} –{' '}
          {formatTimetableTimeLabel(session.endTime)}
        </DetailRow>
        <DetailRow label="Instructor">
          {session.instructorName ?? session.instructorId ?? 'TBC'}
        </DetailRow>
        <DetailRow label="Availability">
          {formatTimetableAvailability(session)}
        </DetailRow>
        {typeof session.waitlistCount === 'number' &&
        session.waitlistCount > 0 ? (
          <DetailRow label="Waitlist">{session.waitlistCount}</DetailRow>
        ) : null}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {attendanceAction.canShow ? (
          <Button
            tone="emerald"
            onClick={() => onRecord(session)}
            disabled={isRecorded}
            className="shadow-sm hover:shadow-md disabled:cursor-not-allowed disabled:border-emerald-300 disabled:bg-emerald-300 disabled:text-emerald-950"
          >
            {isRecorded
              ? attendanceAction.completedLabel
              : attendanceAction.label}
          </Button>
        ) : null}
        {calendarEvent ? (
          <Button
            tone="chip"
            title={`Adds the class to your calendar with a reminder ${REMINDER_MINUTES} minutes before`}
            onClick={() =>
              openCalendarEvent(getCalendarFileName(session), calendarEvent)
            }
          >
            Add to calendar
          </Button>
        ) : null}
      </div>
    </article>
  )
}
