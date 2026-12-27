import type {
  TimetableAttendanceAction,
  TimetableSession,
} from './timetableView'

/** Attendance form state used in the TimetablePage attendance modal. */
export type AttendanceFormState = {
  pendingSession: TimetableSession | null
  notes: string
  rating: number | null
  saving: boolean
  message: string | null
  selection: 'attended' | 'taught' | null
}

/**
 * Returns the default/reset attendance form state.
 * Use as the initial useState value or to reset after a submission.
 */
export function createAttendanceFormState(): AttendanceFormState {
  return {
    pendingSession: null,
    notes: '',
    rating: null,
    saving: false,
    message: null,
    selection: 'attended',
  }
}

/**
 * Returns a new attendance form state pre-populated for the given session,
 * resetting notes, rating, message, and setting the initial selection based
 * on the available options from the resolved attendance action.
 *
 * @param session - The timetable session the user wants to record attendance for.
 * @param action - The resolved attendance action for the current user's role.
 * @returns A fresh AttendanceFormState ready for the attendance modal.
 */
export function openAttendanceForm(
  session: TimetableSession,
  action: TimetableAttendanceAction,
): AttendanceFormState {
  return {
    pendingSession: session,
    notes: '',
    rating: null,
    saving: false,
    message: null,
    selection: action.options.length > 1 ? 'attended' : action.kind,
  }
}

/**
 * Returns the key a session's recorded attendance is stored under: its id, or
 * `<classId>-<startTime>` when the timetable gives no id.
 */
export function getTimetableAttendanceKey(session: TimetableSession): string {
  if (session.id != null) {
    return String(session.id)
  }

  return `${session.classId ?? 'unknown'}-${session.startTime ?? 'unknown'}`
}

/** The instructor to store with a recorded session: the name, else the id. */
export function resolveAttendanceInstructorName(
  session: TimetableSession,
): string | null {
  const instructor = session.instructorName ?? session.instructorId
  return instructor != null ? String(instructor) : null
}

/**
 * Turns a failed attendance save into a message for the user. Row-level
 * security rejections get a plain-language explanation.
 */
export function resolveAttendanceSaveErrorMessage(
  error: unknown,
  fallback = 'Could not save session.',
): string {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'object' &&
          error !== null &&
          'message' in error &&
          typeof error.message === 'string'
        ? error.message
        : null

  if (message?.includes('violates row-level security policy')) {
    return 'You do not have permission to record this session. Please contact support if you believe this is an error.'
  }

  return message || fallback
}
