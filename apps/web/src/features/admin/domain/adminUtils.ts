import type { UserRole } from '@gym-pilot/types'
import { normalizeUserRoles } from '@gym-pilot/shared'

export type AdminProfileRow = {
  id: string
  name: string
  applicationName?: string | null
  roles: UserRole[]
  email?: string | null
  trainerId?: string | null
  gymBrand?: string | null
  gymName?: string | null
  accountTier?: string | null
  accessEndsAt?: string | null
  isFrozen: boolean
  mustChangePassword: boolean
  lastLoggedInAt?: string | null
  previousLastLoggedInAt?: string | null
}

export type AdminActionCard = {
  title: string
  description: string
  href: string
  label: string
}

export const adminCards: AdminActionCard[] = [
  {
    title: 'Preferences',
    description: 'Manage your preferences.',
    href: '/preferences',
    label: 'Preferences',
  },
  {
    title: 'Manage users',
    description: 'Add, edit, or remove users from the application.',
    href: '/admin/users',
    label: 'Manage users',
  },
  {
    title: 'App settings',
    description:
      'Update login, messaging, and logging settings for the whole application.',
    href: '/admin/app-settings',
    label: 'App settings',
  },
  {
    title: 'Database',
    description: "Manage the application's database.",
    href: '/admin/database',
    label: 'Database',
  },
  {
    title: 'Logs',
    description:
      'Inspect persisted error and audit events for the application.',
    href: '/admin/logs/error',
    label: 'Logs',
  },
]

export const availableAdminRoles: UserRole[] = ['admin', 'trainer', 'client']

export function getDisplayEmail(email?: string | null): string {
  return email?.trim() ? email.trim() : 'No email available'
}

export function getDisplayRoles(
  roles?: string[] | null,
  fallbackRole?: UserRole,
): UserRole[] {
  return normalizeUserRoles(roles, fallbackRole)
}
