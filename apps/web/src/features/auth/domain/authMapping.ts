import type { User } from '@gym-pilot/types'
import type { AuthUser } from './authTypes'

/** Converts a user record to the signed-in user, filling in defaults. */
export function toAuthUser(user: User | null | undefined): AuthUser | null {
  if (!user) {
    return null
  }

  return {
    id: user.id,
    name: user.name,
    slug: user.slug,
    role: user.role ?? user.roles?.[0] ?? 'client',
    roles: user.roles ?? [],
    trainerId: user.trainerId ?? null,
    applicationName: user.applicationName ?? null,
    gymBrand: user.gymBrand ?? null,
    gymName: user.gymName ?? null,
    accountTier: user.accountTier ?? null,
    accessEndsAt: user.accessEndsAt ?? null,
    isFrozen: user.isFrozen ?? false,
    lastLoggedInAt: user.last_sign_in_at ?? null, // Map Supabase's last_sign_in_at to AuthUser's lastLoggedInAt
    email: null,
  }
}
