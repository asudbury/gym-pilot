import {
  isOffline,
  listPendingSessions,
  logger,
  PENDING_SESSIONS_UPDATED_EVENT,
  syncPendingSessions,
} from '@gym-pilot/shared'
import { useCallback, useEffect, useState } from 'react'

/**
 * Tracks the sessions waiting on this device and uploads them when the app
 * opens, returns to the foreground or reconnects.
 */
export function usePendingSessions(userId: string | undefined) {
  const [count, setCount] = useState(0)
  const [offline, setOffline] = useState(isOffline)
  const [isSyncing, setIsSyncing] = useState(false)
  const [wasRejected, setWasRejected] = useState(false)

  const sync = useCallback(async () => {
    if (!userId || isOffline()) {
      return
    }

    setIsSyncing(true)
    try {
      const result = await syncPendingSessions(userId)
      setWasRejected(result.rejected)
      if (result.uploaded > 0) {
        window.dispatchEvent(
          new CustomEvent('gym-pilot-session-history-updated'),
        )
      }
    } catch (error) {
      logger.error('[PendingSessions] Sync failed', error)
    } finally {
      setIsSyncing(false)
    }
  }, [userId])

  useEffect(() => {
    if (!userId) {
      setCount(0)
      return
    }

    let isActive = true
    const refreshCount = async () => {
      try {
        const pending = await listPendingSessions(userId)
        if (isActive) {
          setCount(pending.length)
        }
      } catch (error) {
        logger.error('[PendingSessions] Could not read the queue', error)
      }
    }
    const handleConnectionChange = () => {
      setOffline(isOffline())
      void sync()
    }
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void sync()
      }
    }

    void refreshCount()
    void sync()

    window.addEventListener(PENDING_SESSIONS_UPDATED_EVENT, refreshCount)
    window.addEventListener('online', handleConnectionChange)
    window.addEventListener('offline', handleConnectionChange)
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      isActive = false
      window.removeEventListener(PENDING_SESSIONS_UPDATED_EVENT, refreshCount)
      window.removeEventListener('online', handleConnectionChange)
      window.removeEventListener('offline', handleConnectionChange)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [userId, sync])

  return { count, offline, isSyncing, wasRejected, sync }
}
