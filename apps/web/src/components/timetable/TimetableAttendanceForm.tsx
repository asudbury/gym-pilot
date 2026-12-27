import type { AttendanceFormState } from '../../features/timetable/domain/attendanceState'
import {
  formatTimetableAvailability,
  formatTimetableDateLabel,
  formatTimetableTimeLabel,
  type TimetableAttendanceAction,
  type TimetableSession,
} from '../../features/timetable/domain/timetableView'
import { RatingSelector } from '../RatingSelector'
import { Button } from '../ui/Button'
import { StatusMessageNotification } from '../ui/StatusMessageNotification'
import { DesktopOnly } from '../visibility/DeviceVisibility'

type TimetableAttendanceFormProps = {
  session: TimetableSession
  form: AttendanceFormState
  attendanceAction: TimetableAttendanceAction
  onChange: (patch: Partial<AttendanceFormState>) => void
  onSubmit: () => void
  onCancel: () => void
}

/** Session summary plus the form for recording attendance at it. */
export function TimetableAttendanceForm({
  session,
  form,
  attendanceAction,
  onChange,
  onSubmit,
  onCancel,
}: Readonly<TimetableAttendanceFormProps>) {
  const hasRoleChoice = attendanceAction.options.length > 1

  return (
    <div className="space-y-6">
      <div className="m-0 bg-gray-100 p-0 sm:m-4 sm:rounded-2xl sm:border sm:border-slate-200 sm:p-4 shadow-sm">
        <p className="text-sm font-semibold text-slate-900">
          {session.className ?? 'PT Session'}
        </p>
        <p className="text-sm text-slate-600">{session.room ?? 'Room TBD'}</p>
        <div className="mt-3 space-y-1 text-sm text-slate-600">
          <p>
            <span className="font-medium text-slate-700">Day:</span>{' '}
            {formatTimetableDateLabel(session.startTime)}
          </p>
          <p>
            <span className="font-medium text-slate-700">Time:</span>{' '}
            {formatTimetableTimeLabel(session.startTime)} –{' '}
            {formatTimetableTimeLabel(session.endTime)}
          </p>
          <p>
            <span className="font-medium text-slate-700">Instructor:</span>{' '}
            {session.instructorName ?? session.instructorId ?? 'TBC'}
          </p>
          <p>
            <span className="font-medium text-slate-700">Availability:</span>{' '}
            {formatTimetableAvailability(session)}
          </p>
        </div>
      </div>
      <div className="m-0 bg-white p-0 sm:m-4 sm:rounded-2xl sm:border sm:border-slate-200 sm:p-4 shadow-sm">
        <div className="space-y-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Record session
            </h3>
            <p className="text-sm text-slate-600">
              {hasRoleChoice
                ? 'Choose how this session should be recorded and add any notes.'
                : 'Record this session and add any notes.'}
            </p>
          </div>
          {hasRoleChoice ? (
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium text-slate-700">Role</span>
              <div className="flex flex-wrap gap-2">
                {attendanceAction.options.map((option) => (
                  <Button
                    key={option.kind}
                    type="button"
                    onClick={() => onChange({ selection: option.kind })}
                    tone="chip"
                    className={
                      form.selection === option.kind
                        ? 'border-sky-600 bg-sky-600 text-white shadow-sm'
                        : ''
                    }
                  >
                    {option.label}
                  </Button>
                ))}
              </div>
            </div>
          ) : null}
          <DesktopOnly>
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium text-slate-700">Rating</span>
              <RatingSelector
                value={form.rating}
                onChange={(rating) => onChange({ rating })}
              />
            </div>
            <label className="flex flex-col gap-1 text-sm text-slate-700">
              <span className="font-medium">Notes</span>
              <textarea
                value={form.notes}
                onChange={(event) => onChange({ notes: event.target.value })}
                rows={4}
                className="rounded-2xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 shadow-sm"
                placeholder="Add any details about the class"
              />
            </label>
          </DesktopOnly>
          {form.message && (
            <StatusMessageNotification
              message={form.message}
              tone="error"
              className="mt-2"
            />
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              tone="emerald"
              onClick={onSubmit}
              disabled={form.saving}
              className="shadow-sm transition hover:shadow-md disabled:cursor-not-allowed disabled:border-emerald-300 disabled:bg-emerald-300 disabled:text-emerald-950"
            >
              {form.saving ? 'Saving…' : 'Save session'}
            </Button>
            <Button tone="default" onClick={onCancel}>
              Cancel
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
