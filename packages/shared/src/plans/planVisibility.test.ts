import type { Assignment, Plan, User, UserRole } from "@gym-pilot/types";
import { describe, expect, it } from "vitest";
import {
  filterAssignmentsForViewer,
  filterPlansForViewer,
  filterUsersForViewer,
  resolveEffectiveUserRole,
} from "./planVisibility";

function makeUser(id: string, role: UserRole, trainerId: string | null = null) {
  return { id, name: id, role, roles: [role], trainerId } as User;
}

const users = [
  makeUser("trainer", "trainer"),
  makeUser("other-trainer", "trainer"),
  makeUser("own-client", "client", "trainer"),
  makeUser("other-client", "client", "other-trainer"),
];

const plans = [
  { id: "no-creator" },
  { id: "by-trainer", createdByUserId: "trainer" },
  { id: "by-other-trainer", createdByUserId: "other-trainer" },
  { id: "by-own-client", createdByUserId: "own-client" },
  { id: "by-other-client", createdByUserId: "other-client" },
] as Plan[];

const assignments = [
  { id: "unassigned" },
  { id: "to-trainer", assignedUserId: "trainer" },
  { id: "to-own-client", assignedUserId: "own-client" },
  { id: "to-other-client", assignedUserId: "other-client" },
  { id: "to-other-trainer", assignedUserId: "other-trainer" },
] as Assignment[];

const ids = (items: { id: string }[]) => items.map((item) => item.id);

describe("resolveEffectiveUserRole", () => {
  it("picks the most powerful role in the list", () => {
    expect(resolveEffectiveUserRole({ roles: ["client", "admin"] })).toBe(
      "admin",
    );
    expect(resolveEffectiveUserRole({ roles: ["client", "trainer"] })).toBe(
      "trainer",
    );
    expect(resolveEffectiveUserRole({ roles: ["guest", "client"] })).toBe(
      "client",
    );
  });

  it("falls back to the single role", () => {
    expect(resolveEffectiveUserRole({ role: "trainer", roles: [] })).toBe(
      "trainer",
    );
    expect(resolveEffectiveUserRole({})).toBeUndefined();
  });
});

describe.each([
  ["no role", {}],
  ["a guest", { id: "g", roles: ["guest"] as UserRole[] }],
  ["an admin", { id: "a", roles: ["admin"] as UserRole[] }],
])("for %s", (_label, viewer) => {
  it("shows everything", () => {
    expect(filterUsersForViewer(users, viewer)).toBe(users);
    expect(filterPlansForViewer(plans, users, viewer)).toBe(plans);
    expect(filterAssignmentsForViewer(assignments, users, viewer)).toBe(
      assignments,
    );
  });
});

describe("for a trainer", () => {
  const viewer = { id: "trainer", roles: ["trainer"] as UserRole[] };

  it("shows themselves and their own clients", () => {
    expect(ids(filterUsersForViewer(users, viewer))).toEqual([
      "trainer",
      "own-client",
    ]);
  });

  it("shows their plans, any client's plans and plans with no creator", () => {
    expect(ids(filterPlansForViewer(plans, users, viewer))).toEqual([
      "no-creator",
      "by-trainer",
      "by-own-client",
      "by-other-client",
    ]);
  });

  it("shows assignments to themselves or any client", () => {
    expect(ids(filterAssignmentsForViewer(assignments, users, viewer))).toEqual(
      ["to-trainer", "to-own-client", "to-other-client"],
    );
  });
});

describe("for a client", () => {
  const viewer = { id: "own-client", roles: ["client"] as UserRole[] };

  it("shows only themselves", () => {
    expect(ids(filterUsersForViewer(users, viewer))).toEqual(["own-client"]);
  });

  it("shows their plans and plans with no creator", () => {
    expect(ids(filterPlansForViewer(plans, users, viewer))).toEqual([
      "no-creator",
      "by-own-client",
    ]);
  });

  it("shows only their assignments", () => {
    expect(ids(filterAssignmentsForViewer(assignments, users, viewer))).toEqual(
      ["to-own-client"],
    );
  });

  it("shows no users when the id is unknown", () => {
    expect(filterUsersForViewer(users, { roles: ["client"] })).toEqual([]);
  });
});
