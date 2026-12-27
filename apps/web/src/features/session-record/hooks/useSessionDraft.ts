import { useEffect, useRef, useState } from 'react'
import {
  clearSessionDraft,
  getSessionDraftKey,
  readSessionDraft,
  writeSessionDraft,
  type SessionDraft,
  type SessionDraftFields,
} from '../domain/sessionDraft'
import type { SessionType } from '../domain/sessionConstruction'

type SessionDraftOptions = {
  userId: string | undefined
  sessionType: SessionType
  fields: SessionDraftFields
  /** Puts a restored draft back into the form. */
  onRestore: (draft: SessionDraft) => void
  /** Skip restoring, for example when repeating an earlier session. */
  skipRestore: boolean
}

/**
 * Keeps the session being recorded on this device, so a reload, a locked
 * phone or a wrong tap does not lose it. Restores it once when the page opens.
 */
export function useSessionDraft({
  userId,
  sessionType,
  fields,
  onRestore,
  skipRestore,
}: SessionDraftOptions) {
  const [restoredAt, setRestoredAt] = useState<string | null>(null)
  const restoreCheckedRef = useRef(false)
  const key = userId ? getSessionDraftKey(userId, sessionType) : null

  // Runs before the save effect below, so an empty form never overwrites the
  // draft before it has been restored.
  useEffect(() => {
    if (!key || restoreCheckedRef.current) {
      return
    }

    restoreCheckedRef.current = true
    const draft = skipRestore
      ? null
      : readSessionDraft(globalThis.localStorage, key)
    if (draft) {
      onRestore(draft)
      setRestoredAt(draft.savedAt)
    }
  }, [key, skipRestore, onRestore])

  useEffect(() => {
    if (key && restoreCheckedRef.current) {
      writeSessionDraft(globalThis.localStorage, key, fields)
    }
  }, [key, fields])

  const clearDraft = () => {
    if (key) {
      clearSessionDraft(globalThis.localStorage, key)
    }
    setRestoredAt(null)
  }

  return { restoredAt, clearDraft }
}
