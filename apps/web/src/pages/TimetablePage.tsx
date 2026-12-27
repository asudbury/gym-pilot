import { saveTimetableAttendance } from '@gym-pilot/shared'
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type RefObject,
  type SetStateAction,
} from 'react'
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

type AttendanceRecord = Record<string, 'attended' | 'taught'>

/** Which sessions were marked attended or taught, kept in localStorage. */
function useStoredAttendanceState() {
  const [attendanceState, setAttendanceState] = useState<AttendanceRecord>(
    () =>
      typeof window === 'undefined'
        ? {}
        : readTimetableAttendanceState(
            globalThis.localStorage,
            TIMETABLE_ATTENDANCE_KEY,
          ),
  )

  useEffect(() => {
    if (typeof window !== 'undefined') {
      writeTimetableAttendanceState(
        globalThis.localStorage,
        TIMETABLE_ATTENDANCE_KEY,
        attendanceState,
      )
    }
  }, [attendanceState])

  return [attendanceState, setAttendanceState] as const
}

/**
 * With ?prefill=class in the URL, briefly highlights and focuses the class
 * filter. Returns whether the highlight is showing.
 */
function useClassFilterPrefill(
  classSelectRef: RefObject<HTMLSelectElement | null>,
): boolean {
  const [highlight, setHighlight] = useState(false)

  useEffect(() => {
    const params = new URLSearchParams(globalThis.location.search)
    if (params.get('prefill') !== 'class') {
      return
    }
    setHighlight(true)
    const highlightTimer = globalThis.setTimeout(
      () => setHighlight(false),
      2500,
    )
    const focusTimer = globalThis.setTimeout(
      () => classSelectRef.current?.focus(),
      300,
    )
    return () => {
      globalThis.clearTimeout(highlightTimer)
      globalThis.clearTimeout(focusTimer)
    }
  }, [classSelectRef])

  return highlight
}

/**
 * Virgin clubs are stored by numeric club ID: looks up the club's name.
 * Returns null for other gyms, and the ID itself if no club matches.
 */
function useResolvedClubName(
  isVirginBrand: boolean,
  clubLookupName: string,
): string | null {
  const [resolvedClubName, setResolvedClubName] = useState<string | null>(null)

  useEffect(() => {
    if (!isVirginBrand || !/^\d+$/.test(clubLookupName)) {
      setResolvedClubName(null)
      return
    }

    let cancelled = false
    void loadVirginActiveClubs().then((clubs) => {
      if (!cancelled) {
        const matchingClub = clubs.find(
          (club) => String(club.clubId) === clubLookupName,
        )
        setResolvedClubName(matchingClub?.name ?? clubLookupName)
      }
    })

    return () => {
      cancelled = true
    }
  }, [isVirginBrand, clubLookupName])

  return resolvedClubName
}

/** Returns why a club choice cannot be used, or null when it is valid. */
function getClubChoiceError(clubId: string): string | null {
  if (!clubId) {
    return 'Choose a Virgin Active club to continue.'
  }

  return isValidTimetableClubId(clubId)
    ? null
    : 'Choose a valid Virgin Active club.'
}

/** Picks the day to show: the chosen day, else the first day, or null for "all". */
function findActiveDayGroup<T extends { dateKey: string }>(
  groupedSessions: T[],
  activeDayKey: string,
): T | null {
  if (activeDayKey === 'all') {
    return null
  }

  return (
    groupedSessions.find((dayGroup) => dayGroup.dateKey === activeDayKey) ??
    groupedSessions[0] ??
    null
  )
}

/** Spinner card shown while the timetable is fetched. */
function TimetableLoadingNotice() {
  return (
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
  )
}

/** Error card with a retry button for a failed timetable fetch. */
function TimetableLoadError({
  message,
  onRetry,
}: Readonly<{ message: string; onRetry: () => void }>) {
  return (
    <div className="space-y-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
      <div className="space-y-1">
        <p className="font-semibold">We could not load the timetable.</p>
        <p>{message}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" tone="chip-rose" onClick={onRetry}>
          Try again
        </Button>
      </div>
    </div>
  )
}

/**
 * The chosen day's heading (or "All days") with its sessions, or a notice when
 * the filters hide them all. Renders nothing when no day is available.
 */
function TimetableDaySection({
  showAllDays,
  dayLabel,
  isEmpty,
  children,
}: Readonly<{
  showAllDays: boolean
  dayLabel: string | undefined
  isEmpty: boolean
  children: ReactNode
}>) {
  if (!showAllDays && !dayLabel) {
    return null
  }

  const title = showAllDays ? 'All days' : dayLabel
  const emptyText = showAllDays
    ? 'No sessions match the selected filters.'
    : 'No sessions match the selected filters for this day.'

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
      {isEmpty ? (
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
          {emptyText}
        </div>
      ) : (
        children
      )}
    </section>
  )
}

/**
 * Works out which gym the timetable is for. The profile's gym wins; a
 * logged-out visitor is treated as a Virgin Active member using the club
 * they picked.
 */
function resolveGymContext(
  user: { gymBrand?: string | null; gymName?: string | null } | null,
  selectedClubId: string,
) {
  const rawGymBrand = user?.gymBrand?.trim() ?? ''
  const rawGymName = user?.gymName?.trim() ?? ''
  const fallbackBrand = user ? '' : 'Virgin'

  return {
    rawGymBrand,
    rawGymName,
    effectiveGymBrand: rawGymBrand || fallbackBrand,
    activeGymName: rawGymName || selectedClubId.trim(),
  }
}

