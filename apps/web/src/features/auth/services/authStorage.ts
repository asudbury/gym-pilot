import type { StorageLike } from '../../../utils/browserStorage'
import type { AuthUser } from '../domain/authTypes'
import {
  loadAuthSessionWithRepository,
  saveAuthSessionWithRepository,
} from './authRepository'

const CURRENT_USER_ID_STORAGE_KEY = 'gym-pilot-current-user-id'
const LOGOUT_PENDING_STORAGE_KEY = 'gym-pilot-auth-logout-pending'

/** The browser's session storage, or null when there is no window. */
function getSessionStorage(): StorageLike | null {
  if (typeof window === 'undefined') {
    return null
  }

  return globalThis.sessionStorage
}

/** The saved signed-in user, or null. */
export async function readStoredSession(): Promise<AuthUser | null> {
  return loadAuthSessionWithRepository()
}

/** Saves the signed-in user; null removes the saved one. */
export async function persistSession(user: AuthUser | null) {
  await saveAuthSessionWithRepository(user)
}

/** Saves the user id for this tab; null removes it. */
export function persistCurrentUserId(
  userId: string | null,
  storage: StorageLike | null = getSessionStorage(),
) {
  if (!storage) {
    return
  }

  if (userId) {
    storage.setItem(CURRENT_USER_ID_STORAGE_KEY, userId)
    return
  }

  storage.removeItem(CURRENT_USER_ID_STORAGE_KEY)
}

/** Whether a sign-out has started but not finished in this tab. */
export function readLogoutPending(
  storage: StorageLike | null = getSessionStorage(),
) {
  return storage?.getItem(LOGOUT_PENDING_STORAGE_KEY) === 'true'
}

/** Records whether a sign-out is under way in this tab. */
export function persistLogoutPending(
  isPending: boolean,
  storage: StorageLike | null = getSessionStorage(),
) {
  if (!storage) {
    return
  }

  if (isPending) {
    storage.setItem(LOGOUT_PENDING_STORAGE_KEY, 'true')
    return
  }

  storage.removeItem(LOGOUT_PENDING_STORAGE_KEY)
}
