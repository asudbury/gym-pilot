import type { Assignment, Plan, PlanSession, User } from "@gym-pilot/types";
import { describe, expect, it } from "vitest";
import {
  buildUserSlug,
  createAssignmentCopy,
  hasAnyPlanItems,
  normalizeAssignment,
  normalizePlan,
  normalizePlanItem,
  normalizePlanSessions,
} from "./planNormalization";

const user = { id: "u1", name: "Sam" } as User;

describe("normalizePlanItem", () => {
  it("fills every missing field", () => {
    const item = normalizePlanItem();

    expect(item.id).toEqual(expect.any(String));
    expect(item).toMatchObject({
      exercise_id: "",
      exercise_name: "Untitled exercise",
      reps: "",
      workingSets: "",
      notes: "",
      weight: "",
      goal: "",
    });
  });

  it("falls back to the item id for the exercise id and name", () => {
    expect(normalizePlanItem({ id: "squat" })).toMatchObject({
      id: "squat",
      exercise_id: "squat",
      exercise_name: "squat",
    });
  });

  it("keeps values that are present", () => {
    expect(
      normalizePlanItem({
        id: "a",
        exercise_id: "b",
        exercise_name: "Bench",
        reps: "5",
      }),
    ).toMatchObject({
      id: "a",
      exercise_id: "b",
      exercise_name: "Bench",
      reps: "5",
    });
  });
});

describe("normalizePlanSessions", () => {
  it("treats anything but an array as no sessions", () => {
    expect(normalizePlanSessions(undefined)).toEqual([]);
    expect(normalizePlanSessions("nope")).toEqual([]);
  });

  it("numbers untitled sessions by position and trims titles", () => {
    const sessions = normalizePlanSessions([
      { title: "  Legs  " },
      { title: "   " },
      {},
    ] as PlanSession[]);

    expect(sessions.map((session) => session.title)).toEqual([
      "Legs",
      "Day 2",
      "Day 3",
    ]);
    expect(sessions.every((session) => session.id)).toBe(true);
    expect(sessions.every((session) => Array.isArray(session.planItems))).toBe(
      true,
    );
  });

  it("normalises each plan item", () => {
    const [session] = normalizePlanSessions([
      { id: "s1", title: "A", planItems: [{ id: "x" }] },
    ]);

    expect(session.id).toBe("s1");
    expect(session.planItems[0]).toMatchObject({ id: "x", exercise_name: "x" });
  });
});

describe("hasAnyPlanItems", () => {
  it("is true only when some session has an exercise", () => {
    expect(hasAnyPlanItems([])).toBe(false);
    expect(hasAnyPlanItems(normalizePlanSessions([{}, {}]))).toBe(false);
    expect(
      hasAnyPlanItems(
        normalizePlanSessions([{}, { planItems: [{ id: "x" }] }]),
      ),
    ).toBe(true);
  });
});

describe("normalizePlan", () => {
  it("gives an empty plan a name and one empty day", () => {
    const plan = normalizePlan({ id: "p1" } as Plan);

    expect(plan.planName).toBe("Untitled plan");
    expect(plan.planSessions).toHaveLength(1);
    expect(plan.planSessions?.[0]).toMatchObject({
      title: "Day 1",
      planItems: [],
    });
  });

  it("keeps the other plan fields", () => {
    const plan = normalizePlan({
      id: "p1",
      planName: "Strength",
      createdByUserId: "u1",
      planSessions: [{ id: "s1", title: "A", planItems: [] }],
    } as Plan);

    expect(plan).toMatchObject({
      id: "p1",
      planName: "Strength",
      createdByUserId: "u1",
    });
    expect(plan.planSessions).toEqual([
      { id: "s1", title: "A", planItems: [] },
    ]);
  });
});

describe("normalizeAssignment", () => {
  it("fills the name and completed exercises but adds no default day", () => {
    const assignment = normalizeAssignment({ id: "a1" } as Assignment);

    expect(assignment).toMatchObject({
      id: "a1",
      planName: "Untitled plan",
      planSessions: [],
      completedExercises: {},
    });
  });
});

describe("createAssignmentCopy", () => {
  const basePlan = {
    id: "p1",
    planName: "Strength",
    planSessions: [{ id: "s1", title: "A", planItems: [{ id: "x" }] }],
  } as Plan;

  it("copies the plan for the user", () => {
    const assignment = createAssignmentCopy(basePlan, user, " trainer-1 ");

    expect(assignment).toMatchObject({
      assignmentName: "Strength - Sam",
      planId: "p1",
      planName: "Strength",
      assignedUserId: "u1",
      assignedUserName: "Sam",
      allocatedByUserId: "trainer-1",
      completedExercises: {},
    });
    expect(assignment.id).toEqual(expect.any(String));
    expect(assignment.planSessions?.[0].planItems[0]).toMatchObject({
      id: "x",
    });
  });

  it("does not share session arrays with the plan", () => {
    const assignment = createAssignmentCopy(basePlan, user);

    expect(assignment.planSessions).not.toBe(basePlan.planSessions);
    expect(assignment.allocatedByUserId).toBeUndefined();
  });
});

describe("buildUserSlug", () => {
  it("makes a lowercase, hyphenated slug", () => {
    expect(buildUserSlug("  Jane O'Brien ")).toBe("jane-o-brien");
  });

  it("falls back to 'user' when nothing is left", () => {
    expect(buildUserSlug("!!!")).toBe("user");
  });
});
