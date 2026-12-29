import { usePendingSessions } from '../features/pending-sessions/hooks/usePendingSessions'
import { useIsOffline } from '../hooks/useOnlineStatus'
import { Button } from './ui/Button'

const BAR_CLASSES =
  'block border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100'

/** Explains why sessions are still waiting to upload. */
function describeUploadState(offline: boolean, wasRejected: boolean): string {
  if (offline) {
    return "We'll upload when you're back online."
  }
  return wasRejected ? "The upload didn't go through." : 'Waiting to upload.'
}

/**
 * A bar under the header when the device is offline, or when sessions are
 * saved on this device but not yet uploaded.
 */
export function PendingSessionsNotice({
  userId,
}: Readonly<{
  userId: string | undefined
}>) {
  const { count, isSyncing, wasRejected, sync } = usePendingSessions(userId)
  const offline = useIsOffline()

  if (count === 0) {
    if (!offline) {
      return null
    }
    return (
      <output className={BAR_CLASSES}>
        <div className="mx-auto max-w-6xl">
          {userId
            ? "You're offline. You can still record sessions: they're saved on this device and upload when you're back online."
            : "You're offline. Signing in and loading new pages need a connection."}
        </div>
      </output>
    )
  }

  const saved = `${count} ${count === 1 ? 'session' : 'sessions'} saved on this device.`
  const detail = describeUploadState(offline, wasRejected)

  return (
    <output className={BAR_CLASSES}>
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
        <span>
          {saved} {detail}
        </span>
        {offline ? null : (
          <Button
            tone="chip"
            className="shrink-0"
            disabled={isSyncing}
            onClick={() => void sync()}
          >
            {isSyncing ? 'Uploading…' : 'Upload now'}
          </Button>
        )}
      </div>
    </output>
  )
}
