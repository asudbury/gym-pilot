import { TableNames } from "./dataServices/tableNames";
import { type UserSessionWorkoutItem } from "./dataServices/types";
import { logger } from "./logging";
import { getSupabaseClient } from "./supabase";
import { getAuthenticatedUserId } from "./supabaseAuth";
import { createUUID, isValidUuid } from "./utils";

/**
 * Loads a session's workout items in order. Empty when nobody is signed in or
 * the load fails.
 */
export async function loadWorkoutItemsForSession(
  sessionId: string,
  userId?: string,
): Promise<UserSessionWorkoutItem[]> {
  const client = getSupabaseClient();
  if (!client) {
    return [];
  }

  const resolvedUserId = userId || (await getAuthenticatedUserId(client));
  if (!resolvedUserId) {
    return [];
  }

  const { data, error } = await client
    .from(TableNames.UserSessionWorkoutItem)
    .select("*")
    .eq("session_id", sessionId)
    .eq("user_id", resolvedUserId)
    .order("sort_order", { ascending: true })
    .order("item_index", { ascending: true });

  if (error) {
    logger.warn("[Supabase] Could not load workout rows", error);
    return [];
  }

  return (Array.isArray(data) ? data : []) as UserSessionWorkoutItem[];
}

/**
 * Replaces a session's workout items, keeping the order they are given in.
 *
 * The new rows are added before the old ones are removed, so a failure at any
 * step never loses the saved items. If only the removal fails, the session
 * holds both sets until the next successful save.
 */
export async function saveWorkoutItemsForSession(
  sessionId: string,
  workoutItems: Partial<UserSessionWorkoutItem>[],
  userId?: string,
) {
  const client = getSupabaseClient();
  if (!client) {
    return {
      success: false as const,
      error: new Error("Supabase client is not available"),
    };
  }

  const resolvedUserId = userId || (await getAuthenticatedUserId(client));
  if (!resolvedUserId) {
    return {
      success: false as const,
      error: new Error(
        "Unable to resolve the authenticated user for workout persistence",
      ),
    };
  }

  const { data: existingRows, error: loadError } = await client
    .from(TableNames.UserSessionWorkoutItem)
    .select("id, item_index")
    .eq("session_id", sessionId)
    .eq("user_id", resolvedUserId);

  if (loadError) {
    logger.warn(
      "[Supabase] Could not read existing workout rows before save",
      loadError,
    );
    return { success: false as const, error: loadError };
  }

  const existingIds = new Set((existingRows ?? []).map((row) => row.id));

  if (workoutItems.length > 0) {
    // Old and new rows exist side by side for a moment. Ids and positions
    // (`item_index`) must be unique, so the new rows avoid those in use.
    const firstIndex =
      Math.max(-1, ...(existingRows ?? []).map((row) => row.item_index)) + 1;
    const now = new Date().toISOString();
    const payload = workoutItems.map((item, index) => ({
      ...item,
      id: item.id && !existingIds.has(item.id) ? item.id : createUUID(),
      session_id: sessionId,
      user_id: resolvedUserId,
      session_row_id: isValidUuid(sessionId) ? sessionId : null,
      sort_order: index,
      item_index: firstIndex + index,
      created_at: item.created_at ?? now,
      updated_at: now,
    }));

    const { error: insertError } = await client
      .from(TableNames.UserSessionWorkoutItem)
      .insert(payload as unknown as UserSessionWorkoutItem[]);

    if (insertError) {
      logger.warn("[Supabase] Could not save workout rows", insertError);
      return { success: false as const, error: insertError };
    }
  }

  if (existingIds.size > 0) {
    const { error: deleteError } = await client
      .from(TableNames.UserSessionWorkoutItem)
      .delete()
      .eq("session_id", sessionId)
      .eq("user_id", resolvedUserId)
      .in("id", [...existingIds]);

    if (deleteError) {
      logger.warn("[Supabase] Could not remove old workout rows", deleteError);
      return { success: false as const, error: deleteError };
    }
  }

  return { success: true as const };
}
