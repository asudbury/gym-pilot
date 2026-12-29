/**
 * The profile list: every `gym_pilot_profile` row the signed-in user may read
 * (row-level security decides which), with roles attached. Used by
 * `UsersProvider`.
 *
 * Single-profile reads and writes live in profilePersistence.ts.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { TableNames } from "./dataServices/tableNames";
import { logger } from "./logging";
import {
  groupRolesByUserId,
  profileRowToSupabaseProfile,
} from "./profileNormalization";
import type { SupabaseProfile } from "./profileTypes";
import { getSupabaseClient } from "./supabase";
import { getAuthenticatedUserId } from "./supabaseAuth";

type ProfileRow = Record<string, unknown> & { user_id: string };

/** Reads the visible profiles and their roles; null when the read fails. */
async function fetchProfiles(
  client: SupabaseClient,
): Promise<SupabaseProfile[] | null> {
  const { data, error } = await client.from(TableNames.Profile).select("*");

  if (error) {
    logger.error("[Supabase] Could not load profiles", error);
    return null;
  }

  const rows = ((data ?? []) as Record<string, unknown>[]).filter(
    (row): row is ProfileRow => typeof row.user_id === "string",
  );
  const rolesByUserId = await loadRolesByUserId(
    client,
    rows.map((row) => row.user_id),
  );

  return rows.map((row) =>
    profileRowToSupabaseProfile(row, rolesByUserId.get(row.user_id) ?? []),
  );
}

/** Loads the roles of several users, or none when that fails. */
async function loadRolesByUserId(client: SupabaseClient, userIds: string[]) {
  if (userIds.length === 0) {
    return new Map();
  }

  const { data, error } = await client
    .from(TableNames.UserRole)
    .select("user_id, role")
    .in("user_id", userIds);

  if (error) {
    logger.warn("[Supabase] Could not load user roles for user list", error);
    return new Map();
  }

  return groupRolesByUserId(data);
}

/**
 * Loads every profile the signed-in user may read, with roles attached.
 * If the signed-in user has no profile row yet, creates an empty one first.
 * Returns an empty array when signed out or when Supabase is unavailable.
 */
export async function listSupabaseProfiles(): Promise<SupabaseProfile[]> {
  const client = getSupabaseClient();
  const userId = client ? await getAuthenticatedUserId(client) : null;

  if (!client || !userId) {
    return [];
  }

  const profiles = await fetchProfiles(client);

  if (!profiles) {
    return [];
  }

  if (profiles.some((profile) => profile.user_id === userId)) {
    return profiles;
  }

  const { error } = await client.from(TableNames.Profile).upsert(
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

  if (error) {
    logger.error(
      "[Supabase] Could not create profile row for current user",
      error,
    );
    return profiles;
  }

  return (await fetchProfiles(client)) ?? profiles;
}
