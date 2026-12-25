import { saveTimetableAttendance } from '@gym-pilot/shared'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { GymClubSelector } from '../components/GymClubSelector'
import { RatingSelector } from '../components/RatingSelector'
import { Button } from '../components/ui/Button'
import { StatusMessageNotification } from '../components/ui/StatusMessageNotification'
import { DesktopOnly } from '../components/visibility/DeviceVisibility'
import {
  TIMETABLE_ATTENDANCE_KEY,
  TIMETABLE_CLUB_KEY,
} from '../constants/storageKeys'
import { appTokens } from '../constants/tokens'
import {
  createAttendanceFormState,
  openAttendanceForm,
  type AttendanceFormState,
} from '../features/timetable/domain/attendanceState'
import {
  readTimetableAttendanceState,
  writeTimetableAttendanceState,
} from '../features/timetable/domain/timetableAttendanceStorage'
import { timetableCache } from '../features/timetable/domain/timetableCache'
import {
  isValidTimetableClubId,
  readStoredTimetableClubId,
  resolveInitialTimetableClubId,
  writeStoredTimetableClubId,
} from '../features/timetable/domain/timetableClubStorage'
import {
  formatTimetableAvailability,
  formatTimetableDateLabel,
  formatTimetableTimeLabel,
  isPastTimetableSession,
  resolveNextActiveDayKey,
  resolveTimetableAttendanceAction,
  resolveTimetableClubSelectionViewModel,
  resolveTimetableHeaderViewModel,
  resolveTimetableViewModel,
  type TimetableSession,
} from '../features/timetable/domain/timetableView'
import { loadTimetable } from '../features/timetable/services/timetableService'
import { PageCardLayout } from '../layouts/PageCardLayout'
import { PageLayout } from '../layouts/PageLayout'
import { reportUiError } from '../utils/uiErrorLogging'
import { loadVirginActiveClubs } from '../utils/virginActiveClubs'

