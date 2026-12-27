/**
 * Who can see which users, plans and assignments.
 *
 * | Viewer role        | Users                    | Plans                                   | Assignments                    |
 * | ------------------ | ------------------------ | --------------------------------------- | ------------------------------ |
 * | none, guest, admin | all                      | all                                     | all                            |
 * | trainer            | self + own clients       | own, any client's, or with no creator   | own or any client's            |
 * | client             | self                     | own, or with no creator                 | own                            |
 *
 * A viewer with several roles is treated as their most powerful one
 * (admin > trainer > client > guest).
 */
import type { Assignment, Plan, User, UserRole } from "@gym-pilot/types";
import { normalizeUserRoles } from "../utils";

export type PlanViewer = {
  id?: string;
  role?: UserRole;
  roles?: UserRole[];
};

const ROLE_PRIORITY: UserRole[] = ["admin", "trainer", "client", "guest"];

export function resolveEffectiveUserRole(
  viewer: PlanViewer,
): UserRole | undefined {
  return (
    ROLE_PRIORITY.find((role) => viewer.roles?.includes(role)) ?? viewer.role
  );
}

function isClient(user: Partial<User>): boolean {
  return normalizeUserRoles(user.roles, user.role).includes("client");
}

/** True when the viewer sees everything (no role yet, guest or admin). */
function seesEverything(role: UserRole | undefined): boolean {
  return !role || role === "guest" || role === "admin";
}

export function filterUsersForViewer(
  users: User[],
  viewer: PlanViewer,
): User[] {
  const viewerId = viewer.id?.trim();
  const role = resolveEffectiveUserRole(viewer);

  if (seesEverything(role)) {
    return users;
  }

  if (role === "trainer") {
    return users.filter(
      (user) =>
        user.id === viewerId || (isClient(user) && user.trainerId === viewerId),
    );
  }

  return viewerId ? users.filter((user) => user.id === viewerId) : [];
}

export function filterPlansForViewer(
  plans: Plan[],
  users: User[],
  viewer: PlanViewer,
): Plan[] {
  const viewerId = viewer.id?.trim();
  const role = resolveEffectiveUserRole(viewer);

  if (seesEverything(role)) {
    return plans;
  }

  const clientIds = new Set(users.filter(isClient).map((user) => user.id));

  return plans.filter((plan) => {
    const creatorId = plan.createdByUserId?.trim();

    if (!creatorId || creatorId === viewerId) {
      return true;
    }

    return role === "trainer" && clientIds.has(creatorId);
  });
}

export function filterAssignmentsForViewer(
  assignments: Assignment[],
  users: User[],
  viewer: PlanViewer,
): Assignment[] {
  const viewerId = viewer.id?.trim();
  const role = resolveEffectiveUserRole(viewer);

  if (seesEverything(role)) {
    return assignments;
  }

  const clientIds = new Set(users.filter(isClient).map((user) => user.id));

  return assignments.filter((assignment) => {
    const assignedUserId = assignment.assignedUserId?.trim();

    if (role === "trainer") {
      return Boolean(
        assignedUserId &&
        (assignedUserId === viewerId || clientIds.has(assignedUserId)),
      );
    }

    return assignedUserId === viewerId;
  });
}
