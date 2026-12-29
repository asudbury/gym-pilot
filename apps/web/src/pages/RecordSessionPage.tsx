import {
  logger,
  saveSessionOrQueue,
  useUsers,
  type UserSessionWorkoutItem,
} from '@gym-pilot/shared'
import { useCallback, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { PageCard } from '../components/PageCard'
import { RatingSelector } from '../components/RatingSelector'
import { RestTimer } from '../components/RestTimer'
import { SessionWorkoutEditor } from '../components/SessionWorkoutEditor'
import { Heading1, UpperCaseParagraph } from '../components/Typography'
import { Button } from '../components/ui/Button'
import { DecorativeIcon } from '../components/ui/DecorativeIcon'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { StatusMessageNotification } from '../components/ui/StatusMessageNotification'
import {
  DesktopOnly,
  MobileOnly,
} from '../components/visibility/DeviceVisibility'
import { appTokens } from '../constants/tokens'
import {
  formatDateTimeForDisplay,
  formatDateTimeLocalInputValue,
} from '../dateTimeFormatter'
import type { SessionDraft } from '../features/session-record/domain/sessionDraft'
import { hasDraftContent } from '../features/session-record/domain/sessionDraft'
import { useLastPerformance } from '../features/session-record/hooks/useLastPerformance'
import {
  useRepeatSession,
  type RepeatedSession,
} from '../features/session-record/hooks/useRepeatSession'
import { useSessionDraft } from '../features/session-record/hooks/useSessionDraft'
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard'
import { PageLayout } from '../layouts/PageLayout'
import {
  buildUserSession,
  resolveInitialSessionType,
  type SessionType,
} from '../features/session-record/domain/sessionConstruction'

const SESSION_TITLES: Record<SessionType, string> = {
  solo: 'Solo session',
  class: 'Class session',
  personal_training: 'PT session',
}

/** Form for recording a session. */
export function RecordSessionPage() {
  const { user } = useAuth()
  const { users } = useUsers()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const trainers = users.filter((candidate) =>
    candidate.roles.includes('trainer'),
  )

  // The user list needs a connection, so fall back to the signed-in user.
  const trainer =
    trainers.find((trainer) => trainer.id === user?.id) ??
    (user?.roles?.includes('trainer') ? user : undefined)

  const sessionType = resolveInitialSessionType(searchParams.get('type'))
  const repeatSessionId = searchParams.get('repeat')
  const [startAt, setStartAt] = useState(() =>
    formatDateTimeLocalInputValue(new Date()),
  )
  const [rating, setRating] = useState<number | null>(null)
  const [duration, setDuration] = useState<number | undefined>(undefined)
  const [name, setName] = useState('')
  const [activeKwh, setActiveKwh] = useState('')
  const [notes, setNotes] = useState('')
  const [workoutItems, setWorkoutItems] = useState<
    Partial<UserSessionWorkoutItem>[]
  >([])
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [isConfirmingCancel, setIsConfirmingCancel] = useState(false)

  const userSessionId = useMemo(() => crypto.randomUUID(), [])
  const lastPerformance = useLastPerformance(user?.id)

  const draftFields = useMemo(
    () => ({
      name,
      startAt,
      duration,
      activeKwh,
      notes,
      rating,
      workoutItems,
    }),
    [name, startAt, duration, activeKwh, notes, rating, workoutItems],
  )
  const isDirty = hasDraftContent(draftFields)

  const restoreDraft = useCallback((draft: SessionDraft) => {
    setName(draft.name)
    setStartAt(draft.startAt)
    setDuration(draft.duration)
    setActiveKwh(draft.activeKwh)
    setNotes(draft.notes)
    setRating(draft.rating)
    setWorkoutItems(draft.workoutItems)
  }, [])
  const { restoredAt, clearDraft } = useSessionDraft({
    userId: user?.id,
    sessionType,
    fields: draftFields,
    onRestore: restoreDraft,
    skipRestore: Boolean(repeatSessionId),
  })

  const copyRepeatedSession = useCallback((repeated: RepeatedSession) => {
    if (repeated.session.session_type === 'solo') {
      setName(repeated.session.class_name ?? '')
    }
    setWorkoutItems(repeated.workoutItems)
  }, [])
  const repeat = useRepeatSession(
    repeatSessionId,
    user?.id,
    copyRepeatedSession,
  )

  const { prompt: unsavedChangesPrompt, allowLeave } = useUnsavedChangesGuard(
    isDirty,
    "This session hasn't been recorded yet. It stays on this device as a draft, so you can finish it later.",
  )

  const startFresh = () => {
    clearDraft()
    restoreDraft({
      savedAt: '',
      name: '',
      startAt: formatDateTimeLocalInputValue(new Date()),
      duration: undefined,
      activeKwh: '',
      notes: '',
      rating: null,
      workoutItems: [],
    })
  }

  const leavePage = () => {
    allowLeave()
    void navigate(-1)
  }

  const handleCancel = () => {
    if (isDirty) {
      setIsConfirmingCancel(true)
      return
    }
    leavePage()
  }

  const handleSubmit = async () => {
    if (!startAt || !user) {
      setError('Provide start time and be signed in.')
      return
    }

    setIsSaving(true)
    setError(null)

    try {
      if (sessionType === 'personal_training' && !trainer) {
        setError('Select a trainer before recording a PT session.')
        return
      }

      const userSession = buildUserSession({
        sessionId: userSessionId,
        userId: user.id,
        sessionType,
        name,
        startAt,
        duration,
        notes,
        rating,
        activeKwh,
        trainerId: trainer?.id ?? null,
        trainerName: trainer?.name ?? null,
      })

      await saveSessionOrQueue(userSession, workoutItems, user.id)

      clearDraft()
      leavePage()
    } catch (err: unknown) {
      logger.error('[RecordSessionPage] Failed to record session', err)
      setError(err)
    } finally {
      setIsSaving(false)
    }
  }

  const title = SESSION_TITLES[sessionType]

  return (
    <PageLayout className="max-w-4xl">
      <PageCard padding="spacious">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <DecorativeIcon icon="calendar" />
            <div>
              <UpperCaseParagraph>Record a session</UpperCaseParagraph>
              <Heading1 className="mt-2">{title}</Heading1>
            </div>
          </div>
          {/* <BackLink to="/" label="Back to dashboard" /> */}
        </div>

        {restoredAt ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
            <span>
              Restored your unsaved session from{' '}
              {formatDateTimeForDisplay(restoredAt)}.
            </span>
            <Button tone="chip" onClick={startFresh}>
              Start fresh
            </Button>
          </div>
        ) : null}

        {repeatSessionId && repeat.isLoading ? (
          <p className="mt-4 text-sm text-slate-600">
            Copying your earlier session…
          </p>
        ) : null}
        {repeat.error ? (
          <StatusMessageNotification
            message={repeat.error}
            tone="error"
            className="mt-4"
          />
        ) : null}

        <div>
          <div className="m-0 bg-white p-0 sm:m-4 sm:rounded-2xl sm:border sm:border-slate-200 sm:p-4">
            {sessionType === 'personal_training' ? (
              <label className="mt-4 block text-sm text-slate-700">
                <span className="font-medium">Trainer</span>
                <p>{trainer?.name ?? 'Select a trainer'}</p>
              </label>
            ) : null}

            {sessionType === 'solo' ? (
              <label className="mt-4 block text-sm text-slate-700">
                <span className="font-medium pl-1">
                  Name of session (optional)
                </span>
                <input
                  type="text"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  className={`${appTokens.input} mt-1 w-full`}
                />
              </label>
            ) : null}

            <label className="mt-4 block text-sm text-slate-700">
              <span className="font-medium pl-1">Start time</span>
              <input
                type="datetime-local"
                value={startAt}
                onChange={(event) => setStartAt(event.target.value)}
                className={`${appTokens.input} mt-1 w-full`}
              />
            </label>

            <label className="mt-4 block text-sm text-slate-700">
              <span className="font-medium pl-1">Duration (minutes)</span>
              <input
                type="number"
                value={duration ?? ''}
                onChange={(event) => {
                  const nextValue = event.target.value
                  setDuration(nextValue === '' ? undefined : Number(nextValue))
                }}
                className={`${appTokens.input} mt-1 w-full`}
              />
            </label>

            <label className="mt-4 block text-sm text-slate-700">
              <span className="font-medium pl-1">Active kWh</span>
              <input
                type="number"
                value={activeKwh}
                onChange={(event) => setActiveKwh(event.target.value)}
                className={`${appTokens.input} mt-1 w-full`}
                inputMode="numeric"
                pattern="[0-9]*"
              />
            </label>

            <MobileOnly>
              <details className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold text-slate-700">
                  <span>Session notes and rating</span>
                  <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    Tap to edit
                  </span>
                </summary>
                <div className="mt-4 space-y-4">
                  <div className="text-sm text-slate-700">
                    <span className="font-medium">Rating</span>
                    <div className="mt-2 overflow-x-auto">
                      <RatingSelector value={rating} onChange={setRating} />
                    </div>
                  </div>

                  <label className="block text-sm text-slate-700">
                    <span className="font-medium">Notes</span>
                    <textarea
                      value={notes}
                      onChange={(event) => setNotes(event.target.value)}
                      rows={4}
                      className={`${appTokens.input} mt-1 w-full`}
                      placeholder="Add any notes for this session"
                    />
                  </label>
                </div>
              </details>
            </MobileOnly>

            <DesktopOnly>
              <div className="mt-4 block text-sm text-slate-700">
                <span className="font-medium pl-1">Rating</span>
                <div className="mt-2">
                  <RatingSelector value={rating} onChange={setRating} />
                </div>
              </div>
            </DesktopOnly>

            <DesktopOnly>
              <label className="mt-4 block text-sm text-slate-700">
                <span className="font-medium pl-1">Notes</span>
                <textarea
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  rows={4}
                  className={`${appTokens.input} mt-1 w-full`}
                  placeholder="Add any notes for this session"
                />
              </label>
            </DesktopOnly>

            <div className="mt-4 block text-sm text-slate-700">
              <div className="text-sm font-medium text-slate-700 pl-1 mt-1">
                <Button onClick={() => navigate('/')} tone="default">
                  Pick workout template
                </Button>
              </div>

              <RestTimer className="mt-3" />

              <div className="mt-3">
                <SessionWorkoutEditor
                  items={workoutItems}
                  onChange={setWorkoutItems}
                  lastPerformance={lastPerformance}
                />
              </div>
            </div>

            {error ? (
              <StatusMessageNotification
                message={error}
                tone="error"
                className="mt-2"
              />
            ) : null}

            <div className="mt-6 flex flex-wrap gap-2">
              <Button onClick={handleSubmit} tone="emerald" disabled={isSaving}>
                <span className="inline-flex items-center gap-2 pl-2">
                  {isSaving ? (
                    <>
                      <DecorativeIcon icon="spinner" />
                      <span>Recording…</span>
                    </>
                  ) : (
                    'Record session'
                  )}
                </span>
              </Button>
              <Button onClick={handleCancel} tone="default">
                Cancel
              </Button>
            </div>
          </div>
        </div>
      </PageCard>

      {unsavedChangesPrompt}
      <ConfirmDialog
        isOpen={isConfirmingCancel}
        title="Discard this session?"
        message="What you've entered will be deleted."
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        onConfirm={() => {
          setIsConfirmingCancel(false)
          clearDraft()
          leavePage()
        }}
        onCancel={() => setIsConfirmingCancel(false)}
      />
    </PageLayout>
  )
}