type AttendanceSubmitOptions = {
  attendanceForm: AttendanceFormState
  setAttendanceForm: Dispatch<SetStateAction<AttendanceFormState>>
  setAttendanceState: Dispatch<SetStateAction<AttendanceRecord>>
  attendanceAction: ReturnType<typeof resolveTimetableAttendanceAction>
  userId: string | undefined
}

/** Returns a handler that saves the open attendance form, then shows the sessions list. */
function useAttendanceSubmit({
  attendanceForm,
  setAttendanceForm,
  setAttendanceState,
  attendanceAction,
  userId,
}: AttendanceSubmitOptions) {
  const navigate = useNavigate()
  const savingRef = useRef(false)
  const pendingSession = attendanceForm.pendingSession
  const updateAttendanceForm = (patch: Partial<AttendanceFormState>) =>
    setAttendanceForm((current) => ({ ...current, ...patch }))

  return async () => {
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
        userId: userId,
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
}

type ClubChangeOptions = {
  isLoggedIn: boolean
  rawGymBrand: string
  rawGymName: string
  updateGymName: ReturnType<typeof useAuth>['updateGymName']
  /** Called once a valid club is chosen, before it is saved. */
  onClubSelected: (clubId: string) => void
}

/**
 * Handles picking a club: checks it, then saves it to the profile when
 * logged in, or to local storage otherwise.
 */
function useClubChange({
  isLoggedIn,
  rawGymBrand,
  rawGymName,
  updateGymName,
  onClubSelected,
}: ClubChangeOptions) {
  const [isChangingClub, setIsChangingClub] = useState(false)
  const [clubChangeMessage, setClubChangeMessage] = useState<string | null>(
    null,
  )

  const handleClubChange = async (value: string) => {
    const nextClubId = value.trim()

    const choiceError = getClubChoiceError(nextClubId)
    if (choiceError) {
      setClubChangeMessage(choiceError)
      return
    }

    setClubChangeMessage(null)
    onClubSelected(nextClubId)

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

  return { isChangingClub, clubChangeMessage, handleClubChange }
}

export function TimetablePage() {
  const { user, updateGymName } = useAuth()
  const isLoggedIn = Boolean(user)
  const [sessions, setSessions] = useState<TimetableSession[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [activeDayKey, setActiveDayKey] = useState('')
  const [activeInstructor, setActiveInstructor] = useState('all')
  const [activeClassName, setActiveClassName] = useState('all')
  const [attendanceState, setAttendanceState] = useStoredAttendanceState()
  const [attendanceForm, setAttendanceForm] = useState<AttendanceFormState>(
    () => createAttendanceFormState(),
  )
  const [selectedClubId, setSelectedClubId] = useState(() =>
    resolveInitialTimetableClubId(
      user?.gymName,
      readStoredTimetableClubId(globalThis.localStorage, TIMETABLE_CLUB_KEY),
    ),
  )
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [lastRefreshedAt, setLastRefreshedAt] = useState<string | null>(null)
  const classSelectRef = useRef<HTMLSelectElement | null>(null)
  const highlightClassFilter = useClassFilterPrefill(classSelectRef)

  const pendingSession = attendanceForm.pendingSession
  const updateAttendanceForm = (patch: Partial<AttendanceFormState>) =>
    setAttendanceForm((current) => ({ ...current, ...patch }))

  const { rawGymBrand, rawGymName, effectiveGymBrand, activeGymName } =
    resolveGymContext(user, selectedClubId)
  const isVirginBrand = effectiveGymBrand.toLowerCase() === 'virgin'
  const resolvedClubName = useResolvedClubName(isVirginBrand, activeGymName)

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
  useEffect(() => {
    if (rawGymName) {
      setSelectedClubId(rawGymName)
    }
  }, [rawGymName])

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
      () => cancelled,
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

  const activeDayGroup = findActiveDayGroup(groupedSessions, activeDayKey)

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

  const handleAttendanceSubmit = useAttendanceSubmit({
    attendanceForm,
    setAttendanceForm,
    setAttendanceState,
    attendanceAction,
    userId: user?.id,
  })

  const { isChangingClub, clubChangeMessage, handleClubChange } = useClubChange(
    {
      isLoggedIn,
      rawGymBrand,
      rawGymName,
      updateGymName,
      onClubSelected: (nextClubId) => {
        setSelectedClubId(nextClubId)
        setErrorMessage(null)
        setActiveDayKey('all')
        setActiveInstructor('all')
        setActiveClassName('all')
      },
    },
  )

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
  const hasLoaded = !isLoading && !errorMessage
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

          {isLoading ? <TimetableLoadingNotice /> : null}

          {!isLoading && errorMessage ? (
            <TimetableLoadError
              message={errorMessage}
              onRetry={handleRefreshTimetable}
            />
          ) : null}

          {hasLoaded && groupedSessions.length === 0 ? (
            <div className="rounded-none border-0 bg-transparent p-0 text-sm text-slate-600 md:rounded-2xl md:border md:border-slate-200 md:bg-slate-50 md:p-4">
              No timetable sessions were returned.
            </div>
          ) : null}

          {hasLoaded && groupedSessions.length > 0 ? (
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

              <TimetableDaySection
                showAllDays={showAllDays}
                dayLabel={activeDayGroup?.label}
                isEmpty={visibleSessions.length === 0}
              >
                {sessionList}
              </TimetableDaySection>
            </div>
          ) : null}
        </div>
      </PageCardLayout>
    </PageLayout>
  )
}
