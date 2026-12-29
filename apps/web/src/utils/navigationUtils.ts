import type { ReactNode } from 'react'
import type { UserRole } from '@gym-pilot/types'
import type { DecorativeIconName } from '../components/ui/DecorativeIcon'
import { getExercisePath, getExerciseSlug } from './exerciseRouteUtils'
import { findExerciseById } from '@gym-pilot/shared'
import { isVisibleForTierAndDevice } from '../features/visibility/domain/tierDeviceVisibility'
import type { DeviceType } from '../features/visibility/domain/tierDeviceVisibility'
import { navigationMeta } from './navigationMeta'

/** Props for `NavigationMenuItem`. */
export type NavigationMenuItemProps = {
  to: string
  children: ReactNode
  onClick?: () => void
  className?: string
  icon?: DecorativeIconName
}

/** An entry in a navigation menu. */
export type NavigationMenuListItem = {
  to: string
  label: ReactNode
  onClick?: () => void
  className?: string
  icon?: DecorativeIconName
}

/** Props for `NavigationMenuList`. */
export type NavigationMenuListProps = {
  items: NavigationMenuListItem[]
  className?: string
}

/** Who the menu is for, and how its items look and behave. */
export type BuildNavigationMenuItemsOptions = {
  onItemClick?: () => void
  itemClassName?: string
  isAuthenticated?: boolean
  showTimetable?: boolean
  userRoles?: UserRole[]
  tier?: string | null
  deviceType?: DeviceType
}

type NavigationMeta = (typeof navigationMeta)[number]

/** True when the item needs no role, or the user has one of the roles it needs. */
function hasRequiredRole(
  requiredRole: NavigationMeta['requiredRole'],
  userRoles: UserRole[],
): boolean {
  if (!requiredRole) {
    return true
  }
  const required = Array.isArray(requiredRole) ? requiredRole : [requiredRole]
  return required.some((role: UserRole) => userRoles.includes(role))
}

/** The menu entries this user can see on this device. */
export function buildNavigationMenuItems({
  onItemClick,
  itemClassName,
  isAuthenticated = false,
  showTimetable = true,
  userRoles = [],
  tier = 'free',
  deviceType = 'desktop',
}: BuildNavigationMenuItemsOptions): NavigationMenuListItem[] {
  const isVisible = (meta: NavigationMeta) =>
    (!meta.requireAuth || isAuthenticated) &&
    isVisibleForTierAndDevice(tier, deviceType, meta.visibility) &&
    hasRequiredRole(meta.requiredRole, userRoles) &&
    (!meta.requireClubId || showTimetable)

  return navigationMeta.filter(isVisible).map((meta) => ({
    to: meta.to,
    label: meta.label,
    onClick: onItemClick,
    className: itemClassName,
    icon: meta.icon,
  }))
}

/**
 * Copies the full link to an exercise's page. Rejects if the clipboard is
 * unavailable.
 */
export async function copyExerciseLinkToClipboard(
  exerciseId: string,
): Promise<void> {
  const exercise = findExerciseById(exerciseId)
  const slug = exercise ? getExerciseSlug(exercise) : exerciseId
  const path = exercise ? getExercisePath(exercise) : `/exercise/${slug}`
  const baseUrl = new URL(
    import.meta.env.BASE_URL || '/',
    globalThis.location.origin,
  )
  baseUrl.hash = path

  // Rejects where the Clipboard API is unavailable; callers show that as a failed copy.
  await navigator.clipboard.writeText(baseUrl.toString())
}
