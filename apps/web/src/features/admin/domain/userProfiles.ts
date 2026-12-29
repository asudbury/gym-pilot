import type { UserRole } from '@gym-pilot/types'
import { getDisplayRoles } from './adminUtils'
import type { AdminProfileRow } from './adminUtils'
import { textOrEmpty } from '../../../utils/formatUtils'

/** A user's profile as edited in the admin form. */
export type ProfileDraft = {
  name: string
  applicationName: string
  gymBrand: string
  gymName: string
  gymClubId?: string
  email?: string
  accountTier: string
  accessEndsAt: string
  isFrozen: boolean
  roles: UserRole[]
  trainerId: string | null
  mustChangePassword: boolean
}

/** Blank draft used when a profile has not been loaded into the editor yet. */
export const EMPTY_PROFILE_DRAFT: ProfileDraft = {
  name: '',
  applicationName: '',
  gymBrand: '',
  gymName: '',
  gymClubId: undefined,
  accountTier: 'free',
  accessEndsAt: '',
  isFrozen: false,
  roles: [],
  trainerId: null,
  mustChangePassword: false,
}

/** Fills the edit form from a saved profile. */
export function createInitialProfileDraft(
  profile: AdminProfileRow,
): ProfileDraft {
  return {
    name: profile.name,
    email: profile.email ?? '',
    applicationName: profile.applicationName ?? '',
    gymBrand: profile.gymBrand ?? '',
    gymName: profile.gymName ?? '',
    gymClubId: profile.gymName ?? undefined,
    accountTier: profile.accountTier ?? 'free',
    accessEndsAt: profile.accessEndsAt ?? '',
    isFrozen: profile.isFrozen,
    roles: [...profile.roles] as UserRole[],
    trainerId: profile.trainerId ?? null,
    mustChangePassword: profile.mustChangePassword,
  }
}

/**
 * Maps a raw profile row to an admin profile. The name falls back to the user
 * id, the email to `emailLookup`. `gymName` holds the club id.
 */
export function mapProfileRow(
  row: Record<string, unknown>,
  emailLookup: Map<string, string | null>,
): AdminProfileRow {
  const friendlyNameValue = row.friendly_name
  const emailValue = row.email

  return {
    id: textOrEmpty(row.user_id),
    name:
      typeof friendlyNameValue === 'string' && friendlyNameValue.trim()
        ? friendlyNameValue.trim()
        : textOrEmpty(row.user_id),
    roles: getDisplayRoles(Array.isArray(row.roles) ? row.roles : undefined),
    applicationName:
      typeof row.application_name === 'string' ? row.application_name : null,
    gymBrand: typeof row.gym_brand === 'string' ? row.gym_brand : null,
    gymName:
      typeof row.gym_club_id === 'number' ? String(row.gym_club_id) : null,
    accountTier:
      typeof row.account_tier === 'string' ? row.account_tier : 'free',
    accessEndsAt:
      typeof row.access_ends_at === 'string' ? row.access_ends_at : null,
    isFrozen: Boolean(row.is_frozen),
    email:
      typeof emailValue === 'string' && emailValue.trim()
        ? emailValue.trim()
        : (emailLookup.get(textOrEmpty(row.user_id)) ?? null),
    trainerId: typeof row.trainer_id === 'string' ? row.trainer_id : null,
    mustChangePassword: Boolean(row.must_change_password),
    lastLoggedInAt:
      typeof row.last_logged_in_at === 'string' ? row.last_logged_in_at : null,
    previousLastLoggedInAt:
      typeof row.previous_last_logged_in_at === 'string'
        ? row.previous_last_logged_in_at
        : null,
  }
}

/**
 * Maps profile rows for the user list. The list does not show the gym, so
 * `gymName` is always null.
 */
export function mapAdminProfileRows(
  rows: Array<Record<string, unknown>>,
  emailLookup: Map<string, string | null>,
): AdminProfileRow[] {
  return rows.map((row) => ({
    ...mapProfileRow(row, emailLookup),
    gymName: null,
  }))
}

/**
 * The trainers a user can be assigned to. A trainer can also pick themselves.
 */
export function resolveTrainerOptions(
  profile: AdminProfileRow,
  users: Array<{ id: string; name: string; roles: string[] }>,
) {
  const baseOptions = users.filter((user) => user.roles.includes('trainer'))

  if (!profile.roles.includes('trainer')) {
    return baseOptions
  }

  const alreadyHasSelfOption = baseOptions.some(
    (trainer) => trainer.id === profile.id,
  )

  if (alreadyHasSelfOption) {
    return baseOptions
  }

  return [{ id: profile.id, name: profile.name }, ...baseOptions]
}

/** Adds the role if it is missing, otherwise removes it. */
export function toggleRoleSelection(currentRoles: UserRole[], role: UserRole) {
  return currentRoles.includes(role)
    ? currentRoles.filter((value) => value !== role)
    : [...currentRoles, role]
}
