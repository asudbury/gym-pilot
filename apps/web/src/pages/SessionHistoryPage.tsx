import {
  deleteUserSession,
  getUserSessions,
  isNetworkError,
  isOffline,
  loadWorkoutHistoryItems,
  logger,
  type UserSession,
} from '@gym-pilot/shared'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import SessionActions from '../components/SessionActions'
import { SessionEntryCard } from '../components/session-history/SessionEntryCard'
import { SessionFilterBar } from '../components/session-history/SessionFilterBar'
import ActionButton from '../components/ui/ActionButton'
import { SkeletonCards } from '../components/ui/SkeletonCards'
import { StatusMessageNotification } from '../components/ui/StatusMessageNotification'
import { UndoToast } from '../components/ui/UndoToast'
import {
  canAccessPTSessions,
  canAccessTimetable,
} from '../features/dashboard/domain/capabilityResolution'
import {
  EMPTY_SESSION_FILTERS,
  filterSessionEntries,
  groupExerciseNamesBySession,
} from '../features/session-history/domain/sessionFilters'
import { sortSessionEntries } from '../features/session-history/domain/sessionHistoryViewModel'
import { useUndoableDelete } from '../features/session-history/hooks/useUndoableDelete'
import {
  findLastRepeatableSession,
  getRepeatSessionLink,
} from '../features/session-record/domain/repeatSession'
import { PageCardLayout } from '../layouts/PageCardLayout'
import { PageLayout } from '../layouts/PageLayout'

const HISTORY_UPDATED_EVENT = 'gym-pilot-session-history-updated'

/** Explains why the sessions did not load, allowing for being offline. */
function describeLoadError(error: { message: string }): string {
  return isOffline() || isNetworkError(error)
    ? "Your sessions can't be loaded without a connection."
    : error.message
}

/** Loads the user's sessions and reloads them when another screen changes them. */
function useSessionEntries(userId: string | null) {
  const [entries, setEntries] = useState<UserSession[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const loadEntries = useCallback(async () => {
    if (userId == null) {
      setEntries([])
      setErrorMessage(null)
      setIsLoading(false)
      return
    }

    try {
      const { data, error } = await getUserSessions(userId)
      if (error) {
        setErrorMessage(describeLoadError(error))
        return
      }
      setEntries(sortSessionEntries(data ?? []))
      setErrorMessage(null)
    } catch (error) {
      setErrorMessage(String(error))
    } finally {
      setIsLoading(false)
    }
  }, [userId])

  useEffect(() => {
    void loadEntries()

    const handleHistoryUpdated = () => {
      void loadEntries()
    }
    globalThis.addEventListener(HISTORY_UPDATED_EVENT, handleHistoryUpdated)
    return () =>
      globalThis.removeEventListener(
        HISTORY_UPDATED_EVENT,
        handleHistoryUpdated,
      )
  }, [loadEntries])

  return { entries, isLoading, errorMessage, setErrorMessage, loadEntries }
}

/** Exercise names per session, so the search can find sessions by exercise. */
function useExerciseNames(userId: string | null) {
  const [names, setNames] = useState(() => new Map<string, string[]>())

  useEffect(() => {
    if (!userId) {
      return
    }

    let isActive = true
    loadWorkoutHistoryItems(userId)
      .then((items) => {
        if (isActive) {
          setNames(groupExerciseNamesBySession(items))
        }
      })
      .catch((error: unknown) => {
        // Search still works on names and notes without these.
        logger.warn('[SessionHistoryPage] Could not load exercises', error)
      })

    return () => {
      isActive = false
    }
  }, [userId])

  return names
}

/** The user's recorded sessions, with search and filters. */
export function SessionHistoryPage() {
  const { user } = useAuth()
  const userId = user?.id ?? null
  const { entries, isLoading, errorMessage, setErrorMessage, loadEntries } =
    useSessionEntries(userId)
  const exerciseNames = useExerciseNames(userId)
  const [filters, setFilters] = useState(EMPTY_SESSION_FILTERS)

  const commitDelete = useCallback(
    async (entryId: string) => {
      try {
        const { error } = await deleteUserSession(entryId, userId ?? '')
        if (error) {
          setErrorMessage(`Couldn't delete the session: ${error.message}`)
        }
      } catch (error) {
        setErrorMessage(String(error))
      }
      await loadEntries()
    },
    [userId, loadEntries, setErrorMessage],
  )
  const { pendingId, requestDelete, undo } = useUndoableDelete(commitDelete)

  const visibleEntries = useMemo(
    () => entries.filter((entry) => entry.id !== pendingId),
    [entries, pendingId],
  )
  const shownEntries = useMemo(
    () => filterSessionEntries(visibleEntries, filters, exerciseNames),
    [visibleEntries, filters, exerciseNames],
  )
  const lastRepeatable = findLastRepeatableSession(visibleEntries)
  const repeatLastLink = lastRepeatable
    ? getRepeatSessionLink(lastRepeatable)
    : null

  const renderList = () => {
    if (isLoading) {
      return <SkeletonCards label="Loading your sessions…" />
    }
    if (visibleEntries.length === 0) {
      return errorMessage ? null : (
        <StatusMessageNotification
          message="No session entries yet."
          tone="info"
          className="mb-3"
        />
      )
    }

    return (
      <>
        <SessionFilterBar
          filters={filters}
          onChange={setFilters}
          shownCount={shownEntries.length}
          totalCount={visibleEntries.length}
        />
        {shownEntries.length === 0 ? (
          <StatusMessageNotification
            message="No sessions match these filters."
            tone="info"
            className="mb-3"
          />
        ) : (
          <div className="space-y-3">
            {shownEntries.map((entry) => (
              <SessionEntryCard
                key={entry.id}
                entry={entry}
                onDelete={requestDelete}
                repeatLink={getRepeatSessionLink(entry)}
              />
            ))}
          </div>
        )}
      </>
    )
  }

  return (
    <PageLayout className="max-w-6xl">
      <PageCardLayout
        title="Session History"
        subtitle="Session History"
        description=""
        icon="calendar"
      >
        <SessionActions
          showViewSessionsButton={false}
          showClassSessionAction={canAccessTimetable(user)}
          showPTSessionAction={canAccessPTSessions(user)}
          showViewWorkoutsTemplateButton={true}
        />
        {repeatLastLink ? (
          <div className="mt-3 px-4">
            <ActionButton
              icon="clipboard"
              label="Repeat last session"
              mobileLabel="Repeat last"
              tone="default"
              to={repeatLastLink}
            />
          </div>
        ) : null}
        <div className="mt-4">
          {errorMessage ? (
            <StatusMessageNotification
              message={errorMessage}
              tone="error"
              className="mb-3"
            />
          ) : null}
          {renderList()}
        </div>
      </PageCardLayout>
      {pendingId ? (
        <UndoToast message="Session deleted." onUndo={undo} />
      ) : null}
    </PageLayout>
  )
}
