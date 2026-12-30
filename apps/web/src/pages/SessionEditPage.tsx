import type { UserSession } from '@gym-pilot/shared'
import {
  getUserSession,
  getUserSessionWorkoutItemsForSession,
  saveWorkoutItemsForSession,
  updateUserSession,
  type UserSessionWorkoutItem,
} from '@gym-pilot/shared'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { OptionSelector } from '../components/OptionSelector'
import { RatingSelector } from '../components/RatingSelector'
import { SessionWorkoutEditor } from '../components/SessionWorkoutEditor'
import { Button } from '../components/ui/Button'
import { StatusMessageNotification } from '../components/ui/StatusMessageNotification'
import { DesktopOnly } from '../components/visibility/DeviceVisibility'
import {
  formatDateTimeLocalInputValueFromValue,
  toUtcIsoStringFromLocalInputValue,
} from '../dateTimeFormatter'
import {
  getSessionEntryRating,
  getSessionEntryTitle,
} from '../features/session-history/domain/sessionHistoryViewModel'
import { useChangeTracker } from '../hooks/useChangeTracker'
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard'
import { PageCardLayout } from '../layouts/PageCardLayout'
import { PageLayout } from '../layouts/PageLayout'

/**
 * A session's saved exercises. Throws when they cannot be loaded, because
 * saving the form without them would delete them.
 */
async function loadWorkoutItems(sessionId: string) {
  const { data, error } = await getUserSessionWorkoutItemsForSession(sessionId)
  if (error) {
    throw new Error(`Could not load the exercises: ${error.message}`)
  }
  return data ?? []
}

/**
 * The id a session's exercises are stored under. Class sessions have no
 * `session_id`, so theirs use the row's own id.
 */
function getWorkoutSessionId(session: UserSession) {
  return session.session_id ?? session.id
}

