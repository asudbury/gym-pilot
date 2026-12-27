import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * How one key/value record maps to its own Supabase tables instead of the
 * generic `app_state` row. Each function receives a signed-in client and the
 * user id; errors are thrown.
 */
export type JsonRecordTables = {
  load: (client: SupabaseClient, userId: string) => Promise<unknown>;
  save: (
    client: SupabaseClient,
    userId: string,
    value: unknown,
  ) => Promise<void>;
  /** Omit when the record is never removed as a whole. */
  remove?: (client: SupabaseClient, userId: string) => Promise<void>;
};