export function TimetablePage() {
  const { user, updateGymName } = useAuth()
  const navigate = useNavigate()
  const savingRef = useRef(false)
  const isLoggedIn = Boolean(user)
  const [sessions, setSessions] = useState<TimetableSession[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [activeDayKey, setActiveDayKey] = useState('')
  const [activeInstructor, setActiveInstructor] = useState('all')
  const [activeClassName, setActiveClassName] = useState('all')
  const [resolvedClubName, setResolvedClubName] = useState<string | null>(null)
  const [attendanceState, setAttendanceState] = useState<
    Record<string, 'attended' | 'taught'>
  >({})
  const [attendanceForm, setAttendanceForm] = useState<AttendanceFormState>(
    () => createAttendanceFormState(),
  )
  const [selectedClubId, setSelectedClubId] = useState(() =>
    resolveInitialTimetableClubId(
      user?.gymName,
      readStoredTimetableClubId(window.localStorage, TIMETABLE_CLUB_KEY),
    ),
  )
  const [isChangingClub, setIsChangingClub] = useState(false)
  const [clubChangeMessage, setClubChangeMessage] = useState<string | null>(
    null,
  )
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [lastRefreshedAt, setLastRefreshedAt] = useState<string | null>(null)
  const classSelectRef = useRef<HTMLSelectElement | null>(null)
  const [highlightClassFilter, setHighlightClassFilter] = useState(false)

  // Convenience accessors from the consolidated form state
  const attendancePendingSession = attendanceForm.pendingSession
  const attendanceNotes = attendanceForm.notes
  const attendanceRating = attendanceForm.rating
  const attendanceSaving = attendanceForm.saving
  const attendanceMessage = attendanceForm.message
  const attendanceSelection = attendanceForm.selection

  const setAttendancePendingSession = (session: TimetableSession | null) =>
    setAttendanceForm((current) => ({ ...current, pendingSession: session }))
  const setAttendanceNotes = (notes: string) =>
    setAttendanceForm((current) => ({ ...current, notes }))
  const setAttendanceRating = (rating: number | null) =>
    setAttendanceForm((current) => ({ ...current, rating }))
  const setAttendanceSaving = (saving: boolean) =>
    setAttendanceForm((current) => ({ ...current, saving }))
  const setAttendanceMessage = (message: string | null) =>
    setAttendanceForm((current) => ({ ...current, message }))
  const setAttendanceSelection = (selection: 'attended' | 'taught' | null) =>
    setAttendanceForm((current) => ({ ...current, selection }))

  const rawGymBrand = user?.gymBrand?.trim() ?? ''
  const effectiveGymBrand = rawGymBrand || (isLoggedIn ? '' : 'Virgin')
  const rawGymName = user?.gymName?.trim() ?? ''
  const effectiveGymName = rawGymName || selectedClubId.trim()
  const activeGymName = effectiveGymName || rawGymName
  const isVirginBrand = effectiveGymBrand.toLowerCase() === 'virgin'

  const clubId = useMemo(() => {
    const storedClubId = selectedClubId.trim()
    return /^\d+$/.test(storedClubId) ? storedClubId : null
  }, [selectedClubId])

  const attendanceAction = useMemo(
    () => resolveTimetableAttendanceAction(user?.role, user?.roles),
    [user?.role, user?.roles],
  )

  const canSaveAttendance = isLoggedIn && Boolean(attendanceAction.canShow)
  const headerViewModel = useMemo(
    () =>
      resolveTimetableHeaderViewModel({
        gymBrand: effectiveGymBrand,
        gymName: activeGymName,
        resolvedClubName,
      }),
    [effectiveGymBrand, activeGymName, resolvedClubName],
  )
  const clubSelectionViewModel = useMemo(
    () =>
      resolveTimetableClubSelectionViewModel({
        gymBrand: effectiveGymBrand,
        gymName: activeGymName,
      }),
    [effectiveGymBrand, activeGymName],
  )

  // Follow the profile's club when it loads or changes. This must not depend on
  // selectedClubId, or picking a new club would be reset straight away.
  const profileClubId = user?.gymName?.trim() ?? ''
  useEffect(() => {
    if (profileClubId) {
      setSelectedClubId(profileClubId)
    }
  }, [profileClubId])

  useEffect(() => {
    // Prefill handling from query params (e.g. ?prefill=class)
    try {
      const params = new URLSearchParams(window.location.search)
      const prefill = params.get('prefill')
      if (prefill === 'class') {
        setActiveClassName('all')
        setHighlightClassFilter(true)
        window.setTimeout(() => setHighlightClassFilter(false), 2500)
        // focus the class select when available
        setTimeout(() => classSelectRef.current?.focus(), 300)
      }
    } catch {
      // ignore
    }

    if (typeof window === 'undefined') {
      return
    }

    setAttendanceState(
      readTimetableAttendanceState(
        window.localStorage,
        TIMETABLE_ATTENDANCE_KEY,
      ),
    )
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') {
      return
    }

    writeTimetableAttendanceState(
      window.localStorage,
      TIMETABLE_ATTENDANCE_KEY,
      attendanceState,
    )
  }, [attendanceState])

  useEffect(() => {
    let cancelled = false

    const clubLookupName = rawGymName || selectedClubId.trim()

    if (!isVirginBrand || !/^\d+$/.test(clubLookupName)) {
      setResolvedClubName(null)
      return () => {
        cancelled = true
      }
    }

    void loadVirginActiveClubs().then((clubs) => {
      if (cancelled) {
        return
      }

      const matchingClub = clubs.find(
        (club) => String(club.clubId) === clubLookupName,
      )
      setResolvedClubName(matchingClub?.name ?? clubLookupName)
    })

    return () => {
      cancelled = true
    }
  }, [isVirginBrand, rawGymName, selectedClubId])

  useEffect(() => {
    let cancelled = false

    if (!clubId) {
      setSessions([])
      setIsLoading(false)
      setErrorMessage(null)
      setActiveInstructor('all')
      setActiveClassName('all')
      return () => {
        cancelled = true
      }
    }

    void loadTimetable(
      clubId,
      rawGymBrand,
      rawGymName,
      setErrorMessage,
      setIsLoading,
      setSessions,
      setActiveInstructor,
      setActiveClassName,
      cancelled,
    )

    return () => {
      cancelled = true
    }
  }, [clubId, refreshVersion])

  const { groupedSessions, instructorOptions, classOptions, visibleSessions } =
    useMemo(
      () =>
        resolveTimetableViewModel({
          sessions,
          activeDayKey,
          activeInstructor,
          activeClassName,
        }),
      [activeClassName, activeDayKey, activeInstructor, sessions],
    )

  useEffect(() => {
    if (!groupedSessions.length) {
      setActiveDayKey('')
      return
    }

    setActiveDayKey((current) =>
      resolveNextActiveDayKey(current, groupedSessions),
    )
  }, [groupedSessions])

  const activeDayGroup =
    activeDayKey === 'all'
      ? null
      : (groupedSessions.find(
          (dayGroup) => dayGroup.dateKey === activeDayKey,
        ) ??
        groupedSessions[0] ??
        null)

  const handleAttendanceAction = (session: TimetableSession) => {
    if (!canSaveAttendance) {
      return
    }

    setAttendanceForm(openAttendanceForm(session, attendanceAction))
  }

  const handleRefreshTimetable = () => {
    if (!clubId) {
      return
    }

    timetableCache.delete(clubId)
    setRefreshVersion((current) => current + 1)
    setLastRefreshedAt(new Date().toLocaleString())
    setErrorMessage(null)
  }

  /** Shows the chosen club's timetable and remembers the choice. */
  const handleClubChange = async (value: string) => {
    const nextClubId = value.trim()

    if (!nextClubId) {
      setClubChangeMessage('Choose a Virgin Active club to continue.')
      return
    }

    if (!isValidTimetableClubId(nextClubId)) {
      setClubChangeMessage('Choose a valid Virgin Active club.')
      return
    }

    setSelectedClubId(nextClubId)
    setClubChangeMessage(null)
    setErrorMessage(null)
    setActiveDayKey('all')
    setActiveInstructor('all')
    setActiveClassName('all')

    if (!isLoggedIn) {
      writeStoredTimetableClubId(
        window.localStorage,
        TIMETABLE_CLUB_KEY,
        nextClubId,
      )
      return
    }

    setIsChangingClub(true)

    try {
      await updateGymName(nextClubId, rawGymBrand || 'Virgin')
    } catch (error: unknown) {
      reportUiError('Timetable club change failed', error, {
        nextClubId,
        currentClubId: rawGymName,
        rawGymBrand,
      })

      setClubChangeMessage(String(error)) // StatusMessageNotification will handle parsing
    } finally {
      setIsChangingClub(false)
    }
  }

  const handleAttendanceSubmit = async () => {
    if (!attendancePendingSession || attendanceSaving || savingRef.current) {
      return
    }

    const attendanceKind = attendanceSelection ?? attendanceAction.kind

    if (!attendanceKind) {
      setAttendanceMessage('Choose whether you attended or taught this session')
      return
    }

    savingRef.current = true
    setAttendanceSaving(true)
    setAttendanceMessage(null)

    try {
      const attendanceKey =
        attendancePendingSession.id ??
        `${attendancePendingSession.classId ?? 'unknown'}-${attendancePendingSession.startTime ?? 'unknown'}`

      const result = await saveTimetableAttendance({
        sessionId: attendancePendingSession.id,
        classId: attendancePendingSession.classId,
        className: attendancePendingSession.className,
        instructorName:
          attendancePendingSession.instructorName != null
            ? String(attendancePendingSession.instructorName)
            : attendancePendingSession.instructorId != null
              ? String(attendancePendingSession.instructorId)
              : null,
        startedAt: attendancePendingSession.startTime,
        attendanceType: attendanceKind,
        notes: attendanceNotes,
        rating: attendanceRating,
        userId: user?.id,
      })

      if (result.success) {
        setAttendanceState((current) => ({
          ...current,
          [attendanceKey]: attendanceKind,
        }))
        setAttendanceMessage('Session saved.')
        setAttendancePendingSession(null)
        setAttendanceNotes('')
        setAttendanceRating(null)
        setAttendanceSelection('attended') // StatusMessage will handle parsing
        navigate('/sessions', { replace: true }) // StatusMessage will handle parsing
      } else {
        const errorMessage =
          result.error instanceof Error
            ? result.error.message
            : typeof result.error === 'object' &&
                result.error !== null &&
                'message' in result.error &&
                typeof result.error.message === 'string'
              ? result.error.message
              : 'Could not save session.'
        setAttendanceMessage(errorMessage)
      }
    } catch (err: unknown) {
      const rawMessage =
        err instanceof Error ? err.message : 'An unexpected error occurred.'
      if (rawMessage.includes('violates row-level security policy')) {
        setAttendanceMessage(
          'You do not have permission to record this session. Please contact support if you believe this is an error.',
        )
      } else {
        setAttendanceMessage(rawMessage)
      }
    } finally {
      savingRef.current = false
      setAttendanceSaving(false)
    }
  }

  const clubSelectorBlock = clubSelectionViewModel.showPicker ? (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 shadow-sm">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-slate-900">Club</p>
          <p className="mt-1 text-sm text-slate-600">
            {clubSelectionViewModel.helperText}
          </p>
        </div>
        <div className="min-w-60">
          <GymClubSelector
            value={selectedClubId}
            onChange={(nextClubId) => void handleClubChange(nextClubId)}
            placeholder="Select a club"
            disabled={isChangingClub}
          />
        </div>
      </div>
      {isChangingClub ? (
        <p role="status" className="mt-3 text-sm text-slate-600">
          Saving your club…
        </p>
      ) : clubChangeMessage ? (
        <p className="mt-3 text-sm text-slate-600">{clubChangeMessage}</p>
      ) : null}
    </div>
  ) : null

  if (!clubId) {
    return (
      <PageLayout className="w-full gap-6">
        <PageCardLayout
          title={headerViewModel.title}
          subtitle={headerViewModel.subtitle}
          description={headerViewModel.description}
          icon="calendar"
        >
          <div className="space-y-4">
            {clubSelectorBlock}
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
              Select a valid gym club to view the timetable.
            </div>
          </div>
        </PageCardLayout>
      </PageLayout>
    )
  }

  if (attendancePendingSession) {
    return (
      <PageLayout className="max-w-6xl">
        <PageCardLayout
          title={headerViewModel.title}
          subtitle={headerViewModel.subtitle}
          description={headerViewModel.description}
          icon="calendar"
        >
          <div className="space-y-6">
            <div className="m-0 bg-gray-100 p-0 sm:m-4 sm:rounded-2xl sm:border sm:border-slate-200 sm:p-4 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    {attendancePendingSession.className ?? 'PT Session'}
                  </p>
                  <p className="text-sm text-slate-600">
                    {attendancePendingSession.room ?? 'Room TBD'}
                  </p>
                </div>
              </div>
              <div className="mt-3 space-y-1 text-sm text-slate-600">
                <p>
                  <span className="font-medium text-slate-700">Day:</span>{' '}
                  {formatTimetableDateLabel(attendancePendingSession.startTime)}
                </p>
                <p>
                  <span className="font-medium text-slate-700">Time:</span>{' '}
                  {formatTimetableTimeLabel(attendancePendingSession.startTime)}{' '}
                  – {formatTimetableTimeLabel(attendancePendingSession.endTime)}
                </p>
                <p>
                  <span className="font-medium text-slate-700">
                    Instructor:
                  </span>{' '}
                  {attendancePendingSession.instructorName ??
                    attendancePendingSession.instructorId ??
                    'TBC'}
                </p>
                <p>
                  <span className="font-medium text-slate-700">
                    Availability:
                  </span>{' '}
                  {formatTimetableAvailability(attendancePendingSession)}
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
                    {attendanceAction.options.length > 1
                      ? 'Choose how this session should be recorded and add any notes.'
                      : 'Record this session and add any notes.'}
                  </p>
                </div>
                {attendanceAction.options.length > 1 ? (
                  <div className="flex flex-col gap-2">
                    <span className="text-sm font-medium text-slate-700">
                      Role
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {attendanceAction.options.map((option) => {
                        const isSelected = attendanceSelection === option.kind
                        return (
                          <Button
                            key={option.kind}
                            type="button"
                            onClick={() => setAttendanceSelection(option.kind)}
                            tone="chip"
                            className={
                              isSelected
                                ? 'border-sky-600 bg-sky-600 text-white shadow-sm'
                                : ''
                            }
                          >
                            {option.label}
                          </Button>
                        )
                      })}
                    </div>
                  </div>
                ) : null}
                <DesktopOnly>
                  <div className="flex flex-col gap-2">
                    <span className="text-sm font-medium text-slate-700">
                      Rating
                    </span>
                    <RatingSelector
                      value={attendanceRating}
                      onChange={setAttendanceRating}
                    />
                  </div>
                  <label className="flex flex-col gap-1 text-sm text-slate-700">
                    <span className="font-medium">Notes</span>
                    <textarea
                      value={attendanceNotes}
                      onChange={(event) =>
                        setAttendanceNotes(event.target.value)
                      }
                      rows={4}
                      className="rounded-2xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 shadow-sm"
                      placeholder="Add any details about the class"
                    />
                  </label>
                </DesktopOnly>
                {attendanceMessage && (
                  <StatusMessageNotification
                    message={attendanceMessage}
                    tone="error"
                    className="mt-2"
                  />
                )}
                <div className="flex flex-wrap gap-2">
                  <Button
                    tone="emerald"
                    onClick={handleAttendanceSubmit}
                    disabled={attendanceSaving}
                    className="shadow-sm transition hover:shadow-md disabled:cursor-not-allowed disabled:border-emerald-300 disabled:bg-emerald-300 disabled:text-emerald-950"
                  >
                    {attendanceSaving ? 'Saving…' : 'Save session'}
                  </Button>
                  <Button
                    tone="default"
                    onClick={() => {
                      setAttendancePendingSession(null)
                      setAttendanceNotes('')
                      setAttendanceRating(null)
                      setAttendanceMessage(null)
                      setAttendanceSelection(null)
                    }}
                    className=""
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </PageCardLayout>
      </PageLayout>
    )
  }

  return (
    <PageLayout className="max-w-6xl">
      <PageCardLayout
        title={headerViewModel.title}
        subtitle={headerViewModel.subtitle}
        description={headerViewModel.description}
        icon="calendar"
      >
        <div className="space-y-6">
          {clubSelectorBlock}

          {isLoading ? (
            <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600 shadow-sm">
              <div className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-600 shadow-sm">
                <span
                  aria-hidden="true"
                  className="text-base font-semibold"
                  style={{ animation: 'spin 1s linear infinite' }}
                >
                  ⟳
                </span>
              </div>
              <div>
                <p className="font-medium text-slate-700">Loading timetable…</p>
                <p className="text-xs text-slate-500">
                  Fetching the latest sessions for your club.
                </p>
              </div>
            </div>
          ) : null}

          {!isLoading && errorMessage ? (
            <div className="space-y-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
              <div className="space-y-1">
                <p className="font-semibold">
                  We could not load the timetable.
                </p>
                <p>{errorMessage}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  tone="chip-rose"
                  onClick={handleRefreshTimetable}
                >
                  Try again
                </Button>
              </div>
            </div>
          ) : null}

          {!isLoading && !errorMessage && groupedSessions.length === 0 ? (
            <div className="rounded-none border-0 bg-transparent p-0 text-sm text-slate-600 md:rounded-2xl md:border md:border-slate-200 md:bg-slate-50 md:p-4">
              No timetable sessions were returned.
            </div>
          ) : null}

          {!isLoading && !errorMessage && groupedSessions.length > 0 ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="text-sm text-slate-500">
                    {lastRefreshedAt
                      ? `Last refreshed: ${lastRefreshedAt}`
                      : 'Refresh to update the latest timetable data.'}
                  </div>
                  <Button
                    type="button"
                    onClick={handleRefreshTimetable}
                    disabled={isLoading}
                    tone="chip"
                    className="disabled:cursor-not-allowed disabled:bg-slate-100"
                  >
                    {isLoading ? 'Refreshing…' : 'Refresh'}
                  </Button>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    onClick={() => setActiveDayKey('all')}
                    tone={activeDayKey === 'all' ? 'chip-blue' : 'chip'}
                  >
                    All days
                  </Button>
                  {groupedSessions.map((dayGroup) => (
                    <Button
                      key={dayGroup.dateKey}
                      type="button"
                      onClick={() => setActiveDayKey(dayGroup.dateKey)}
                      tone={
                        activeDayKey === dayGroup.dateKey ? 'chip-blue' : 'chip'
                      }
                    >
                      {dayGroup.label}
                    </Button>
                  ))}
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-4">
                  <label className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3 self-start text-sm text-slate-700">
                    <span className="font-medium">Instructor</span>
                    <select
                      value={activeInstructor}
                      onChange={(event) =>
                        setActiveInstructor(event.target.value)
                      }
                      className={`min-w-36 ${appTokens.pill} text-sm text-slate-700`}
                    >
                      <option value="all">All</option>
                      {instructorOptions.map((instructorName) => (
                        <option key={instructorName} value={instructorName}>
                          {instructorName}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-sm text-slate-700 sm:flex-row sm:items-center sm:gap-3">
                    <span className="font-medium">Class</span>

                    <select
                      value={activeClassName}
                      onChange={(event) =>
                        setActiveClassName(event.target.value)
                      }
                      ref={classSelectRef}
                      className={`w-full min-w-0 sm:w-auto sm:min-w-36 ${appTokens.pill} text-sm text-slate-700 ${
                        highlightClassFilter ? 'ring-2 ring-amber-300' : ''
                      }`}
                    >
                      <option value="all">All</option>

                      {classOptions.map((className) => (
                        <option key={className} value={className}>
                          {className}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>

              {activeDayKey === 'all' ? (
                <section className="space-y-3">
                  <h2 className="text-lg font-semibold text-slate-900">
                    All days
                  </h2>
                  {visibleSessions.length === 0 ? (
                    <div className="rounded-none border-0 bg-transparent p-0 text-sm text-slate-600 md:rounded-2xl md:border md:border-slate-200 md:bg-slate-50 md:p-4">
                      No sessions match the selected filters.
                    </div>
                  ) : (
                    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                      {visibleSessions.map((session) => (
                        <article
                          key={
                            session.id ??
                            `${session.classId}-${session.startTime}`
                          }
                          className={`rounded-2xl border p-4 shadow-sm ${isPastTimetableSession(session) ? 'border-slate-300 bg-slate-100/70 dark:border-slate-700 dark:bg-slate-800/60' : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-950'}`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-sm font-semibold text-slate-900">
                                {session.className ?? 'PT Session'}
                              </p>
                              <p className="text-sm text-slate-600">
                                {session.room ?? 'Room TBD'}
                              </p>
                            </div>
                            <div className="flex flex-col items-end gap-1">
                              {isPastTimetableSession(session) ? (
                                <span className="rounded-full bg-slate-200 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                  Ended
                                </span>
                              ) : (
                                <span
                                  className={`rounded-full px-2.5 py-1 text-xs font-semibold ${session.status === 'Available' ? 'bg-emerald-100 text-emerald-700' : session.status === 'Waitlist' ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'}`}
                                >
                                  {session.status ?? 'Unknown'}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="mt-3 space-y-1 text-sm text-slate-600 dark:text-slate-400">
                            <p>
                              <span className="font-medium text-slate-700 dark:text-slate-200">
                                Day:
                              </span>{' '}
                              {formatTimetableDateLabel(session.startTime)}
                            </p>
                            <p>
                              <span className="font-medium text-slate-700 dark:text-slate-200">
                                Time:
                              </span>{' '}
                              {formatTimetableTimeLabel(session.startTime)} –{' '}
                              {formatTimetableTimeLabel(session.endTime)}
                            </p>
                            <p>
                              <span className="font-medium text-slate-700 dark:text-slate-200">
                                Instructor:
                              </span>{' '}
                              {session.instructorName ??
                                session.instructorId ??
                                'TBC'}
                            </p>
                            <p>
                              <span className="font-medium text-slate-700 dark:text-slate-200">
                                Availability:
                              </span>{' '}
                              {formatTimetableAvailability(session)}
                            </p>
                            {typeof session.waitlistCount === 'number' &&
                            session.waitlistCount > 0 ? (
                              <p>
                                <span className="font-medium text-slate-700">
                                  Waitlist:
                                </span>{' '}
                                {session.waitlistCount}
                              </p>
                            ) : null}
                          </div>
                          {attendanceAction.canShow ? (
                            <Button
                              tone="emerald"
                              onClick={() => handleAttendanceAction(session)}
                              disabled={Boolean(
                                session.id
                                  ? attendanceState[session.id]
                                  : attendanceState[
                                      `${session.classId ?? 'unknown'}-${session.startTime ?? 'unknown'}`
                                    ],
                              )}
                              className="mt-3 shadow-sm hover:shadow-md disabled:cursor-not-allowed disabled:border-emerald-300 disabled:bg-emerald-300 disabled:text-emerald-950"
                            >
                              {Boolean(
                                session.id
                                  ? attendanceState[session.id]
                                  : attendanceState[
                                      `${session.classId ?? 'unknown'}-${session.startTime ?? 'unknown'}`
                                    ],
                              )
                                ? attendanceAction.completedLabel
                                : attendanceAction.label}
                            </Button>
                          ) : null}
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              ) : null}

              {activeDayKey !== 'all' && activeDayGroup ? (
                <section className="space-y-3">
                  <h2 className="text-lg font-semibold text-slate-900">
                    {activeDayGroup.label}
                  </h2>
                  {visibleSessions.length === 0 ? (
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                      No sessions match the selected filters for this day.
                    </div>
                  ) : (
                    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                      {visibleSessions.map((session) => (
                        <article
                          key={
                            session.id ??
                            `${session.classId}-${session.startTime}`
                          }
                          className={`rounded-2xl border p-4 shadow-sm ${isPastTimetableSession(session) ? 'border-slate-300 bg-slate-100/70 dark:border-slate-700 dark:bg-slate-800/60' : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-950'}`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-sm font-semibold text-slate-900">
                                {session.className ?? 'PT Session'}
                              </p>
                              <p className="text-sm text-slate-600">
                                {session.room ?? 'Room TBD'}
                              </p>
                            </div>
                            <div className="flex flex-col items-end gap-1">
                              {isPastTimetableSession(session) ? (
                                <span className="rounded-full bg-slate-200 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                  Ended
                                </span>
                              ) : (
                                <span
                                  className={`rounded-full px-2.5 py-1 text-xs font-semibold ${session.status === 'Available' ? 'bg-emerald-100 text-emerald-700' : session.status === 'Waitlist' ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'}`}
                                >
                                  {session.status ?? 'Unknown'}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="mt-3 space-y-1 text-sm text-slate-600 dark:text-slate-400">
                            <p>
                              <span className="font-medium text-slate-700 dark:text-slate-200">
                                Time:
                              </span>{' '}
                              {formatTimetableTimeLabel(session.startTime)} –{' '}
                              {formatTimetableTimeLabel(session.endTime)}
                            </p>
                            <p>
                              <span className="font-medium text-slate-700 dark:text-slate-200">
                                Instructor:
                              </span>{' '}
                              {session.instructorName ??
                                session.instructorId ??
                                'TBC'}
                            </p>
                            <p>
                              <span className="font-medium text-slate-700">
                                Availability:
                              </span>{' '}
                              {formatTimetableAvailability(session)}
                            </p>
                            {typeof session.waitlistCount === 'number' &&
                            session.waitlistCount > 0 ? (
                              <p>
                                <span className="font-medium text-slate-700 dark:text-slate-200">
                                  Waitlist:
                                </span>{' '}
                                {session.waitlistCount}
                              </p>
                            ) : null}
                          </div>
                          {attendanceAction.canShow ? (
                            <Button
                              tone="emerald"
                              onClick={() => handleAttendanceAction(session)}
                              disabled={Boolean(
                                session.id
                                  ? attendanceState[session.id]
                                  : attendanceState[
                                      `${session.classId ?? 'unknown'}-${session.startTime ?? 'unknown'}`
                                    ],
                              )}
                              className="mt-3 shadow-sm hover:shadow-md disabled:cursor-not-allowed disabled:border-emerald-300 disabled:bg-emerald-300 disabled:text-emerald-950"
                            >
                              {Boolean(
                                session.id
                                  ? attendanceState[session.id]
                                  : attendanceState[
                                      `${session.classId ?? 'unknown'}-${session.startTime ?? 'unknown'}`
                                    ],
                              )
                                ? attendanceAction.completedLabel
                                : attendanceAction.label}
                            </Button>
                          ) : null}
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              ) : null}
            </div>
          ) : null}
        </div>
      </PageCardLayout>
    </PageLayout>
  )
}
