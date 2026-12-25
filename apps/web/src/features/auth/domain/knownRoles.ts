import type { User } from '@gym-pilot/types'
import type { AuthUser } from './authTypes'

/**
 * Keeps the signed-in user's last known roles until the user list has loaded.
 * Roles come from that list, so without it everyone would briefly be a client.
 *
 * @param nextUser - The user just resolved from the Supabase session.
 * @param currentUser - The user the app is already showing, if any.
 * @param users - The loaded user list, which is empty while loading.
 */
export function keepKnownRoles(
  nextUser: AuthUser,
  currentUser: AuthUser | null,
  users: User[],
): AuthUser {
  if (
    currentUser?.id !== nextUser.id ||
    users.some((user) => user.id === nextUser.id)
  ) {
    return nextUser
  }

  return {
    ...nextUser,
    role: currentUser.role,
    roles: currentUser.roles,
    trainerId: currentUser.trainerId,
  }
}
