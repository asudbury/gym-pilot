import type { AuthUser } from './authTypes'
import { isUserAccessBlocked } from './authTypes'

/** True for a signed-in user whose access is not blocked. */
export function resolveIsAuthenticated(user: AuthUser | null | undefined) {
  return Boolean(user && !isUserAccessBlocked(user))
}

/** The user id to save, or null when signed out. */
export function resolvePersistedUserId(user: AuthUser | null | undefined) {
  return user?.id ?? null
}
