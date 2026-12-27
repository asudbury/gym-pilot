import type { SupabaseClient } from "@supabase/supabase-js";
import { logger } from "../../logging";
import { PLANS_KEY } from "../../storageKeys";
import { TableNames } from "../tableNames";
import type { Plan, WorkoutPlanExercise, WorkoutPlanSession } from "../types";
import type { JsonRecordTables } from "./types";

type PlanWithExercises = Plan & { planExercises?: WorkoutPlanExercise[] };

/**
 * Attaches each exercise to its session by `session_id`. Exercises without a
 * session id go to the first session.
 */
export function buildPlanSessionsWithExercises<
  TSession extends { id: string; planItems?: TExercise[] },
  TExercise extends { session_id?: string | null },
>(sessions: TSession[], exercises: TExercise[]): TSession[] {
  if (sessions.length === 0) {
    return sessions;
  }

  const exercisesBySessionId = new Map<string, TExercise[]>();
  const fallbackSessionId = sessions[0].id;

  exercises.forEach((exercise) => {
    const sessionId =
      typeof exercise.session_id === "string" && exercise.session_id.length > 0
        ? exercise.session_id
        : fallbackSessionId;
    const sessionExercises = exercisesBySessionId.get(sessionId) || [];
    sessionExercises.push(exercise);
    exercisesBySessionId.set(sessionId, sessionExercises);
  });

  return sessions.map((session) => ({
    ...session,
    planItems: exercisesBySessionId.get(session.id) || [],
  }));
}

/** Reads the user's plans from `workout_plan` and its session/exercise tables. */
async function loadPlans(client: SupabaseClient, userId: string) {
  const key = PLANS_KEY;
  const { data: planData, error: planError } = await client
    .from(TableNames.WorkoutPlan)
    .select("id, plan_name, created_at, updated_at")
    .eq("user_id", userId);

  if (planError) {
    logger.error("[Supabase] Remote plans load failed", {
      key,
      error: planError,
    });
    throw planError;
  }

  const planIds = (planData ?? []).map((plan) => plan.id);

  const { data: sessionsData, error: sessionsError } = await client
    .from(TableNames.WorkoutPlanSession)
    .select("id, plan_id, name, position, created_at, updated_at")
    .in("plan_id", planIds)
    .order("position", { ascending: true });

  if (sessionsError) {
    logger.error("[Supabase] Remote plan sessions load failed", {
      key,
      error: sessionsError,
    });
    throw sessionsError;
  }

  const sessionsByPlanId = new Map<string, WorkoutPlanSession[]>();
  (sessionsData ?? []).forEach((session) => {
    const planSessions = sessionsByPlanId.get(session.plan_id) || [];
    planSessions.push({ ...session, planItems: [] });
    sessionsByPlanId.set(session.plan_id, planSessions);
  });

  const { data: exercisesData, error: exercisesError } = await client
    .from(TableNames.WorkoutPlanExercise)
    .select(
      "id, plan_id, exercise_id, exercise_name, position, created_at, updated_at",
    )
    .in("plan_id", planIds)
    .order("position", { ascending: true });

  if (exercisesError) {
    logger.error("[Supabase] Remote plan exercises load failed", {
      key,
      error: exercisesError,
    });
    throw exercisesError;
  }

  return (planData ?? []).map((planRow) => {
    const planSessions = sessionsByPlanId.get(planRow.id) || [];
    const sessionsWithExercises = buildPlanSessionsWithExercises(
      planSessions,
      (exercisesData ?? []) as WorkoutPlanExercise[],
    );
    return {
      id: planRow.id,
      planName: planRow.plan_name,
      planSessions: sessionsWithExercises,
      createdByUserId: userId,
    };
  });
}

/**
 * Replaces the user's plans: deletes them (sessions and exercises cascade),
 * then inserts plans, sessions and exercises from `value`.
 */
async function savePlans(
  client: SupabaseClient,
  userId: string,
  value: unknown,
) {
  const plansToSave = Array.isArray(value)
    ? (value as PlanWithExercises[])
    : [];

  const { error: deletePlansError } = await client
    .from(TableNames.WorkoutPlan)
    .delete()
    .eq("user_id", userId);

  if (deletePlansError) {
    throw deletePlansError;
  }

  if (plansToSave.length === 0) {
    return;
  }

  const { error: insertPlansError } = await client
    .from(TableNames.WorkoutPlan)
    .insert(
      plansToSave.map((plan) => ({
        id: plan.id,
        user_id: userId,
        plan_name: plan.planName,
      })),
    );

  if (insertPlansError) {
    throw insertPlansError;
  }

  const allSessionsToInsert = plansToSave.flatMap((plan) =>
    (plan.planSessions || []).map((session) => ({
      id: session.id,
      plan_id: plan.id,
      name: session.name,
      position: session.position,
    })),
  );

  if (allSessionsToInsert.length > 0) {
    const { error: insertSessionsError } = await client
      .from(TableNames.WorkoutPlanSession)
      .insert(allSessionsToInsert);

    if (insertSessionsError) {
      throw insertSessionsError;
    }
  }

  const allExercises = plansToSave.flatMap((plan) =>
    (plan.planSessions || []).flatMap((session) =>
      (session.planItems || []).map((item) => ({
        ...item,
        plan_id: plan.id,
      })),
    ),
  );

  if (allExercises.length > 0) {
    const { error: insertExercisesError } = await client
      .from(TableNames.WorkoutPlanExercise)
      .insert(
        allExercises.map((exercise) => ({
          id: exercise.id,
          exercise_id: exercise.exercise_id,
          exercise_name: exercise.exercise_name,
          position: exercise.position,
          plan_id: exercise.plan_id,
        })),
      );

    if (insertExercisesError) {
      throw insertExercisesError;
    }
  }
}

/** `PLANS_KEY` ↔ `workout_plan`, `workout_plan_session`, `workout_plan_exercise`. */
export const planRecordTables: JsonRecordTables = {
  load: loadPlans,
  save: savePlans,
};
