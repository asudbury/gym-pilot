import {
  getSupabaseClient,
  updateImportedWorkout,
  type ImportedWorkout,
  type UserSession,
} from '@gym-pilot/shared'
import { TableNames } from '@gym-pilot/shared/src/dataServices/tableNames'
import { useEffect, useMemo, useState } from 'react'
import Calendar from 'react-calendar'
import { formatDateForDisplay } from '../dateTimeFormatter'
import { useIsDesktop } from '../utils/useMediaQuery'
import { Button } from './ui/Button'
import { StatusMessageNotification } from './ui/StatusMessageNotification'
import { WorkoutCardList } from './workoutCalendar/WorkoutCardList'
import {
  buildDailyWorkoutSummary,
  filterWorkoutsInMonth,
  filterWorkoutsOnDay,
  NO_LINK_SESSION_ID,
  toLocalDateKey,
  type WorkoutLinkState,
} from './workoutCalendarUtils'

type CalendarValue = Date | null

type WorkoutCalendarProps = {
  workouts: ImportedWorkout[]
  initialDate?: CalendarValue
  onDateChange?: (date: CalendarValue) => void
}

const TILE_CLASS: Record<WorkoutLinkState, string> = {
  'no-link': 'has-no-link-workouts',
  unassigned: 'has-unassigned-workouts',
  linked: 'has-linked-workouts',
}

const DOT_CLASS: Record<WorkoutLinkState, string> = {
  'no-link': 'dot-no-link',
  unassigned: 'dot-unassigned',
  linked: 'dot-linked',
}

const DOT_TITLE_SUFFIX: Record<WorkoutLinkState, string> = {
  'no-link': ' (no link selected)',
  unassigned: ' (unassigned)',
  linked: '',
}

/** Midnight on the first day of the date's month. */
function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1)
}

/** Loads the sessions that the workouts are linked to, keyed by session id. */
function useLinkedSessions(
  workouts: ImportedWorkout[],
  onError: (message: string) => void,
) {
  const [linkedSessions, setLinkedSessions] = useState(
    () => new Map<string, UserSession>(),
  )

  useEffect(() => {
    const sessionIds = workouts
      .map((workout) => workout.session_id)
      .filter((id): id is string => id !== null)
    const client = getSupabaseClient()

    if (sessionIds.length === 0 || !client) {
      return
    }

    void client
      .from(TableNames.UserSession)
      .select('*')
      .in('id', sessionIds)
      .then(({ data, error }) => {
        if (error) {
          onError('Failed to fetch linked sessions.')
          return
        }

        setLinkedSessions(
          new Map((data ?? []).map((session) => [session.id, session])),
        )
      })
  }, [workouts, onError])

  return linkedSessions
}

/**
 * Imported workouts shown as a month calendar (a coloured dot with the count
 * on each day) or as a list for the month. Workouts can be unlinked from
 * their session, or marked as having no session, from either view.
 */
