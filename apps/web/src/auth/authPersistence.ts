import type { AuthUser } from '../features/auth/domain/authTypes'

/**
 * Whether to write the session to storage. Never before the saved session has
 * loaded, and after that only if someone is, or has been, signed in, so that a
 * sign-out is saved too.
 */
export function shouldPersistAuthSession(
  hasHydrated: boolean,
  user: AuthUser | null,
  hadAuthenticatedUser: boolean,
) {
  if (!hasHydrated) {
    return false
  }

  return Boolean(user) || hadAuthenticatedUser
}
