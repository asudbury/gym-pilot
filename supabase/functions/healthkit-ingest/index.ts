import { createClient } from "@supabase/supabase-js";
import { corsHeaders } from "../_shared/supabaseClient.ts";

/**
 * Body sent by the iOS app. The owner of the row is never read from the body:
 * it comes from the caller's access token.
 */
type HealthkitPayload = {
  device?: string | null;
  recorded_at?: string | null;
  steps?: string | number | null;
  heart_rate?: string | number | null;
  active_energy?: string | number | null;
};

/** Builds a JSON response with the CORS headers. */
function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
    status,
  });
}

/** Reads a time as a UTC ISO string, or null when it is invalid. */
function normalizeTimestamp(value: unknown): string | null {
  if (typeof value !== "string" || !value) {
    return null;
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return parsed.toISOString();
}

/** The table stores metrics as text, so numbers are kept as their string form. */
function normalizeMetric(value: unknown): string | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }

  if (typeof value === "string" && value.trim()) {
    return value.trim();
  }

  return null;
}

/** The trimmed text, or null when it is blank or not text. */
function normalizeText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/**
 * Stores one HealthKit reading in `healthkit_data` for the signed-in user.
 * Requires `Authorization: Bearer <user access token>`. The insert runs as that
 * user, so the table's row-level security decides what may be written.
 */
export default {
  async fetch(req: Request) {
    if (req.method === "OPTIONS") {
      return new Response("ok", { headers: corsHeaders });
    }

    if (req.method !== "POST") {
      return jsonResponse({ error: "Method not allowed." }, 405);
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return jsonResponse({ error: "Unauthorized" }, 401);
    }

    try {
      const supabaseUser = createClient(
        Deno.env.get("SUPABASE_URL") ?? "",
        Deno.env.get("SUPABASE_ANON_KEY") ?? "",
        {
          global: { headers: { Authorization: authHeader } },
          auth: { persistSession: false, autoRefreshToken: false },
        },
      );

      const {
        data: { user },
      } = await supabaseUser.auth.getUser();

      if (!user) {
        return jsonResponse({ error: "Unauthorized" }, 401);
      }

      let payload: HealthkitPayload;
      try {
        payload = (await req.json()) as HealthkitPayload;
      } catch {
        return jsonResponse({ error: "The request body must be JSON." }, 400);
      }

      if (!payload || typeof payload !== "object") {
        return jsonResponse({ error: "The request body must be an object." }, 400);
      }

      const recordedAt = normalizeTimestamp(payload.recorded_at);
      if (!recordedAt) {
        return jsonResponse(
          { error: "A valid recorded_at timestamp is required." },
          400,
        );
      }

      const { data, error } = await supabaseUser
        .from("healthkit_data")
        .insert({
          user_id: user.id,
          device: normalizeText(payload.device),
          recorded_at: recordedAt,
          steps: normalizeMetric(payload.steps),
          heart_rate: normalizeMetric(payload.heart_rate),
          active_energy: normalizeMetric(payload.active_energy),
        })
        .select()
        .single();

      if (error) {
        throw error;
      }

      return jsonResponse({ ok: true, data }, 200);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : JSON.stringify(err, null, 2);

      console.error("Error ingesting HealthKit data:", errorMessage);

      return jsonResponse({ error: "Could not save HealthKit data." }, 500);
    }
  },
};