/** Form for editing a recorded session. */
export function SessionEditPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { entryId } = useParams<{ entryId: string }>()
  const [entry, setEntry] = useState<UserSession | null>(null)
  const [attendanceType, setAttendanceType] = useState<'attended' | 'taught'>(
    'attended',
  )
  const [notes, setNotes] = useState('')
  const [rating, setRating] = useState<number | null>(null)
  const [durationMinutes, setDurationMinutes] = useState<number | null>(null)
  const [sessionName, setSessionName] = useState('')
  const [startedAt, setStartedAt] = useState('')
  const [workoutItems, setWorkoutItems] = useState<
    Partial<UserSessionWorkoutItem>[]
  >([])
  const [isSaving, setIsSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const userId = user?.id ?? null
  const { isDirty, markClean } = useChangeTracker({
    attendanceType,
    notes,
    rating,
    durationMinutes,
    startedAt,
    sessionName,
    workoutItems,
  })
  const { prompt: unsavedChangesPrompt, allowLeave } =
    useUnsavedChangesGuard(isDirty)

  useEffect(() => {
    if (!entryId) {
      return
    }

    let isActive = true

    void (async () => {
      try {
        const { data: nextEntry, error } = await getUserSession(
          entryId,
          userId || '',
        )
        if (error) {
          throw new Error(`Could not load the session: ${error.message}`)
        }

        if (!isActive) {
          return
        }

        const nextItems = nextEntry
          ? await loadWorkoutItems(getWorkoutSessionId(nextEntry))
          : []
        if (!isActive) {
          return
        }

        setEntry(nextEntry)
        if (nextEntry) {
          const loaded = {
            attendanceType:
              nextEntry.attendance_type === 'taught'
                ? ('taught' as const)
                : ('attended' as const),
            notes: nextEntry.notes ?? '',
            rating: getSessionEntryRating(nextEntry),
            durationMinutes: nextEntry.duration_minutes ?? null,
            startedAt: formatDateTimeLocalInputValueFromValue(
              nextEntry.start_at,
            ),
            sessionName: nextEntry.class_name ?? '',
            workoutItems: nextItems,
          }
          setAttendanceType(loaded.attendanceType)
          setNotes(loaded.notes)
          setRating(loaded.rating)
          setDurationMinutes(loaded.durationMinutes)
          setStartedAt(loaded.startedAt)
          setSessionName(loaded.sessionName)
          setWorkoutItems(loaded.workoutItems)
          markClean(loaded)
        }

        setErrorMessage(null)
      } catch (error) {
        if (!isActive) {
          return
        }

        setErrorMessage(String(error))
      }
    })()

    return () => {
      isActive = false
    }
  }, [entryId, userId, markClean])

  const pageTitle = useMemo(() => {
    if (!entry) {
      return 'Edit session'
    }

    return getSessionEntryTitle(entry)
  }, [entry])

  const handleSave = async () => {
    if (!entry) {
      return
    }

    setIsSaving(true)
    setErrorMessage(null)

    try {
      const normalizedRating = getSessionEntryRating({
        ...entry,
        rating: rating ?? entry.rating,
      })

      const nextEntry = {
        ...entry,
        attendance_type: attendanceType,
        notes: notes.trim() ? notes.trim() : null,
        rating: normalizedRating,
        duration_minutes: durationMinutes ?? entry.duration_minutes ?? null,
        start_at:
          toUtcIsoStringFromLocalInputValue(startedAt) || entry.start_at || '',
        class_name:
          entry.session_type === 'solo'
            ? sessionName.trim() || null
            : (entry.class_name ?? null),
        updated_at: new Date().toISOString(),
      }

      if (userId) {
        const workoutSaveResult = await saveWorkoutItemsForSession(
          getWorkoutSessionId(entry),
          workoutItems,
          userId,
        )

        if (!workoutSaveResult.success) {
          throw (
            workoutSaveResult.error ?? new Error('Could not save workout items')
          )
        }
      }

      const { error } = await updateUserSession(nextEntry)
      if (error) {
        throw new Error(`Could not save the session: ${error.message}`)
      }
      allowLeave()
      void navigate(-1)
    } catch (error) {
      setErrorMessage(String(error))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <PageLayout className="max-w-4xl">
      <PageCardLayout
        title="Edit session"
        subtitle={pageTitle}
        description=""
        icon="edit"
      >
        {entry ? (
          <div className="m-0 bg-white p-0 sm:m-4 sm:rounded-2xl sm:border sm:border-slate-200 sm:p-4">
            {entry.session_type === 'solo' ? null : (
              <div className="mt-4 flex flex-col gap-2">
                <span className="text-sm font-medium text-slate-700">Role</span>
                <OptionSelector
                  options={['attended', 'taught'] as const}
                  value={attendanceType}
                  onChange={setAttendanceType}
                  getLabel={(option) =>
                    option === 'attended' ? 'Attended' : 'Taught'
                  }
                />
              </div>
            )}

            {entry.session_type === 'solo' ? (
              <label className="mt-4 flex flex-col gap-1 text-sm text-slate-700">
                <span className="font-medium">Name</span>
                <input
                  type="text"
                  value={sessionName}
                  onChange={(event) => setSessionName(event.target.value)}
                  className="rounded-2xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 shadow-sm"
                />
              </label>
            ) : null}

            <label className="mt-4 flex flex-col gap-1 text-sm text-slate-700">
              <span className="font-medium">Start time</span>
              <input
                type="datetime-local"
                value={startedAt}
                onChange={(event) => setStartedAt(event.target.value)}
                className="rounded-2xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 shadow-sm"
              />
            </label>

            <label className="mt-4 flex flex-col gap-1 text-sm text-slate-700">
              <span className="font-medium">Duration (minutes)</span>
              <input
                type="number"
                min="0"
                value={durationMinutes ?? ''}
                onChange={(event) => {
                  const nextValue = event.target.value
                  setDurationMinutes(
                    nextValue === '' ? null : Number(nextValue),
                  )
                }}
                placeholder="Optional"
                className="rounded-2xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 shadow-sm"
              />
            </label>

            <DesktopOnly>
              <div className="mt-4 flex flex-col gap-2">
                <span className="text-sm font-medium text-slate-700">
                  Rating
                </span>
                <RatingSelector value={rating} onChange={setRating} />
              </div>

              <label className="mt-4 flex flex-col gap-1 text-sm text-slate-700">
                <span className="font-medium">Notes</span>
                <textarea
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  rows={4}
                  placeholder="Add any notes about this session"
                  className="rounded-2xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 shadow-sm"
                />
              </label>
            </DesktopOnly>

            <div className="mt-3">
              <SessionWorkoutEditor
                items={workoutItems}
                onChange={setWorkoutItems}
              />
            </div>

            <div className="mt-6 flex flex-col gap-2">
              <div className="flex flex-wrap gap-2">
                <Button
                  tone="emerald"
                  onClick={handleSave}
                  isLoading={isSaving}
                >
                  Save changes
                </Button>
                <Button tone="default" onClick={() => navigate(-1)}>
                  Cancel
                </Button>
              </div>
              {errorMessage ? (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700">
                  {errorMessage}
                </div>
              ) : null}
            </div>
          </div>
        ) : (
          <StatusMessageNotification message={errorMessage} tone="error" />
        )}
      </PageCardLayout>
      {unsavedChangesPrompt}
    </PageLayout>
  )
}
