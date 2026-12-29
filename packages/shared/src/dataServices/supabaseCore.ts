import type { PostgrestError } from "@supabase/supabase-js";
import { getSupabaseClient } from "../supabase";

export { getSupabaseClient };

/** How to sort query results. */
export type OrderByOptions = {
  ascending?: boolean;
  nullsFirst?: boolean;
};

/** Fetches all rows from `tableName`, optionally filtered by `userId`,
 * a date-only window on a column, and/or sorted by a column.
 */
export async function getItems<T>(
  tableName: string,
  options?: {
    userId?: string;
    orderBy?: {
      column: string;
      options?: OrderByOptions;
    };
    dateOnlyFilter?: {
      column: string;
      value: string;
    };
  },
): Promise<{ data: T[] | null; error: PostgrestError | null }> {
  const client = getSupabaseClient();
  let query = client.from(tableName).select("*");

  if (options?.userId) {
    query = query.eq("user_id", options.userId);
  }

  if (options?.dateOnlyFilter) {
    const dateValue = options.dateOnlyFilter.value;
    if (dateValue) {
      query = query
        .gte(options.dateOnlyFilter.column, `${dateValue}T00:00:00.000Z`)
        .lt(options.dateOnlyFilter.column, `${dateValue}T23:59:59.999Z`);
    }
  }

  if (options?.orderBy) {
    query = query.order(options.orderBy.column, options.orderBy.options);
  }

  return query;
}

/** Fetches a single row from `tableName` by optional `userId` and/or `id`.
 * Returns `null` data when no matching row is found.
 */
export async function getItem<T>(
  tableName: string,
  options?: {
    userId?: string;
    id?: string;
  },
): Promise<{ data: T | null; error: PostgrestError | null }> {
  const client = getSupabaseClient();
  let query = client.from(tableName).select("*");

  if (options?.userId) {
    query = query.eq("user_id", options.userId);
  }

  if (options?.id) {
    query = query.eq("id", options.id);
  }

  const { data, error } = await query.select().maybeSingle();

  return {
    data: data as T | null,
    error,
  };
}

/** Deletes the row with the given `id` from `tableName`, scoped to `userId` when provided. */
export async function deleteItem(
  tableName: string,
  id: string,
  userId?: string,
): Promise<{ data: unknown[] | null; error: PostgrestError | null }> {
  const client = getSupabaseClient();

  return client.from(tableName).delete().eq("id", id).eq("user_id", userId);
}
