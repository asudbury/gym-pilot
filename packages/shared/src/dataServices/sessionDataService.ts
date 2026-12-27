/**
 * Sessions in `user_workout` (TableNames.UserSession): creating them,
 * recording attendance, and listing them. Row building lives in
 * sessionPayloads.ts.
 *
 * Functions return `{ success, error }` results rather than throwing.
 */
import { logger } from "../logging";
import { loadSupabaseProfileSnapshot } from "../profilePersistence";
import { saveWorkoutItemsForSession } from "../sessionWorkoutPersistence";
import { getSupabaseClient } from "../supabase";
import { getAuthenticatedUserId } from "../supabaseAuth";
import { recordSupabaseUserActivity } from "../userActivity";
import {
  buildAttendanceActivityDetails,
  buildSessionBookingSessionPayload,
  buildSessionRecordPayload,
  isMissingTableError,
  normalizeDateBoundary,
  normalizeSessionRating,
  type AttendanceInput,
  type SessionType,
} from "./sessionPayloads";
import { TableNames } from "./tableNames";
import type { UserSessionWorkoutItem } from "./types";

const SESSION_TABLE = TableNames.UserSession;

// Results are returned as object literals so TypeScript merges them into one
// union in which `error` is optional on success.

/**
 * Records that the user attended or taught a timetable session. Updates the
 * existing row for the same session (or class and start time), otherwise
 * inserts one. If the table doesn't exist yet, logs the attendance as user
 * activity instead and returns `fallback: true`.
 */
export async function saveTimetableAttendance(
  input: AttendanceInput & { userId?: string },
) {
  const client = getSupabaseClient();

  if (!client) {
    return {
      success: false as const,
      error: new Error("Supabase client is not available"),
    };
  }

  const userId = input.userId || (await getAuthenticatedUserId(client));

  if (!userId) {
    return {
      success: false as const,
      error: new Error("Unable to resolve the current user"),
    };
  }

  let existingId: string | null = null;
  let error: unknown = null;
  const canMatchExisting =
    input.sessionId != null ||
    (input.classId != null && input.startedAt != null);

  if (canMatchExisting) {
    let query = client.from(SESSION_TABLE).select("id").eq("user_id", userId);

    query =
      input.sessionId != null
        ? query.eq("session_id", String(input.sessionId))
        : query
            .eq("class_id", String(input.classId))
            .eq("start_at", input.startedAt as string);

    const { data, error: selectError } = await query.limit(1);

    if (isMissingTableError(selectError)) {
      error = selectError;
    } else if (!selectError && data?.length) {
      existingId = data[0].id;
    }
  }

  if (!error) {
    const payload = buildSessionBookingSessionPayload({ ...input, userId });
    const result = existingId
      ? await client
          .from(SESSION_TABLE)
          .update(payload)
          .eq("id", existingId)
          .select()
      : await client.from(SESSION_TABLE).insert(payload).select();

    error = result.error;
  }

  if (!error) {
    return { success: true as const };
  }

  if (isMissingTableError(error)) {
    logger.warn(
      `[Supabase] ${SESSION_TABLE} is not available; recording attendance as user activity instead`,
      error,
    );
    await recordSupabaseUserActivity(
      "timetable_attendance",
      buildAttendanceActivityDetails(input),
      userId,
    );

    return { success: true as const, fallback: true as const };
  }

  logger.error("[Supabase] Could not save timetable attendance", error);
  return { success: false as const, error };
}

/** Creates a session row for the signed-in user and logs it as activity. */
export async function createSession(input: {
  gymClubId?: number | null;
  sessionType: SessionType;
  classId?: string | null;
  className?: string | null;
  trainerId?: string | null;
  trainerName?: string | null;
  startAt: string;
  durationMinutes?: number | null;
  location?: string | null;
  capacity?: number | null;
  price?: number | null;
  metadata?: unknown;
}) {
  const client = getSupabaseClient();

  if (!client) {
    return {
      success: false as const,
      error: new Error("Supabase client is not available"),
    };
  }

  const userId = await getAuthenticatedUserId(client);
  const { data, error } = await client
    .from(SESSION_TABLE)
    .insert(buildSessionRecordPayload({ ...input, userId }))
    .select();

  if (error) {
    logger.error("[Supabase] Could not create session", error);
    return { success: false as const, error };
  }

  const createdSession = data?.[0];

  if (createdSession && userId) {
    const profile = await loadSupabaseProfileSnapshot(userId);
    await recordSupabaseUserActivity(
      "session_created",
      {
        sessionId: createdSession.id ?? null,
        sessionType: input.sessionType,
        startAt: input.startAt,
        durationMinutes: input.durationMinutes ?? null,
        trainerName: input.trainerName?.trim() || null,
      },
      userId,
      profile.friendlyName,
    );
  }

  return { success: true as const, session: createdSession };
}

