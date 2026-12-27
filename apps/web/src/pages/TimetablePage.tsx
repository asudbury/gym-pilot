import { saveTimetableAttendance } from '@gym-pilot/shared'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { TimetableAttendanceForm } from '../components/timetable/TimetableAttendanceForm'
import { TimetableClubPicker } from '../components/timetable/TimetableClubPicker'
import { TimetableSessionCard } from '../components/timetable/TimetableSessionCard'
import { TimetableToolbar } from '../components/timetable/TimetableToolbar'
import { Button } from '../components/ui/Button'
import {
  TIMETABLE_ATTENDANCE_KEY,
  TIMETABLE_CLUB_KEY,
} from '../constants/storageKeys'
import {
  createAttendanceFormState,
  getTimetableAttendanceKey,
  openAttendanceForm,
  resolveAttendanceInstructorName,
  resolveAttendanceSaveErrorMessage,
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
      readStoredTimetableClubId(globalThis.localStorage, TIMETABLE_CLUB_KEY),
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

  const pendingSession = attendanceForm.pendingSession
  const updateAttendanceForm = (patch: Partial<AttendanceFormState>) =>
    setAttendanceForm((current) => ({ ...current, ...patch }))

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
      const params = new URLSearchParams(globalThis.location.search)
      const prefill = params.get('prefill')
      if (prefill === 'class') {
        setActiveClassName('all')
        setHighlightClassFilter(true)
        globalThis.setTimeout(() => setHighlightClassFilter(false), 2500)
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
        globalThis.localStorage,
        TIMETABLE_ATTENDANCE_KEY,
      ),
    )
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') {
      return
    }

    writeTimetableAttendanceState(
      globalThis.localStorage,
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
        globalThis.localStorage,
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
    if (!pendingSession || attendanceForm.saving || savingRef.current) {
      return
    }

    const attendanceKind = attendanceForm.selection ?? attendanceAction.kind

    if (!attendanceKind) {
      updateAttendanceForm({
        message: 'Choose whether you attended or taught this session',
      })
      return
    }

    savingRef.current = true
    updateAttendanceForm({ saving: true, message: null })

    try {
      const result = await saveTimetableAttendance({
        sessionId: pendingSession.id,
        classId: pendingSession.classId,
        className: pendingSession.className,
        instructorName: resolveAttendanceInstructorName(pendingSession),
        startedAt: pendingSession.startTime,
        attendanceType: attendanceKind,
        notes: attendanceForm.notes,
        rating: attendanceForm.rating,
        userId: user?.id,
      })

      if (result.success) {
        setAttendanceState((current) => ({
          ...current,
          [getTimetableAttendanceKey(pendingSession)]: attendanceKind,
        }))
        setAttendanceForm({
          ...createAttendanceFormState(),
          message: 'Session saved.',
        })
        void navigate('/sessions', { replace: true })
      } else {
        updateAttendanceForm({
          message: resolveAttendanceSaveErrorMessage(result.error),
        })
      }
    } catch (error: unknown) {
      updateAttendanceForm({
        message: resolveAttendanceSaveErrorMessage(
          error,
          'An unexpected error occurred.',
        ),
      })
    } finally {
      savingRef.current = false
      updateAttendanceForm({ saving: false })
    }
  }

  const header = {
    title: headerViewModel.title,
    subtitle: headerViewModel.subtitle,
    description: headerViewModel.description,
    icon: 'calendar' as const,
  }

  const clubPicker = clubSelectionViewModel.showPicker ? (
    <TimetableClubPicker
      clubId={selectedClubId}
      helperText={clubSelectionViewModel.helperText}
      isSaving={isChangingClub}
      message={clubChangeMessage}
      onChange={(nextClubId) => void handleClubChange(nextClubId)}
    />
  ) : null

  if (!clubId) {
    return (
      <PageLayout className="w-full gap-6">
        <PageCardLayout {...header}>
          <div className="space-y-4">
            {clubPicker}
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
              Select a valid gym club to view the timetable.
            </div>
          </div>
        </PageCardLayout>
      </PageLayout>
    )
  }

  if (pendingSession) {
    return (
      <PageLayout className="max-w-6xl">
        <PageCardLayout {...header}>
          <TimetableAttendanceForm
            session={pendingSession}
            form={attendanceForm}
            attendanceAction={attendanceAction}
            onChange={updateAttendanceForm}
            onSubmit={() => void handleAttendanceSubmit()}
            onCancel={() =>
              setAttendanceForm({
                ...createAttendanceFormState(),
                selection: null,
              })
            }
          />
        </PageCardLayout>
      </PageLayout>
    )
  }

  const showAllDays = activeDayKey === 'all'
  const sessionList = (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      {visibleSessions.map((session) => (
        <TimetableSessionCard
          key={getTimetableAttendanceKey(session)}
          session={session}
          showDay={showAllDays}
          attendanceAction={attendanceAction}
          isRecorded={Boolean(
            attendanceState[getTimetableAttendanceKey(session)],
          )}
          onRecord={handleAttendanceAction}
        />
      ))}
    </div>
  )

  return (
    <PageLayout className="max-w-6xl">
      <PageCardLayout {...header}>
        <div className="space-y-6">
          {clubPicker}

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
              <TimetableToolbar
                lastRefreshedAt={lastRefreshedAt}
                onRefresh={handleRefreshTimetable}
                days={groupedSessions}
                activeDayKey={activeDayKey}
                onDayChange={setActiveDayKey}
                instructorOptions={instructorOptions}
                activeInstructor={activeInstructor}
                onInstructorChange={setActiveInstructor}
                classOptions={classOptions}
                activeClassName={activeClassName}
                onClassNameChange={setActiveClassName}
                classSelectRef={classSelectRef}
                highlightClassFilter={highlightClassFilter}
              />

              {showAllDays || activeDayGroup ? (
                <section className="space-y-3">
                  <h2 className="text-lg font-semibold text-slate-900">
                    {showAllDays ? 'All days' : activeDayGroup?.label}
                  </h2>
                  {visibleSessions.length === 0 ? (
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                      {showAllDays
                        ? 'No sessions match the selected filters.'
                        : 'No sessions match the selected filters for this day.'}
                    </div>
                  ) : (
                    sessionList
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
