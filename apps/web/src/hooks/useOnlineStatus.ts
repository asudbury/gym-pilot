import { isOffline } from '@gym-pilot/shared'
import { useSyncExternalStore } from 'react'

/**
 * Calls `onChange` when the connection drops or returns. Returns the
 * unsubscribe function.
 */
function subscribe(onChange: () => void) {
  globalThis.addEventListener('online', onChange)
  globalThis.addEventListener('offline', onChange)
  return () => {
    globalThis.removeEventListener('online', onChange)
    globalThis.removeEventListener('offline', onChange)
  }
}

const getOffline = () => isOffline()
const getServerOffline = () => false

/** True while the browser reports no network connection. */
export function useIsOffline(): boolean {
  return useSyncExternalStore(subscribe, getOffline, getServerOffline)
}
