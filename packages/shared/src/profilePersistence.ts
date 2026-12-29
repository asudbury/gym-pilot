/**
 * Reads and writes one user's profile (`gym_pilot_profile`) and roles
 * (`gym_pilot_user_role`).
 *
 * Reads go through the snapshot cache in profileCache.ts. Every write clears
 * that cache for the user. Writes are silently skipped when signed out; when
 * `userId` is omitted, the signed-in user is used.
 */
import type { UserRole } from "@gym-pilot/types";
import type { SupabaseClient } from "@supabase/supabase-js";
import { TableNames } from "./dataServices/tableNames";
import { logger } from "./logging";
import {
  getCachedProfileSnapshot,
  invalidateSupabaseProfileCache,
} from "./profileCache";
import {
  createEmptyProfileSnapshot,
  normalizeProfileSnapshotRow,
  rolesFromRoleRows,
} from "./profileNormalization";
import type {
  SupabaseAccessTier,
  SupabaseProfileSnapshot,
  SupabaseProfileUpdatePayload,
} from "./profileTypes";
import { getSupabaseClient } from "./supabase";
import { getAuthenticatedUserId } from "./supabaseAuth";
import { normalizeUserRoles } from "./utils";

/** The client and the target user id, or null when there is no user. */
async function resolveTarget(userId?: string, client = getSupabaseClient()) {
  if (!client) {
    return null;
  }

  const resolvedUserId = userId || (await getAuthenticatedUserId(client));
  return resolvedUserId ? { client, userId: resolvedUserId } : null;
}

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

/**
 * The full profile for a user (default: the signed-in user). Comes from the
 * cache when possible. Returns an empty snapshot when signed out or when the
 * read fails.
 */
export async function loadSupabaseProfileSnapshot(
  userId?: string,
): Promise<SupabaseProfileSnapshot> {
  const target = await resolveTarget(userId);

  if (!target) {
    return createEmptyProfileSnapshot();
  }

  return getCachedProfileSnapshot(target.userId, async () => {
    const { data, error } = await target.client
      .from(TableNames.Profile)
      .select("*")
      .eq("user_id", target.userId)
      .maybeSingle();

    if (error) {
      logger.warn("[Supabase] Could not load profile snapshot", error);
      return { snapshot: createEmptyProfileSnapshot(), cacheable: false };
    }

    return {
      snapshot: data
        ? normalizeProfileSnapshotRow(data as Record<string, unknown>)
        : createEmptyProfileSnapshot(),
      cacheable: true,
    };
  });
}

/** Loads the signed-in user's name. */
export async function loadSupabaseProfileName(): Promise<string | null> {
  return (await loadSupabaseProfileSnapshot()).friendlyName;
}

/** Loads the signed-in user's name for the app. */
export async function loadSupabaseApplicationName(): Promise<string | null> {
  return (await loadSupabaseProfileSnapshot()).applicationName;
}

/** Loads the signed-in user's gym brand. */
export async function loadSupabaseGymBrand(): Promise<string | null> {
  return (await loadSupabaseProfileSnapshot()).gymBrand;
}

/** Loads the signed-in user's gym. */
export async function loadSupabaseGymName(): Promise<string | null> {
  return (await loadSupabaseProfileSnapshot()).gymName;
}

/** Whether a user, by default the signed-in one, has accepted the terms. */
export async function loadSupabaseProfileTermsAcceptance(
  userId?: string,
): Promise<boolean> {
  return (await loadSupabaseProfileSnapshot(userId)).termsAccepted;
}

/** Whether a user, by default the signed-in one, must change their password. */
export async function loadSupabaseProfileFlag(
  _flag: "must_change_password",
  userId?: string,
): Promise<boolean> {
  return (await loadSupabaseProfileSnapshot(userId)).mustChangePassword;
}

/** The signed-in user's last and previous sign-in times. */
export async function loadSupabaseProfileLoginHistory(): Promise<{
  lastLoggedInAt: string | null;
  previousLastLoggedInAt: string | null;
}> {
  const { lastLoggedInAt, previousLastLoggedInAt } =
    await loadSupabaseProfileSnapshot();
  return { lastLoggedInAt, previousLastLoggedInAt };
}

/**
 * The user's tier and access settings, and whether they are blocked: frozen
 * accounts are blocked first, then accounts whose access end date has passed.
 */
export async function loadSupabaseProfileAccessState(userId?: string): Promise<{
  accountTier: SupabaseAccessTier;
  accessEndsAt: string | null;
  isFrozen: boolean;
  isBlocked: boolean;
  blockReason: "frozen" | "expired" | null;
}> {
  const { accountTier, accessEndsAt, isFrozen } =
    await loadSupabaseProfileSnapshot(userId);
  const isExpired = Boolean(
    accessEndsAt && new Date(accessEndsAt).getTime() < Date.now(),
  );
  const expiredReason = isExpired ? "expired" : null;
  const blockReason = isFrozen ? "frozen" : expiredReason;

  return {
    accountTier,
    accessEndsAt,
    isFrozen,
    isBlocked: blockReason !== null,
    blockReason,
  };
}

/** The user's roles. Returns [] when Supabase is unavailable or the read fails. */
export async function loadSupabaseProfileRoles(
  userId: string,
): Promise<UserRole[]> {
  const client = getSupabaseClient();

  if (!client) {
    return [];
  }

  const { data, error } = await client
    .from(TableNames.UserRole)
    .select("user_id, role")
    .eq("user_id", userId);

  if (error) {
    logger.warn("[Supabase] Could not load user roles", error);
    return [];
  }

  return rolesFromRoleRows(data);
}

