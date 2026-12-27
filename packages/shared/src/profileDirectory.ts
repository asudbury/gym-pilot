/**
 * The profile list: every `gym_pilot_profile` row the signed-in user may read,
 * with roles attached. Used by `UsersProvider`.
 *
 * Single-profile reads and writes live in profilePersistence.ts.
 */
import type { UserRole } from "@gym-pilot/types";
import { TableNames } from "./dataServices/tableNames";
import { logger } from "./logging";
import type { SupabaseAccessTier, SupabaseProfile } from "./profilePersistence";
import { getSupabaseClient } from "./supabase";
import { getAuthenticatedUserId } from "./supabaseAuth";
import { normalizeUserRoles } from "./utils";

function normalizeProfileRoles(roles: unknown): UserRole[] {
  return normalizeUserRoles(Array.isArray(roles) ? roles : undefined);
}

/**
 * Normalises raw user role rows from `gym_pilot_user_role` into a typed UserRole[].
 * Filters out non-string or unrecognised role values.
 *
 * @param rows - Raw rows from a Supabase role query.
 */
function normalizeSupabaseUserRoleRows(
  rows: Array<{ user_id?: unknown; role?: unknown }> | null | undefined,
): UserRole[] {
  const normalizedRoles = (Array.isArray(rows) ? rows : [])
    .map((row) =>
      row && typeof row === "object"
        ? (row as Record<string, unknown>).role
        : undefined,
    )
    .filter(
      (role): role is UserRole =>
        typeof role === "string" && normalizeUserRoles([role]).length > 0,
    );

  return normalizeUserRoles(normalizedRoles);
}

async function loadSupabaseUserRolesByUserIds(
  client: ReturnType<typeof getSupabaseClient>,
  userIds: string[],
): Promise<Map<string, UserRole[]>> {
  const roleLookup = new Map<string, UserRole[]>();

  if (!client || userIds.length === 0) {
    return roleLookup;
  }

  const { data, error } = await client
    .from(TableNames.UserRole)
    .select("user_id, role")
    .in("user_id", userIds);

  if (error) {
    logger.warn("[Supabase] Could not load user roles for user list", error);
    return roleLookup;
  }

  const rows = Array.isArray(data) ? data : [];
  const groupedRows = new Map<
    string,
    Array<{ user_id?: unknown; role?: unknown }>
  >();

  rows.forEach((row) => {
    if (!row || typeof row !== "object") {
      return;
    }

    const candidate = row as Record<string, unknown>;
    const candidateUserId =
      typeof candidate.user_id === "string" ? candidate.user_id : null;

    if (!candidateUserId) {
      return;
    }

    const existingRows = groupedRows.get(candidateUserId) ?? [];
    existingRows.push(candidate);
    groupedRows.set(candidateUserId, existingRows);
  });

  groupedRows.forEach((roleRows, candidateUserId) => {
    roleLookup.set(candidateUserId, normalizeSupabaseUserRoleRows(roleRows));
  });

  return roleLookup;
}

function normalizeProfileAccessTier(value: unknown): SupabaseAccessTier {
  const normalizedValue =
    typeof value === "string" ? value.trim().toLowerCase() : "";

  switch (normalizedValue) {
    case "bronze":
      return "bronze";
    case "silver":
      return "silver";
    case "gold":
      return "gold";
    default:
      return "free";
  }
}

function mapSupabaseProfile(
  profile: {
    id: string;
    user_id: string; // Always present
    friendly_name: string | null; // Always present
    application_name: string | null; // Always present, can be null
    gym_brand: string | null; // Always present, can be null
    gym_name: string | null; // Always present, can be null
    gym_club_id: number | null; // Always present, can be null
    account_tier: string | null; // Always present, can be null
    access_ends_at: string | null; // Always present, can be null
    is_frozen: boolean | null; // Always present, can be null
    roles?: unknown;
    trainer_id: string | null; // Always present, can be null
    must_change_password: boolean; // Always present
    created_at: string; // Always present
    updated_at: string; // Always present
  },
  roleOverride?: UserRole[],
): SupabaseProfile {
  return {
    id: profile.id,
    user_id: profile.user_id,
    friendly_name:
      typeof profile.friendly_name === "string" ? profile.friendly_name : null,
    application_name: profile.application_name ?? null,
    gym_brand: profile.gym_brand ?? null,
    gym_name: profile.gym_name ?? null,
    account_tier: normalizeProfileAccessTier(profile.account_tier),
    access_ends_at: profile.access_ends_at ?? null,
    is_frozen: Boolean(profile.is_frozen), // Coerce to boolean, default false
    roles: roleOverride ?? normalizeProfileRoles(profile.roles),
    trainer_id: profile.trainer_id ?? null,
    must_change_password: Boolean(profile.must_change_password),
    created_at: profile.created_at, // Assuming always present from DB
    updated_at: profile.updated_at, // Assuming always present from DB
  };
}

