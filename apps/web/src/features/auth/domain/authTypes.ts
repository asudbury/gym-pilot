import type { User, UserRole } from '@gym-pilot/types'

/** The signed-in user. */
export type AuthUser = Pick<
  User,
  | 'id'
  | 'name'
  | 'slug'
  | 'role'
  | 'roles'
  | 'trainerId'
  | 'applicationName'
  | 'gymBrand'
  | 'gymName'
  | 'accountTier'
  | 'accessEndsAt'
  | 'isFrozen'
> & {
  email?: string | null
  lastLoggedInAt?: string | null
  previousLastLoggedInAt?: string | null
}

/**
 * True when the account is frozen or its access has ended. An end date that
 * cannot be read does not block access.
 */
export function isUserAccessBlocked(user: AuthUser | null | undefined) {
  if (!user) {
    return false
  }

  if (user.isFrozen) {
    return true
  }

  if (!user.accessEndsAt) {
    return false
  }

  const parsedDate = new Date(user.accessEndsAt)

  if (Number.isNaN(parsedDate.getTime())) {
    return false
  }

  return parsedDate.getTime() <= Date.now()
}

/**
 * Whether the user has one of the required roles. Admins have them all; blocked
 * users have none.
 */
export function hasAccessToRole(
  user: AuthUser | null | undefined,
  requiredRole: UserRole | UserRole[],
  isBypassEnabled: boolean,
) {
  if (isBypassEnabled) {
    return true
  }

  if (!user || isUserAccessBlocked(user)) {
    return false
  }

  const fallbackRoles = user.role ? [user.role] : []
  const userRoles =
    Array.isArray(user.roles) && user.roles.length > 0
      ? user.roles.filter((role): role is UserRole =>
          ['admin', 'trainer', 'client', 'guest'].includes(role),
        )
      : fallbackRoles

  if (userRoles.includes('admin')) {
    return true
  }

  const requiredRoles = Array.isArray(requiredRole)
    ? requiredRole
    : [requiredRole]

  return requiredRoles.some((role) => userRoles.includes(role))
}