export default function WorkoutCalendar({
  workouts: initialWorkouts,
  initialDate,
  onDateChange,
}: Readonly<WorkoutCalendarProps>) {
  const isDesktop = useIsDesktop()
  const [selectedDate, setSelectedDate] = useState<CalendarValue>(
    initialDate ?? new Date(),
  )
  const [visibleMonth, setVisibleMonth] = useState<Date>(() =>
    startOfMonth(initialDate ?? new Date()),
  )
  const [workouts, setWorkouts] = useState<ImportedWorkout[]>(initialWorkouts)
  const [error, setError] = useState<string | null>(null)
  const [view, setView] = useState<'calendar' | 'list'>('calendar')
  const linkedSessions = useLinkedSessions(workouts, setError)

  useEffect(() => {
    setWorkouts(initialWorkouts)
  }, [initialWorkouts])

  const dailySummary = useMemo(
    () => buildDailyWorkoutSummary(workouts),
    [workouts],
  )
  const workoutsInMonth = useMemo(
    () => filterWorkoutsInMonth(workouts, visibleMonth),
    [workouts, visibleMonth],
  )
  const workoutsOnSelectedDay = useMemo(
    () => (selectedDate ? filterWorkoutsOnDay(workouts, selectedDate) : []),
    [workouts, selectedDate],
  )

  /** Sets a workout's session link (null = unlinked) and saves it. */
  const setWorkoutSession = async (
    workout: ImportedWorkout,
    sessionId: string | null,
  ) => {
    const updated = { ...workout, session_id: sessionId }
    const { error: updateError } = await updateImportedWorkout(updated)

    if (updateError) {
      setError(
        'Failed to unlink workout. Please check the console for details.',
      )
      return
    }

    setWorkouts((current) =>
      current.map((item) => (item.id === updated.id ? updated : item)),
    )
  }

  const handleUnlink = (workout: ImportedWorkout) =>
    void setWorkoutSession(workout, null)
  const handleNoLink = (workout: ImportedWorkout) =>
    void setWorkoutSession(workout, NO_LINK_SESSION_ID)

  const selectDate = (date: CalendarValue) => {
    setSelectedDate(date)
    if (date) {
      setVisibleMonth(startOfMonth(date))
    }
    onDateChange?.(date)
  }

  const tileClassName = ({ date, view }: { date: Date; view: string }) => {
    if (view !== 'month') {
      return null
    }

    const summary = dailySummary.get(toLocalDateKey(date))
    const isSelected =
      selectedDate !== null &&
      toLocalDateKey(date) === toLocalDateKey(selectedDate)

    return [
      summary ? TILE_CLASS[summary.linkState] : 'has-no-workouts',
      isSelected ? 'selected-day-border' : '',
    ]
      .filter(Boolean)
      .join(' ')
  }

  const tileContent = ({ date, view }: { date: Date; view: string }) => {
    if (view !== 'month') {
      return null
    }

    const summary = dailySummary.get(toLocalDateKey(date))

    if (!summary) {
      return (
        <div className="workout-dot-container mt-1.5 flex h-5 items-center justify-center" />
      )
    }

    return (
      <div className="workout-dot-container mt-1.5 flex items-center justify-center">
        <span
          className={`workout-dot flex h-5 w-5 items-center justify-center rounded-full text-[0.7em] font-bold text-white ${DOT_CLASS[summary.linkState]}`}
          title={`${summary.count} workout(s)${DOT_TITLE_SUFFIX[summary.linkState]}`}
        >
          {summary.count}
        </span>
      </div>
    )
  }

  const monthFormat: Intl.DateTimeFormatOptions = {
    month: isDesktop ? 'long' : 'short',
    year: 'numeric',
  }

  return (
    <div className="mx-auto my-5 w-full rounded-lg border border-slate-200 p-2.5">
      {error && (
        <StatusMessageNotification
          message={error}
          tone="error"
          onDismiss={() => setError(null)}
        />
      )}
      <div className="mb-3 flex space-x-2">
        {view === 'calendar' && (
          <Button onClick={() => selectDate(new Date())}>Today</Button>
        )}
        <Button
          onClick={() =>
            setView((current) => (current === 'calendar' ? 'list' : 'calendar'))
          }
        >
          {view === 'calendar' ? 'List View' : 'Calendar View'}
        </Button>
      </div>
      {view === 'calendar' ? (
        <>
          <Calendar
            onChange={(value) =>
              selectDate(Array.isArray(value) ? value[0] : value)
            }
            value={selectedDate}
            tileContent={tileContent}
            locale="en-UK"
            tileClassName={tileClassName}
            activeStartDate={visibleMonth}
            onActiveStartDateChange={({ activeStartDate }) => {
              if (activeStartDate) {
                setVisibleMonth(startOfMonth(activeStartDate))
                setSelectedDate(null)
              }
            }}
            formatMonthYear={(locale, date) =>
              date.toLocaleString(locale || 'en-US', {
                month: isDesktop ? 'long' : 'short',
                year: isDesktop ? 'numeric' : undefined,
              })
            }
          />
          {selectedDate && (
            <WorkoutCardList
              title={`Workouts on ${formatDateForDisplay(selectedDate)}`}
              workouts={workoutsOnSelectedDay}
              emptyMessage="No workouts on this day"
              linkedSessions={linkedSessions}
              onUnlink={handleUnlink}
              onNoLink={handleNoLink}
            />
          )}
        </>
      ) : (
        <WorkoutCardList
          title={`${visibleMonth.toLocaleString('en-US', monthFormat)} (${workoutsInMonth.length} Workouts)`}
          workouts={workoutsInMonth}
          emptyMessage="No workouts found in the selected date range"
          linkedSessions={linkedSessions}
          onUnlink={handleUnlink}
          onNoLink={handleNoLink}
        />
      )}
    </div>
  )
}
