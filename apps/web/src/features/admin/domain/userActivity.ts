import { getDisplayEmail, getDisplayRoles } from './adminUtils'
import type { UserRole } from '@gym-pilot/types'
import { textOrEmpty } from '../../../utils/formatUtils'

/** One activity event of a user. */
export type UserActivityRowViewModel = {
  id: string
  eventType: string
  createdAt: string
  eventData: Record<string, unknown>
}

/** The user whose activity is on show. */
export type UserActivityProfileViewModel = {
  id: string
  name: string
  email: string | null
  roles: UserRole[]
  lastLoggedInAt: string | null
  previousLastLoggedInAt: string | null
}

/** Shapes a profile row and its activity rows for the user activity page. */
export function resolveUserActivityViewModel(
  profileRow: Record<string, unknown> | null | undefined,
  activityRows: Array<Record<string, unknown>>,
  emailLookup: Map<string, string | null>,
) {
  const profile = profileRow
    ? {
        id: textOrEmpty(profileRow.user_id),
        name:
          typeof profileRow.friendly_name === 'string' &&
          profileRow.friendly_name.trim()
            ? profileRow.friendly_name.trim()
            : textOrEmpty(profileRow.user_id),
        email: emailLookup.get(textOrEmpty(profileRow.user_id)) ?? null,
        roles: getDisplayRoles(
          Array.isArray(profileRow.roles) ? profileRow.roles : undefined,
        ),
        lastLoggedInAt:
          typeof profileRow.last_logged_in_at === 'string'
            ? profileRow.last_logged_in_at
            : null,
        previousLastLoggedInAt:
          typeof profileRow.previous_last_logged_in_at === 'string'
            ? profileRow.previous_last_logged_in_at
            : null,
      }
    : null

  return {
    profile,
    activityRows: activityRows.map((row) => ({
      id: textOrEmpty(row.id),
      eventType:
        typeof row.event_type === 'string' ? row.event_type : 'activity',
      createdAt: typeof row.created_at === 'string' ? row.created_at : '',
      eventData:
        row.event_data &&
        typeof row.event_data === 'object' &&
        !Array.isArray(row.event_data)
          ? (row.event_data as Record<string, unknown>)
          : {},
    })),
    profileEmailLabel: profile ? getDisplayEmail(profile.email) : null,
  }
}
