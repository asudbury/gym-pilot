export type TimetableSession = {
  id?: number | string
  classId?: number | string
  className?: string | null
  room?: string | null
  status?: string | null
  instructorId?: number | string | null
  instructorName?: string | null
  capacity?: number | null
  booked?: number | null
  waitlistCapacity?: number | null
  waitlistCount?: number | null
  startTime?: string | null
  endTime?: string | null
}

type TimetableDayGroup = {
  dateKey: string
  label: string
  sessions: TimetableSession[]
}

export type TimetableViewModel = {
  groupedSessions: TimetableDayGroup[]
  instructorOptions: string[]
  classOptions: string[]
  visibleSessions: TimetableSession[]
}

export type TimetableHeaderViewModel = {
  title: string
  subtitle: string
  description?: string
  showIcon: boolean
}

type TimetableAttendanceOption = {
  kind: 'attended' | 'taught'
  label: string
}

export type TimetableAttendanceAction = {
  canShow: boolean
  kind: 'attended' | 'taught' | null
  label: string
  completedLabel: string
  options: TimetableAttendanceOption[]
}

export type TimetableClubSelectionViewModel = {
  showPicker: boolean
  helperText: string
}

export function resolveTimetableClubSelectionViewModel(input: {
  gymBrand?: string | null
  gymName?: string | null
}): TimetableClubSelectionViewModel {
  const rawGymBrand = input.gymBrand?.trim() ?? ''
  const isVirginBrand = rawGymBrand.toLowerCase() === 'virgin'

  if (!rawGymBrand) {
    return {
      showPicker: true,
      helperText: 'Select a Virgin Active club to view the timetable.',
    }
  }

  if (!isVirginBrand) {
    return {
      showPicker: false,
      helperText: 'Club switching is available for Virgin Active accounts.',
    }
  }

  return {
    showPicker: true,
    helperText:
      'Switch clubs to load a different timetable without leaving this screen.',
  }
}

export function resolveAttendanceRoleLabel(
  attendanceType: 'attended' | 'taught' | null | undefined,
): string {
  return attendanceType === 'taught' ? 'Taught' : 'Attended'
}

export function resolveTimetableErrorMessage(input: {
  status?: number | null
  statusText?: string | null
  details?: string | null
}): string {
  const status = input.status == null ? '' : String(input.status)
  const statusText = input.statusText?.trim()
  const details = input.details?.trim()

  const summary = details
    ? `${details}.`
    : 'The timetable service could not be reached.'

  if (status && statusText) {
    return `We could not load the timetable (HTTP ${status} ${statusText}). ${summary}`
  }

  if (status) {
    return `We could not load the timetable (HTTP ${status}). ${summary}`
  }

  return `We could not load the timetable. ${summary}`
}

export function resolveTimetableAttendanceAction(
  role?: string | null,
  roles?: Array<string | null | undefined> | null,
): TimetableAttendanceAction {
  const normalizedRoles = new Set(
    [role, ...(roles ?? [])]
      .filter((value): value is string => Boolean(value))
      .map((value) => value.trim().toLowerCase()),
  )

  const hasClientRole = normalizedRoles.has('client')
  const hasTrainerRole = normalizedRoles.has('trainer')

  if (hasClientRole && hasTrainerRole) {
    return {
      canShow: true,
      kind: null,
      label: 'Record session',
      completedLabel: 'Saved',
      options: [
        { kind: 'attended', label: 'I attended' },
        { kind: 'taught', label: 'I taught' },
      ],
    }
  }

  if (hasTrainerRole) {
    return {
      canShow: true,
      kind: 'taught',
      label: 'Record session',
      completedLabel: 'Saved',
      options: [{ kind: 'taught', label: 'I taught' }],
    }
  }

  if (hasClientRole) {
    return {
      canShow: true,
      kind: 'attended',
      label: 'Record session',
      completedLabel: 'Saved',
      options: [{ kind: 'attended', label: 'I attended' }],
    }
  }

  return {
    canShow: false,
    kind: null,
    label: '',
    completedLabel: '',
    options: [],
  }
}

/**
 * The gym name to show. Virgin clubs are stored by numeric club ID, so show
 * the looked-up club name for those when there is one.
 */
function resolveDisplayGymName(
  rawGymName: string,
  isVirginBrand: boolean,
  resolvedClubName: string,
): string {
  if (!rawGymName) {
    return 'Gym not selected'
  }
  if (isVirginBrand && /^\d+$/.test(rawGymName)) {
    return resolvedClubName || rawGymName
  }
  return rawGymName
}

export function resolveTimetableHeaderViewModel(input: {
  gymBrand?: string | null
  gymName?: string | null
  resolvedClubName?: string | null
}): TimetableHeaderViewModel {
  const rawGymBrand = input.gymBrand?.trim() ?? ''
  const rawGymName = input.gymName?.trim() ?? ''
  const resolvedClubName = input.resolvedClubName?.trim() ?? ''
  const isVirginBrand = rawGymBrand.toLowerCase() === 'virgin'
  const hasGymDetails = Boolean(rawGymBrand || rawGymName)

  const displayGymName = resolveDisplayGymName(
    rawGymName,
    isVirginBrand,
    resolvedClubName,
  )

  const subtitle = hasGymDetails
    ? [rawGymBrand, displayGymName].filter(Boolean).join(' ').trim()
    : 'Gym not selected'

  return {
    title: 'Timetable',
    subtitle,
    description: hasGymDetails ? undefined : 'Select a gym to view sessions.',
    showIcon: hasGymDetails,
  }
}

