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
 * Replaces a session's workout items. The old rows are deleted before the new
 * ones are added, so a failed insert leaves the session with none.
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

  // Delete existing items for the session
  const { error: deleteError } = await client
    .from(TableNames.UserSessionWorkoutItem)
    .delete()
    .eq("session_id", sessionId)
    .eq("user_id", resolvedUserId);

  if (deleteError) {
    logger.warn(
      "[Supabase] Could not clear existing workout rows before save",
      deleteError,
    );
    return { success: false as const, error: deleteError };
  }

  if (workoutItems.length === 0) {
    return { success: true as const };
  }

  const normalizedItems = workoutItems.map((item, index) => ({
    ...item, // Keep existing properties
    id: item.id || createUUID(), // Generate UUID if ID is missing
    sort_order: typeof item.sort_order === "number" ? item.sort_order : index,
    originalIndex: index,
  }));

  const orderedItems = [...normalizedItems].sort((left, right) => {
    const leftSortOrder =
      typeof left.sort_order === "number"
        ? left.sort_order
        : left.originalIndex;
    const rightSortOrder =
      typeof right.sort_order === "number"
        ? right.sort_order
        : right.originalIndex;

    if (leftSortOrder !== rightSortOrder) {
      return leftSortOrder - rightSortOrder;
    }

    return left.originalIndex - right.originalIndex;
  });

  const payload = orderedItems.map((item, index) => {
    // Destructure originalIndex to exclude it from the payload sent to the database
    const { originalIndex, ...restOfItem } = item;
    return {
      ...restOfItem,
      session_id: sessionId,
      user_id: resolvedUserId,
      session_row_id: isValidUuid(sessionId) ? sessionId : null,
      sort_order: index,
      item_index: item.item_index ?? index,
      created_at: item.created_at ?? new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
  });

  const { error: insertError } = await client
    .from(TableNames.UserSessionWorkoutItem)
    .insert(payload as unknown as UserSessionWorkoutItem[]);

  if (insertError) {
    logger.warn("[Supabase] Could not save workout rows", insertError);
    return { success: false as const, error: insertError };
  }

  return { success: true as const };
}
