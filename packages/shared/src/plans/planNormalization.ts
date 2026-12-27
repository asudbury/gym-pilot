/**
 * Pure helpers that turn possibly-incomplete stored or user-entered plan data
 * into complete `Plan`, `Assignment` and `PlanItem` objects.
 *
 * Every missing id gets a new UUID, and every missing text field gets a
 * readable fallback, so the UI never has to handle `undefined`.
 */
import type {
  Assignment,
  Plan,
  PlanItem,
  PlanSession,
  User,
} from "@gym-pilot/types";
import { createUUID } from "../utils";

const UNTITLED_PLAN = "Untitled plan";

export function normalizePlanItem(item: Partial<PlanItem> = {}): PlanItem {
  return {
    id: item.id || createUUID(),
    exercise_id: item.exercise_id || item.id || "",
    exercise_name: item.exercise_name || item.id || "Untitled exercise",
    reps: item.reps ?? "",
    workingSets: item.workingSets ?? "",
    notes: item.notes ?? "",
    weight: item.weight ?? "",
    goal: item.goal ?? "",
  };
}

/**
 * Fills in session ids, titles ("Day 1", "Day 2", … by position) and plan
 * items. Anything that is not an array is treated as empty.
 */
export function normalizePlanSessions(sessions: unknown): PlanSession[] {
  if (!Array.isArray(sessions)) {
    return [];
  }

  return (sessions as PlanSession[]).map((session, index) => ({
    ...session,
    id: session.id || createUUID(),
    title: session.title?.trim() || `Day ${index + 1}`,
    planItems: Array.isArray(session.planItems)
      ? session.planItems.map((item) => normalizePlanItem(item))
      : [],
  }));
}

/** True when at least one session has an exercise in it. */
export function hasAnyPlanItems(sessions: PlanSession[]): boolean {
  return sessions.some((session) => (session.planItems?.length ?? 0) > 0);
}

/** A plan always has a name and at least one (possibly empty) session. */
export function normalizePlan(plan: Plan): Plan {
  const sessions = normalizePlanSessions(plan.planSessions);

  return {
    ...plan,
    planName: plan.planName || UNTITLED_PLAN,
    planSessions:
      sessions.length > 0
        ? sessions
        : [{ id: createUUID(), title: "Day 1", planItems: [] }],
  };
}

export function normalizeAssignment(assignment: Assignment): Assignment {
  return {
    ...assignment,
    planName: assignment.planName || UNTITLED_PLAN,
    planSessions: normalizePlanSessions(assignment.planSessions),
    completedExercises: assignment.completedExercises ?? {},
  };
}

/** A new assignment of `basePlan` to `user`, with its own copy of the sessions. */
export function createAssignmentCopy(
  basePlan: Plan,
  user: User,
  allocatorUserId?: string,
): Assignment {
  return {
    id: createUUID(),
    assignmentName: `${basePlan.planName} - ${user.name}`,
    planId: basePlan.id,
    planName: basePlan.planName,
    planSessions: normalizePlanSessions(basePlan.planSessions),
    assignedUserId: user.id,
    allocatedByUserId: allocatorUserId?.trim() || undefined,
    assignedUserName: user.name,
    completedExercises: {},
  };
}

/** "Jane O'Brien" → "jane-o-brien"; falls back to "user". */
export function buildUserSlug(name: string): string {
  return (
    name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") || "user"
  );
}
