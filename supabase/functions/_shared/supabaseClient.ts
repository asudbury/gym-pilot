import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/** Headers that let the web app call the functions from any origin. */
export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

/** The project URL, or '' when it is not set. */
function getSupabaseUrl() {
  return Deno.env.get("SUPABASE_URL")?.trim() ?? "";
}

/** The anon key, or '' when it is not set. */
function getSupabaseAnonKey() {
  return Deno.env.get("SUPABASE_ANON_KEY")?.trim() ?? "";
}

/** The service role key, or '' when it is not set. */
function getSupabaseServiceRoleKey() {
    return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")?.trim() ?? "";
}

let supabaseClient: SupabaseClient | null = null;
let supabaseAdminClient: SupabaseClient | null = null;

/**
 * Returns the shared client with the anon key's access. Throws when it is not
 * configured.
 */
export function getSupabaseClient(options?: { persistSession: boolean }) {
  if (supabaseClient) {
    return supabaseClient;
  }

  const url = getSupabaseUrl();
  const anonKey = getSupabaseAnonKey();

  if (!url || !anonKey) {
    throw new Error("Supabase URL or anon key is not set.");
  }

  supabaseClient = createClient(url, anonKey, {
    auth: {
      persistSession: options?.persistSession ?? false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  return supabaseClient;
}

/**
 * Returns the shared service role client, which bypasses row level security.
 * Throws when it is not configured.
 */
export function getSupabaseAdminClient() {
    if (supabaseAdminClient) {
        return supabaseAdminClient;
    }

    const url = getSupabaseUrl();
    const serviceRoleKey = getSupabaseServiceRoleKey();

    if (!url || !serviceRoleKey) {
        throw new Error("Supabase URL or service role key is not set.");
    }

    supabaseAdminClient = createClient(url, serviceRoleKey, {
        auth: {
            persistSession: false,
            autoRefreshToken: false,
        },
    });

    return supabaseAdminClient;
}
