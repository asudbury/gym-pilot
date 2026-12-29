import type { User, UserRole } from '@gym-pilot/types'
import type { AuthUser } from './authTypes'
import { hasAccessToRole } from './authTypes'
import { toAuthUser } from './authMapping'
import { resolvePersistedUserId } from './authState'

/** The user with this id as an auth user, or null when there is none. */
export function resolveLoginAuthUser(users: User[], userId: string) {
  const selectedUser = users.find((item) => item.id === userId)
  return selectedUser ? toAuthUser(selectedUser) : null
}

/** The user with a new name and matching slug, or null when signed out. */
export function resolveAuthUserProfileNameUpdate(
  user: AuthUser | null,
  friendlyName: string,
) {
  if (!user) {
    return null
  }

  const trimmedName = friendlyName.trim()
  const slug =
    trimmedName
      .toLowerCase()
      .trim()
      .replaceAll(/[^a-z0-9]+/g, '-') || 'user'

  return {
    user: {
      ...user,
      name: trimmedName,
      slug,
    },
    persistedUserId: resolvePersistedUserId(user),
  }
}

/** The user with a new application name, or null when signed out. */
export function resolveAuthUserApplicationNameUpdate(
  user: AuthUser | null,
  applicationName: string,
) {
  if (!user) {
    return null
  }

  const trimmedName = applicationName.trim()

  return {
    user: {
      ...user,
      applicationName: trimmedName || null,
    },
    persistedUserId: resolvePersistedUserId(user),
  }
}

/**
 * The user with a new gym brand, or null when signed out. The gym is cleared
 * unless the brand is Virgin, the only one with clubs.
 */
export function resolveAuthUserGymBrandUpdate(
  user: AuthUser | null,
  gymBrand: string,
) {
  if (!user) {
    return null
  }

  const trimmedValue = gymBrand.trim()
  const previousGymName = user.gymName ?? null
  const isVirginBrand = trimmedValue.toLowerCase() === 'virgin'

  return {
    user: {
      ...user,
      gymBrand: trimmedValue || null,
      gymName: isVirginBrand ? (user.gymName ?? previousGymName) : null,
    },
    persistedUserId: resolvePersistedUserId(user),
    isVirginBrand,
    previousGymName,
  }
}

/**
 * The user with a new gym, or null when signed out. Only Virgin members can
 * have one; `gymBrand` defaults to the user's own.
 */
export function resolveAuthUserGymNameUpdate(
  user: AuthUser | null,
  gymName: string,
  gymBrand?: string | null,
) {
  if (!user) {
    return null
  }

  const trimmedValue = gymName.trim()
  const resolvedBrand = (gymBrand ?? user?.gymBrand ?? '').trim().toLowerCase()
  const isVirginBrand = resolvedBrand === 'virgin'

  return {
    user: {
      ...user,
      gymName: isVirginBrand && trimmedValue ? trimmedValue : null,
    },
    persistedUserId: resolvePersistedUserId(user),
  }
}

/** Whether someone is signed in and has one of the required roles. */
export function resolveAuthAccessState(
  user: AuthUser | null,
  requiredRole: UserRole | UserRole[],
) {
  return {
    isAuthenticated: user !== null,
    hasAccess: hasAccessToRole(user, requiredRole, false),
  }
}
