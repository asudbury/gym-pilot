/**
 * Pure helpers that turn raw `gym_pilot_profile` and `gym_pilot_user_role`
 * rows into typed profile objects. Unknown or missing values become null,
 * false, "free" or an empty role list.
 */
import type { UserRole } from "@gym-pilot/types";
import type {
  SupabaseAccessTier,
  SupabaseProfile,
  SupabaseProfileSnapshot,
} from "./profileTypes";

const KNOWN_ROLES: ReadonlySet<string> = new Set([
  "admin",
  "trainer",
  "client",
  "guest",
]);
const PAID_TIERS: ReadonlySet<string> = new Set(["bronze", "silver", "gold"]);

/** " Gold " → "gold"; anything unrecognised → "free". */
export function normalizeProfileAccessTier(value: unknown): SupabaseAccessTier {
  const tier = typeof value === "string" ? value.trim().toLowerCase() : "";

  return PAID_TIERS.has(tier) ? (tier as SupabaseAccessTier) : "free";
}

/** Keeps only recognised role names. Never adds a default role. */
export function normalizeProfileRoles(roles: unknown): UserRole[] {
  return Array.isArray(roles)
    ? roles.filter((role): role is UserRole => KNOWN_ROLES.has(role))
    : [];
}

/** The roles in a set of `gym_pilot_user_role` rows. */
export function rolesFromRoleRows(rows: unknown): UserRole[] {
  return normalizeProfileRoles(
    (Array.isArray(rows) ? rows : []).map((row) =>
      row && typeof row === "object"
        ? (row as Record<string, unknown>).role
        : undefined,
    ),
  );
}

/** Groups `gym_pilot_user_role` rows by user id. */
export function groupRolesByUserId(rows: unknown): Map<string, UserRole[]> {
  const rowsByUser = new Map<string, unknown[]>();

  for (const row of Array.isArray(rows) ? rows : []) {
    const userId =
      row && typeof row === "object"
        ? (row as Record<string, unknown>).user_id
        : undefined;

    if (typeof userId === "string") {
      rowsByUser.set(userId, [...(rowsByUser.get(userId) ?? []), row]);
    }
  }

  return new Map(
    [...rowsByUser].map(([userId, userRows]) => [
      userId,
      rolesFromRoleRows(userRows),
    ]),
  );
}

/** The profile of a user who has not saved anything yet. */
export function createEmptyProfileSnapshot(): SupabaseProfileSnapshot {
  return {
    friendlyName: null,
    applicationName: null,
    gymBrand: null,
    email: null,
    gymName: null,
    gymClubId: null,
    accountTier: "free",
    accessEndsAt: null,
    isFrozen: false,
    lastLoggedInAt: null,
    previousLastLoggedInAt: null,
    mustChangePassword: false,
    termsAccepted: false,
    termsAcceptedAt: null,
    roles: [],
    trainerId: null,
  };
}

/** The value if it is text, otherwise null. */
function stringOrNull(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

/** A raw `gym_pilot_profile` row as a snapshot. */
export function normalizeProfileSnapshotRow(
  row: Record<string, unknown>,
): SupabaseProfileSnapshot {
  return {
    friendlyName: stringOrNull(row.friendly_name),
    applicationName: stringOrNull(row.application_name),
    gymBrand: stringOrNull(row.gym_brand),
    email: stringOrNull(row.email),
    gymName: stringOrNull(row.gym_name),
    gymClubId: stringOrNull(row.gym_club_id),
    accountTier: normalizeProfileAccessTier(row.account_tier),
    accessEndsAt: stringOrNull(row.access_ends_at),
    isFrozen: Boolean(row.is_frozen),
    lastLoggedInAt: stringOrNull(row.last_logged_in_at),
    previousLastLoggedInAt: stringOrNull(row.previous_last_logged_in_at),
    mustChangePassword: Boolean(row.must_change_password),
    termsAccepted: Boolean(row.terms_accepted),
    termsAcceptedAt: stringOrNull(row.terms_accepted_at),
    roles: normalizeProfileRoles(row.roles),
    trainerId: stringOrNull(row.trainer_id),
  };
}

/** A raw `gym_pilot_profile` row plus its roles, as a profile-list entry. */
export function profileRowToSupabaseProfile(
  row: Record<string, unknown> & { user_id: string },
  roles: UserRole[],
): SupabaseProfile {
  return {
    id: String(row.id),
    user_id: row.user_id,
    friendly_name: stringOrNull(row.friendly_name),
    application_name: stringOrNull(row.application_name),
    gym_brand: stringOrNull(row.gym_brand),
    gym_name: stringOrNull(row.gym_name),
    account_tier: normalizeProfileAccessTier(row.account_tier),
    access_ends_at: stringOrNull(row.access_ends_at),
    is_frozen: Boolean(row.is_frozen),
    roles,
    trainer_id: stringOrNull(row.trainer_id),
    must_change_password: Boolean(row.must_change_password),
    created_at: stringOrNull(row.created_at) ?? undefined,
    updated_at: stringOrNull(row.updated_at) ?? undefined,
  };
}