// ---------------------------------------------------------------------------
// Writes
// ---------------------------------------------------------------------------

/**
 * Upserts `fields` into the user's profile row and clears their cached
 * snapshot. Errors are logged; with `throwOnError` they are also thrown.
 */
async function upsertProfileFields(
  fields: SupabaseProfileUpdatePayload,
  description: string,
  {
    userId,
    throwOnError = false,
  }: { userId?: string; throwOnError?: boolean } = {},
) {
  const target = await resolveTarget(userId);

  if (!target) {
    return;
  }

  const { error } = await target.client
    .from(TableNames.Profile)
    .upsert({ user_id: target.userId, ...fields }, { onConflict: "user_id" });

  if (error) {
    logger.error(`[Supabase] Could not save ${description}`, error);

    if (throwOnError) {
      throw error;
    }
    return;
  }

  await invalidateSupabaseProfileCache(target.userId);
}

/** Saves any profile columns. Unlike the other savers, this throws on error. */
export async function saveSupabaseProfile(
  payload: SupabaseProfileUpdatePayload,
  userId?: string,
) {
  await upsertProfileFields(payload, "profile", { userId, throwOnError: true });
}

/** Saves a user's name, by default the signed-in user's. */
export async function saveSupabaseProfileName(
  friendlyName: string | null,
  userId?: string,
) {
  await upsertProfileFields({ friendly_name: friendlyName }, "profile name", {
    userId,
  });
}

/**
 * Saves the email on a user's profile. Does not change the address they sign in
 * with.
 */
export async function saveSupabaseProfileEmail(
  email: string | null,
  userId?: string,
) {
  await upsertProfileFields({ email }, "profile email", { userId });
}

/** Saves for the signed-in user only. */
export async function saveSupabaseApplicationName(
  applicationName: string | null,
) {
  await upsertProfileFields(
    { application_name: applicationName },
    "application name",
  );
}

/** Saves for the signed-in user only. */
export async function saveSupabaseGymBrand(gymBrand: string | null) {
  await upsertProfileFields({ gym_brand: gymBrand }, "gym brand");
}

/** Saves for the signed-in user only. Also sets the brand (null if omitted). */
export async function saveSupabaseGymName(
  gymName: string | null,
  gymBrand?: string | null,
) {
  await upsertProfileFields(
    { gym_name: gymName, gym_brand: gymBrand ?? null },
    "gym name",
  );
}

/** Saves a user's account tier, access end date and frozen state. */
export async function saveSupabaseProfileAccessSettings(
  accountTier: string | null,
  accessEndsAt: string | null,
  isFrozen: boolean,
  userId?: string,
) {
  await upsertProfileFields(
    {
      account_tier: accountTier,
      access_ends_at: accessEndsAt,
      is_frozen: isFrozen,
    },
    "profile access settings",
    { userId },
  );
}

/** Saves whether a user must change their password. */
export async function saveSupabaseProfileFlag(
  _flag: "must_change_password",
  value: boolean,
  userId?: string,
) {
  await upsertProfileFields({ must_change_password: value }, "profile flag", {
    userId,
  });
}

/** Records acceptance (with the current time) or clears it. */
export async function saveSupabaseProfileTermsAcceptance(
  accepted: boolean,
  userId?: string,
) {
  await upsertProfileFields(
    {
      terms_accepted: accepted,
      terms_accepted_at: accepted ? new Date().toISOString() : null,
    },
    "profile terms acceptance",
    { userId },
  );
}

/** Whether both lists hold the same roles, in any order. */
function sameRoles(current: UserRole[], next: UserRole[]): boolean {
  const currentSet = new Set(current);
  return (
    current.length === next.length && next.every((role) => currentSet.has(role))
  );
}

/**
 * Replaces the user's roles in `gym_pilot_user_role` (delete, then insert).
 * Does nothing when the roles are unchanged.
 *
 * @param clientOverride - A client to write with, such as the admin
 *   create-user page's non-persisting client.
 */
export async function saveSupabaseProfileRoles(
  roles: string[] | UserRole | null | undefined,
  userId?: string,
  clientOverride?: SupabaseClient,
) {
  const target = await resolveTarget(
    userId,
    clientOverride ?? getSupabaseClient(),
  );

  if (!target) {
    return;
  }

  const { client, userId: targetUserId } = target;
  let roleList: string[] = [];
  if (Array.isArray(roles)) {
    roleList = roles;
  } else if (roles) {
    roleList = [roles];
  }
  const nextRoles = normalizeUserRoles(roleList);

  if (sameRoles(await loadSupabaseProfileRoles(targetUserId), nextRoles)) {
    return;
  }

  const { error: deleteError } = await client
    .from(TableNames.UserRole)
    .delete()
    .eq("user_id", targetUserId);

  if (deleteError) {
    logger.error("[Supabase] Could not clear existing user roles", deleteError);
    return;
  }

  if (nextRoles.length > 0) {
    const { error: insertError } = await client
      .from(TableNames.UserRole)
      .insert(nextRoles.map((role) => ({ user_id: targetUserId, role })));

    if (insertError) {
      logger.error("[Supabase] Could not save user roles", insertError);
      return;
    }
  }

  await invalidateSupabaseProfileCache(targetUserId);
}
