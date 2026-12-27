import type { Assignment, PlanItem, PlanSession } from "@gym-pilot/types";
import type { SupabaseClient } from "@supabase/supabase-js";
import { logger } from "../../logging";
import { ASSIGNMENTS_KEY } from "../../storageKeys";
import { TableNames } from "../tableNames";
import type { JsonRecordTables } from "./types";

type Row = Record<string, unknown>;

const optionalString = (value: unknown) =>
  value != null ? String(value) : undefined;

/**
 * Reads the user's assignments from `workout_assignment` and its session and
 * exercise tables, shaped as the app's `Assignment` objects.
 */
async function loadAssignments(client: SupabaseClient, userId: string) {
  const key = ASSIGNMENTS_KEY;
  const { data: assignmentRows, error: assignmentError } = await client
    .from(TableNames.WorkoutAssignment)
    .select(
      "id, assignment_name, assigned_to_user_id, allocated_by_user_id, description, goal, notes, source_plan_id, created_at, updated_at",
    )
    .eq("user_id", userId);

  if (assignmentError) {
    logger.error("[Supabase] Remote assignments load failed", {
      key,
      error: assignmentError,
    });
    throw assignmentError;
  }

  const assignmentIds = (assignmentRows ?? []).map((row) => row.id);

  const { data: sessionRows, error: sessionError } = await client
    .from(TableNames.WorkoutAssignmentSession)
    .select(
      "id, assignment_id, name, position, goal, notes, created_at, updated_at",
    )
    .in("assignment_id", assignmentIds)
    .order("position", { ascending: true });

  if (sessionError) {
    logger.error("[Supabase] Remote assignment sessions load failed", {
      key,
      error: sessionError,
    });
    throw sessionError;
  }

  const { data: exerciseRows, error: exerciseError } = await client
    .from(TableNames.WorkoutAssignmentExercise)
    .select(
      "id, assignment_id, assignment_session_id, exercise_id, exercise_name, position, reps, weight, notes, goal, created_at, updated_at",
    )
    .in("assignment_id", assignmentIds)
    .order("position", { ascending: true });

  if (exerciseError) {
    logger.error("[Supabase] Remote assignment exercises load failed", {
      key,
      error: exerciseError,
    });
    throw exerciseError;
  }

  const groupBy = (rows: Row[] | null, field: string) => {
    const groups = new Map<string, Row[]>();
    (rows ?? []).forEach((row) => {
      const groupKey = String(row[field]);
      const group = groups.get(groupKey) ?? [];
      group.push(row);
      groups.set(groupKey, group);
    });
    return groups;
  };

  const sessionsByAssignmentId = groupBy(sessionRows, "assignment_id");
  const exercisesBySessionId = groupBy(exerciseRows, "assignment_session_id");

  return (assignmentRows ?? []).map((row) => ({
    id: row.id,
    assignmentName: row.assignment_name,
    planId: row.source_plan_id ?? "",
    planName: row.assignment_name,
    planSessions: (sessionsByAssignmentId.get(String(row.id)) ?? []).map(
      (session) => ({
        id: String(session.id),
        title: String(session.name),
        name: String(session.name),
        position: Number(session.position),
        goal: optionalString(session.goal),
        notes: optionalString(session.notes),
        planItems: (exercisesBySessionId.get(String(session.id)) ?? []).map(
          (exercise) => ({
            id: String(exercise.id),
            exercise_id: String(exercise.exercise_id),
            exercise_name: optionalString(exercise.exercise_name),
            position: Number(exercise.position),
            reps: optionalString(exercise.reps),
            weight: optionalString(exercise.weight),
            notes: optionalString(exercise.notes),
            goal: optionalString(exercise.goal),
          }),
        ),
      }),
    ),
    assignedUserId: row.assigned_to_user_id ?? undefined,
    allocatedByUserId: row.allocated_by_user_id ?? undefined,
    assignedUserName: undefined,
    completedExercises: {},
  }));
}

/**
 * Replaces the user's assignments: deletes them (sessions and exercises
 * cascade), then inserts assignments, sessions and exercises from `value`.
 */
async function saveAssignments(
  client: SupabaseClient,
  userId: string,
  value: unknown,
) {
  const assignments = Array.isArray(value) ? (value as Assignment[]) : [];

  const { error: deleteAssignmentsError } = await client
    .from(TableNames.WorkoutAssignment)
    .delete()
    .eq("user_id", userId);

  if (deleteAssignmentsError) {
    throw deleteAssignmentsError;
  }

  if (assignments.length === 0) {
    return;
  }

  const { error: insertAssignmentsError } = await client
    .from(TableNames.WorkoutAssignment)
    .insert(
      assignments.map((assignment) => ({
        id: assignment.id,
        user_id: userId,
        assignment_name:
          assignment.assignmentName ??
          assignment.assignment_name ??
          "Untitled assignment",
        assigned_to_user_id: assignment.assignedUserId ?? null,
        allocated_by_user_id: assignment.allocatedByUserId ?? null,
        description: assignment.description ?? null,
        goal: assignment.goal ?? null,
        notes: assignment.notes ?? null,
        source_plan_id: assignment.planId ?? null,
      })),
    );

  if (insertAssignmentsError) {
    throw insertAssignmentsError;
  }

  const sessionPayload = assignments.flatMap((assignment) =>
    Array.isArray(assignment.planSessions)
      ? assignment.planSessions.map((session: PlanSession, index: number) => ({
          id: session.id,
          assignment_id: assignment.id,
          name: session.name ?? session.title ?? `Day ${index + 1}`,
          position: session.position ?? index + 1,
          goal: session.goal ?? null,
          notes: session.notes ?? null,
        }))
      : [],
  );

  if (sessionPayload.length > 0) {
    const { error: insertSessionError } = await client
      .from(TableNames.WorkoutAssignmentSession)
      .insert(sessionPayload);

    if (insertSessionError) {
      throw insertSessionError;
    }
  }

  const exercisePayload = assignments.flatMap((assignment) =>
    Array.isArray(assignment.planSessions)
      ? assignment.planSessions.flatMap((session: PlanSession) =>
          Array.isArray(session.planItems)
            ? session.planItems.map((item: PlanItem, index: number) => ({
                id: item.id,
                assignment_id: assignment.id,
                assignment_session_id: session.id,
                exercise_id: item.exercise_id ?? item.id ?? "",
                exercise_name: item.exercise_name ?? null,
                position: item.position ?? index + 1,
                reps: item.reps ?? null,
                weight: item.weight ?? null,
                notes: item.notes ?? null,
                goal: item.goal ?? null,
              }))
            : [],
        )
      : [],
  );

  if (exercisePayload.length > 0) {
    const { error: insertExerciseError } = await client
      .from(TableNames.WorkoutAssignmentExercise)
      .insert(exercisePayload);

    if (insertExerciseError) {
      throw insertExerciseError;
    }
  }
}

/** `ASSIGNMENTS_KEY` ↔ `workout_assignment` and its session/exercise tables. */
export const assignmentRecordTables: JsonRecordTables = {
  load: loadAssignments,
  save: saveAssignments,
};
