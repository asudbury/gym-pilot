import { usePendingSessions } from '../features/pending-sessions/hooks/usePendingSessions'
import { Button } from './ui/Button'

/** Tells the user about sessions saved on this device but not yet uploaded. */
function describeUploadState(offline: boolean, wasRejected: boolean): string {
  if (offline) {
    return "We'll upload when you're back online."
  }
  return wasRejected ? "The upload didn't go through." : 'Waiting to upload.'
}

export function PendingSessionsNotice({
  userId,
}: Readonly<{
  userId: string | undefined
}>) {
  const { count, offline, isSyncing, wasRejected, sync } =
    usePendingSessions(userId)

  if (count === 0) {
    return null
  }

  const saved = `${count} ${count === 1 ? 'session' : 'sessions'} saved on this device.`
  const detail = describeUploadState(offline, wasRejected)

  return (
    <output className="block border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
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
