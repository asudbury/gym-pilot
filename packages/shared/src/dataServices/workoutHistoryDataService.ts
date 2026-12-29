import { getSupabaseClient } from "./supabaseCore";
import { TableNames } from "./tableNames";
import type { UserSession, UserSessionWorkoutItem } from "./types";

const PAGE_SIZE = 1000;

/** The parts of a session that workout history needs. */
export type WorkoutHistorySession = Pick<
  UserSession,
  "id" | "session_id" | "start_at" | "status" | "attendance_type"
>;

/** The parts of a workout item that workout history needs. */
export type WorkoutHistoryItem = Pick<
  UserSessionWorkoutItem,
  | "id"
  | "session_id"
  | "exercise_id"
  | "exercise_name"
  | "sets"
  | "reps"
  | "weight"
  | "duration_minutes"
  | "distance_km"
  | "created_at"
>;

/** Reads every matching row, because Supabase caps a single response at 1,000. */
async function loadAllRows<T>(
  tableName: string,
  columns: string,
  filters: Record<string, string>,
): Promise<T[]> {
  const client = getSupabaseClient();
  const rows: T[] = [];

  for (let from = 0; ; from += PAGE_SIZE) {
    let query = client.from(tableName).select(columns);
    for (const [column, value] of Object.entries(filters)) {
      query = query.eq(column, value);
    }

    const { data, error } = await query
      .order("id")
      .range(from, from + PAGE_SIZE - 1);
    if (error) {
      throw error;
    }

    const page = (data ?? []) as unknown as T[];
    rows.push(...page);
    if (page.length < PAGE_SIZE) {
      return rows;
    }
  }
}

/** Loads the fields needed to date and count all of a user's sessions. */
export async function loadWorkoutHistorySessions(
  userId: string,
): Promise<WorkoutHistorySession[]> {
  return loadAllRows<WorkoutHistorySession>(
    TableNames.UserSession,
    "id,session_id,start_at,status,attendance_type",
    { user_id: userId },
  );
}

/** Loads a user's recorded workout rows, optionally for a single exercise. */
export async function loadWorkoutHistoryItems(
  userId: string,
  exerciseId?: string,
): Promise<WorkoutHistoryItem[]> {
  return loadAllRows<WorkoutHistoryItem>(
    TableNames.UserSessionWorkoutItem,
    "id,session_id,exercise_id,exercise_name,sets,reps,weight,duration_minutes,distance_km,created_at",
    {
      user_id: userId,
      ...(exerciseId ? { exercise_id: exerciseId } : {}),
    },
  );
}