export function resolveNextActiveDayKey(
  currentActiveDayKey: string,
  groupedSessions: Array<{ dateKey: string }>,
) {
  if (currentActiveDayKey === 'all') {
    return 'all'
  }

  if (
    currentActiveDayKey &&
    groupedSessions.some((dayGroup) => dayGroup.dateKey === currentActiveDayKey)
  ) {
    return currentActiveDayKey
  }

  return groupedSessions[0]?.dateKey ?? ''
}

export function resolveTimetableViewModel(input: {
  sessions: TimetableSession[]
  activeDayKey: string
  activeInstructor: string
  activeClassName: string
}): TimetableViewModel {
  const groupedSessions = input.sessions.reduce<
    Map<string, TimetableSession[]>
  >((groups, session) => {
    const startTime = session.startTime ?? ''
    const parsed = new Date(startTime)
    const dateKey = Number.isNaN(parsed.getTime())
      ? 'unknown'
      : parsed.toISOString().slice(0, 10)
    const existing = groups.get(dateKey) ?? []
    existing.push(session)
    groups.set(dateKey, existing)
    return groups
  }, new Map())

  const orderedGroups = Array.from(groupedSessions.entries())
    .sort(([leftKey], [rightKey]) => leftKey.localeCompare(rightKey))
    .map(([dateKey, daySessions]) => ({
      dateKey,
      label: formatTimetableDateLabel(daySessions[0]?.startTime ?? null),
      sessions: daySessions.toSorted(compareSessions),
    }))

  const instructorOptions = Array.from(
    new Set(
      input.sessions.flatMap((session) => {
        const hasClass = Boolean(session.className?.trim())
        if (!hasClass) {
          return []
        }

        const name = session.instructorName?.trim()
        if (name) {
          return [name]
        }
        return session.instructorId == null
          ? []
          : [String(session.instructorId)]
      }),
    ),
  ).sort((left, right) => left.localeCompare(right))

  const classOptions = Array.from(
    new Set(
      input.sessions.flatMap((session) =>
        session.className?.trim() ? [session.className.trim()] : [],
      ),
    ),
  ).sort((left, right) => left.localeCompare(right))

  const activeDayGroup =
    input.activeDayKey === 'all'
      ? null
      : (orderedGroups.find(
          (dayGroup) => dayGroup.dateKey === input.activeDayKey,
        ) ??
        orderedGroups[0] ??
        null)

  const visibleSessions = (
    input.activeDayKey === 'all'
      ? orderedGroups.flatMap((dayGroup) => dayGroup.sessions)
      : (activeDayGroup?.sessions ?? [])
  )
    .filter((session) => {
      const matchesInstructor =
        input.activeInstructor === 'all'
          ? true
          : (() => {
              const instructorName = session.instructorName?.trim() ?? ''
              const instructorId =
                session.instructorId == null ? '' : String(session.instructorId)
              return (
                instructorName === input.activeInstructor ||
                instructorId === input.activeInstructor
              )
            })()

      const matchesClass =
        input.activeClassName === 'all'
          ? true
          : (session.className?.trim() ?? '') === input.activeClassName

      return matchesInstructor && matchesClass
    })
    .sort((left, right) => compareSessions(left, right))

  return {
    groupedSessions: orderedGroups,
    instructorOptions,
    classOptions,
    visibleSessions,
  }
}

function compareSessions(left: TimetableSession, right: TimetableSession) {
  const leftTime = left.startTime ?? ''
  const rightTime = right.startTime ?? ''
  const timeOrder = leftTime.localeCompare(rightTime)

  if (timeOrder !== 0) {
    return timeOrder
  }

  const leftName = (left.className ?? '').toLocaleLowerCase()
  const rightName = (right.className ?? '').toLocaleLowerCase()
  return leftName.localeCompare(rightName)
}

export function formatTimetableDateLabel(value: string | null | undefined) {
  if (!value) {
    return 'Unknown date'
  }

  const parsed = new Date(value)

  if (Number.isNaN(parsed.getTime())) {
    return 'Unknown date'
  }

  return new Intl.DateTimeFormat(undefined, {
    timeZone: 'UTC',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(parsed)
}

export function formatTimetableTimeLabel(value: string | null | undefined) {
  if (!value) {
    return 'Time TBD'
  }

  const parsed = new Date(value)

  if (Number.isNaN(parsed.getTime())) {
    return value
  }

  return new Intl.DateTimeFormat(undefined, {
    timeZone: 'UTC',
    hour: 'numeric',
    minute: '2-digit',
  }).format(parsed)
}

export function formatTimetableAvailability(session: TimetableSession) {
  const booked = typeof session.booked === 'number' ? session.booked : null
  const capacity =
    typeof session.capacity === 'number' ? session.capacity : null

  if (booked !== null && capacity !== null) {
    return `${booked}/${capacity} booked`
  }

  return 'Availability unavailable'
}

export function isPastTimetableSession(session: TimetableSession) {
  if (!session.startTime) {
    return false
  }

  const parsed = new Date(session.startTime)
  if (Number.isNaN(parsed.getTime())) {
    return false
  }

  return parsed.getTime() < Date.now()
}
