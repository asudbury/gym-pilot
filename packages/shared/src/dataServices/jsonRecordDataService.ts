/**
 * Supabase side of the key/value persistence layer (see storage.ts).
 *
 * Most keys are stored as one JSON row per user in `app_state`. A few keys are
 * stored in their own normalised tables instead; their mappings live in
 * ./jsonRecords and are listed in `RECORD_TABLES` below.
 */
import { logger } from "../logging";
import { ASSIGNMENTS_KEY, FAVORITES_KEY, PLANS_KEY } from "../storageKeys";
import { getSupabaseClient } from "../supabase";
import { getAuthenticatedUserId } from "../supabaseAuth";
import { assignmentRecordTables } from "./jsonRecords/assignmentRecords";
import { favouriteRecordTables } from "./jsonRecords/favouriteRecords";
import { planRecordTables } from "./jsonRecords/planRecords";
import type { JsonRecordTables } from "./jsonRecords/types";
import { TableNames } from "./tableNames";

export { normalizeFavoriteStorageValue } from "./jsonRecords/favouriteRecords";
export { buildPlanSessionsWithExercises } from "./jsonRecords/planRecords";

export type SupabaseRecordResponse<T> = {
  found: boolean;
  value: T | null;
};

/** Keys stored in their own tables rather than as an `app_state` row. */
const RECORD_TABLES: Record<string, JsonRecordTables> = {
  [PLANS_KEY]: planRecordTables,
  [ASSIGNMENTS_KEY]: assignmentRecordTables,
  [FAVORITES_KEY]: favouriteRecordTables,
};

/** Returns a client and the signed-in user's id, or null when signed out. */
async function getSignedInClient() {
  const client = getSupabaseClient();

  if (!client) {
    return null;
  }

  const userId = await getAuthenticatedUserId(client);
  return userId ? { client, userId } : null;
}

/** Loads the remote copy of a record for the signed-in user. */
export async function loadSupabaseJsonRecord<T>(
  key: string,
): Promise<SupabaseRecordResponse<T>> {
  const session = await getSignedInClient();

  if (!session) {
    return { found: false, value: null };
  }

  const { client, userId } = session;
  const tables = RECORD_TABLES[key];

  if (tables) {
    return { found: true, value: (await tables.load(client, userId)) as T };
  }

  const { data, error } = await client
    .from(TableNames.AppState)
    .select("value")
    .eq("key", key)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    logger.error("[Supabase] Remote record load failed", { key, error });
    throw error;
  }

  if (!data?.value) {
    logger.info("[Supabase] Remote record not found", { key });
    return { found: false, value: null };
  }

  return { found: true, value: JSON.parse(data.value) as T };
}

/** Replaces the remote copy of a record for the signed-in user. */
export async function saveSupabaseJsonRecord<T>(key: string, value: T) {
  logger.info("[Supabase] Saving remote record", { key, value });
  const session = await getSignedInClient();

  if (!session) {
    return;
  }

  const { client, userId } = session;
  const tables = RECORD_TABLES[key];

  if (tables) {
    await tables.save(client, userId, value);
    return;
  }

  const { error } = await client
    .from(TableNames.AppState)
    .upsert(
      { user_id: userId, key, value: JSON.stringify(value) },
      { onConflict: "user_id,key" },
    );

  if (error) {
    throw error;
  }
}

/** Deletes the remote copy of a record for the signed-in user. */
export async function removeSupabaseJsonRecord(key: string) {
  logger.info("[Supabase] Removing remote record", { key });
  const session = await getSignedInClient();

  if (!session) {
    return;
  }

  const { client, userId } = session;
  const tables = RECORD_TABLES[key];

  if (tables) {
    if (!tables.remove) {
      throw new Error(`Removing "${key}" from Supabase is not supported`);
    }

    await tables.remove(client, userId);
    return;
  }

  const { error } = await client
    .from(TableNames.AppState)
    .delete()
    .eq("key", key)
    .eq("user_id", userId);

  if (error) {
    throw error;
  }
}