/**
 * Loads all gym_pilot_profile rows and their associated roles.
 * If the current authenticated user has no profile row, one is created automatically.
 * Returns an empty array when the client is unavailable or the user is not authenticated.
 */
export async function listSupabaseProfiles(): Promise<SupabaseProfile[]> {
  const client = getSupabaseClient();

  if (!client) {
    return [];
  }

  const userId = await getAuthenticatedUserId(client);

  if (!userId) {
    return [];
  }

  const { data, error } = await client.from(TableNames.Profile).select("*");

  if (error) {
    logger.error("[Supabase] Could not load profiles", error);
    return [];
  }

  const profileRows = (
    (data ?? []) as Array<{
      id: string;
      user_id: string;
      friendly_name: string | null;
      application_name: string | null;
      gym_brand: string | null;
      gym_name: string | null;
      gym_club_id: number | null;
      account_tier: string | null;
      access_ends_at: string | null;
      is_frozen: boolean | null;
      trainer_id: string | null;
      must_change_password: boolean;
      created_at: string;
      updated_at: string;
    }>
  ).filter((profile) => typeof profile.user_id === "string");

  const profiles: SupabaseProfile[] = [];
  const roleLookup = await loadSupabaseUserRolesByUserIds(
    client,
    profileRows.map((profile) => profile.user_id),
  );

  for (const profile of profileRows) {
    profiles.push(
      mapSupabaseProfile(
        {
          id: profile.id,
          user_id: profile.user_id,
          friendly_name:
            typeof profile.friendly_name === "string"
              ? profile.friendly_name
              : null,
          application_name: profile.application_name,
          gym_brand: profile.gym_brand,
          gym_name: profile.gym_name,
          gym_club_id: profile.gym_club_id,
          account_tier: profile.account_tier,
          access_ends_at: profile.access_ends_at,
          is_frozen: profile.is_frozen,
          trainer_id: profile.trainer_id,
          must_change_password: Boolean(profile.must_change_password),
          created_at: profile.created_at, // Assuming always present from DB
          updated_at: profile.updated_at, // Assuming always present from DB
        },
        roleLookup.get(profile.user_id) ?? [],
      ),
    );
  }

  if (!profiles.some((profile) => profile.user_id === userId)) {
    const { error: upsertError } = await client.from(TableNames.Profile).upsert(
      {
        user_id: userId,
        friendly_name: null,
        application_name: null,
        gym_brand: null,
        trainer_id: null,
        account_tier: "free",
        access_ends_at: null,
        is_frozen: false,
        must_change_password: false,
      },
      { onConflict: "user_id" },
    );

    if (upsertError) {
      logger.error(
        "[Supabase] Could not create profile row for current user",
        upsertError,
      );
      return profiles;
    }

    const { data: refreshedData, error: refreshError } = await client
      .from(TableNames.Profile)
      .select("*");

    if (refreshError) {
      logger.error(
        "[Supabase] Could not reload profiles after creating the current user row",
        refreshError,
      );
      return profiles;
    }

    const refreshedRows = (
      (refreshedData ?? []) as Array<{
        id: string;
        user_id: string;
        friendly_name: string | null;
        application_name: string | null;
        gym_brand: string | null;
        gym_name: string | null;
        gym_club_id: number | null;
        account_tier: string | null;
        access_ends_at: string | null;
        is_frozen: boolean | null;
        trainer_id: string | null;
        must_change_password: boolean;
        created_at: string;
        updated_at: string;
      }>
    ).filter((profile) => typeof profile.user_id === "string");
    const refreshedRoleLookup = await loadSupabaseUserRolesByUserIds(
      client,
      refreshedRows.map((profile) => profile.user_id),
    );

    return refreshedRows.map((profile) =>
      mapSupabaseProfile(
        {
          id: profile.id,
          user_id: profile.user_id,
          friendly_name:
            typeof profile.friendly_name === "string"
              ? profile.friendly_name
              : null,
          application_name: profile.application_name,
          gym_brand: profile.gym_brand,
          gym_name: profile.gym_name,
          gym_club_id: profile.gym_club_id,
          account_tier: profile.account_tier,
          access_ends_at: profile.access_ends_at,
          is_frozen: profile.is_frozen,
          trainer_id: profile.trainer_id,
          must_change_password: Boolean(profile.must_change_password),
          created_at: profile.created_at,
          updated_at: profile.updated_at,
        },
        refreshedRoleLookup.get(profile.user_id) ?? [],
      ),
    );
  }

  return profiles;
}