type BookSessionInput = {
  sessionId: string;
  userId?: string;
  role: "client" | "trainer";
  notes?: string | null;
  rating?: number | null;
  workoutMetadata?: unknown;
};

/** Marks a session as attended (client) or taught (trainer). */
export async function bookSession(input: BookSessionInput) {
  const client = getSupabaseClient();

  if (!client) {
    return {
      success: false as const,
      error: new Error("Supabase client is not available"),
    };
  }

  const userId = input.userId || (await getAuthenticatedUserId(client));

  if (!userId) {
    return {
      success: false as const,
      error: new Error("Unable to resolve the current user"),
    };
  }

  const { data, error } = await client
    .from(SESSION_TABLE)
    .update({
      user_id: userId,
      session_id: input.sessionId,
      role: input.role,
      status: "attended",
      notes: input.notes ?? null,
      rating: normalizeSessionRating(input.rating),
      metadata: input.workoutMetadata ?? null,
      attendance_type: input.role === "trainer" ? "taught" : "attended",
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.sessionId)
    .select();

  if (error) {
    logger.error("[Supabase] Could not book session", error);
    return { success: false as const, error };
  }

  return { success: true as const, booking: data?.[0] };
}

/** `bookSession`, then saves the session's exercise rows if there are any. */
export async function recordSession(
  input: BookSessionInput & { workoutItems?: UserSessionWorkoutItem[] },
) {
  const bookingResult = await bookSession(input);

  if (!bookingResult.success) {
    logger.error(
      "[Supabase] Session booking failed before workout persistence",
      bookingResult.error,
    );
    return bookingResult;
  }

  if (!input.workoutItems?.length) {
    return bookingResult;
  }

  const client = getSupabaseClient();
  const userId =
    input.userId || (client ? await getAuthenticatedUserId(client) : null);

  if (!userId) {
    const error = new Error(
      "No authenticated user available to persist workout rows",
    );
    logger.error("[Supabase] Workout rows were not persisted", error);
    return { ...bookingResult, error };
  }

  const saveResult = await saveWorkoutItemsForSession(
    input.sessionId,
    input.workoutItems,
    userId,
  );

  if (!saveResult.success) {
    const error =
      saveResult.error instanceof Error
        ? saveResult.error
        : new Error("Could not persist workout rows for recorded session");

    logger.error(
      "[Supabase] Could not persist workout rows for recorded session",
      error,
    );
    return { ...bookingResult, success: false, error };
  }

  return bookingResult;
}

/**
 * Lists sessions, newest first. `from` and `to` are dates ("YYYY-MM-DD");
 * both are inclusive, in the device's time zone. Each row also gets a
 * `session` summary object for display.
 */
export async function listSessions(filters?: {
  userId?: string;
  trainerId?: string;
  from?: string;
  to?: string;
  status?: string;
}) {
  const client = getSupabaseClient();

  if (!client) {
    return {
      sessions: [],
      error: new Error("Supabase client is not available"),
    };
  }

  const from = normalizeDateBoundary(filters?.from, "start");
  const to = normalizeDateBoundary(filters?.to, "end");
  let query = client.from(SESSION_TABLE).select("*");

  if (filters?.userId) {
    query = query.eq("user_id", filters.userId);
  }

  if (filters?.status) {
    query = query.eq("status", filters.status);
  }

  if (filters?.trainerId) {
    query = query.eq("trainer_id", filters.trainerId);
  }

  // A coarse filter in the database (UTC); the exact local-time filter is
  // applied below.
  if (from || to) {
    query = query.gte("start_at", from ?? new Date().toISOString());

    if (to) {
      query = query.lte("start_at", to);
    }
  }

  const { data, error } = await query.order("created_at", { ascending: false });

  if (error) {
    logger.warn("[Supabase] Could not list sessions", error);
    return { sessions: [], error };
  }

  const fromTime = from ? new Date(`${from}T00:00:00`) : null;
  const toTime = to ? new Date(`${to}T00:00:00`) : null;
  const sessions = (data ?? [])
    .map((row) => ({
      ...row,
      session: {
        class_name: row.class_name ?? null,
        session_type: row.session_type ?? null,
        start_at: row.start_at ?? null,
        trainer_name: row.trainer_name ?? null,
      },
    }))
    .filter((row) => {
      if (!fromTime && !toTime) {
        return true;
      }

      const start = row.start_at ? new Date(row.start_at) : null;

      return Boolean(
        start &&
        (!fromTime || start >= fromTime) &&
        (!toTime || start < toTime),
      );
    });

  return { sessions, error: null };
}
