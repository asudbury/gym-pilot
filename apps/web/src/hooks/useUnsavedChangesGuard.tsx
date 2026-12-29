import {
  useCallback,
  useContext,
  useEffect,
  useRef,
  type RefObject,
} from 'react'
import { UNSAFE_DataRouterContext, useBlocker } from 'react-router-dom'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'

type PromptProps = {
  when: boolean
  bypassRef: RefObject<boolean>
  message: string
}

/** Asks before an in-app navigation away. Needs a data router for useBlocker. */
function BlockedNavigationDialog({
  when,
  bypassRef,
  message,
}: Readonly<PromptProps>) {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      when &&
      !bypassRef.current &&
      (currentLocation.pathname !== nextLocation.pathname ||
        currentLocation.search !== nextLocation.search),
  )

  return (
    <ConfirmDialog
      isOpen={blocker.state === 'blocked'}
      title="Leave without saving?"
      message={message}
      confirmLabel="Leave"
      cancelLabel="Stay"
      onConfirm={() => blocker.proceed?.()}
      onCancel={() => blocker.reset?.()}
    />
  )
}

/** Asks before leaving a page with unsaved changes. */
function UnsavedChangesPrompt({ when, bypassRef, message }: PromptProps) {
  // Closing the tab or reloading: the browser shows its own warning.
  useEffect(() => {
    if (!when) {
      return
    }

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!bypassRef.current) {
        event.preventDefault()
      }
    }

    globalThis.addEventListener('beforeunload', handleBeforeUnload)
    return () =>
      globalThis.removeEventListener('beforeunload', handleBeforeUnload)
  }, [when, bypassRef])

  // useBlocker throws outside a data router (for example in tests that use
  // MemoryRouter), so only mount it when one is present.
  const dataRouter = useContext(UNSAFE_DataRouterContext)
  return dataRouter ? (
    <BlockedNavigationDialog
      when={when}
      bypassRef={bypassRef}
      message={message}
    />
  ) : null
}

/**
 * Warns before leaving a page with unsaved changes, both for links inside the
 * app and for closing or reloading the tab.
 *
 * Render `prompt` somewhere in the page. Call `allowLeave()` just before
 * navigating away on purpose (after saving, or after the user confirmed
 * cancelling), so that navigation is not blocked.
 */
export function useUnsavedChangesGuard(
  isDirty: boolean,
  message = 'Your changes have not been saved.',
) {
  const bypassRef = useRef(false)
  const allowLeave = useCallback(() => {
    bypassRef.current = true
  }, [])

  return {
    prompt: (
      <UnsavedChangesPrompt
        when={isDirty}
        bypassRef={bypassRef}
        message={message}
      />
    ),
    allowLeave,
  }
}
