import { beforeEach, describe, expect, it, vi } from "vitest";
import type { UserSessionWorkoutItem } from "./dataServices/types";

type Row = Partial<UserSessionWorkoutItem>;

const db = vi.hoisted(() => ({
  rows: [] as Array<Record<string, unknown>>,
  failOn: null as "select" | "insert" | "delete" | null,
}));

/**
 * A stand-in for the workout item table. Like the real one, it rejects a
 * repeated id and a repeated position within a session.
 */
vi.mock("./supabase", () => ({
  getSupabaseClient: () => ({
    from: () => {
      let action: "select" | "insert" | "delete" = "select";
      let payload: Array<Record<string, unknown>> = [];
      const filters: Array<(row: Record<string, unknown>) => boolean> = [];
      const matches = (row: Record<string, unknown>) =>
        filters.every((filter) => filter(row));

      const run = () => {
        if (db.failOn === action) {
          return { data: null, error: new Error(`${action} failed`) };
        }
        if (action === "delete") {
          db.rows = db.rows.filter((row) => !matches(row));
        }
        if (action === "insert") {
          const next = [...db.rows, ...payload];
          const ids = new Set(next.map((row) => row.id));
          const positions = new Set(
            next.map((row) => `${row.session_id}:${row.item_index}`),
          );
          if (ids.size < next.length || positions.size < next.length) {
            return { data: null, error: new Error("duplicate key") };
          }
          db.rows = next;
        }
        return { data: db.rows.filter(matches), error: null };
      };

      const query = {
        select: () => query,
        insert: (rows: Array<Record<string, unknown>>) => {
          action = "insert";
          payload = rows;
          return query;
        },
        delete: () => {
          action = "delete";
          return query;
        },
        eq: (column: string, value: unknown) => {
          filters.push((row) => row[column] === value);
          return query;
        },
        in: (column: string, values: unknown[]) => {
          filters.push((row) => values.includes(row[column]));
          return query;
        },
        then: (resolve: (result: unknown) => void) => resolve(run()),
      };
      return query;
    },
  }),
}));

import { saveWorkoutItemsForSession } from "./sessionWorkoutPersistence";

const saved = (id: string, position: number): Row => ({
  id,
  session_id: "s1",
  user_id: "u1",
  exercise_name: id,
  category: "exercise",
  item_index: position,
  sort_order: position,
});

/** The names stored for the session, in display order. */
const storedNames = () =>
  db.rows
    .filter((row) => row.session_id === "s1")
    .sort((left, right) => Number(left.sort_order) - Number(right.sort_order))
    .map((row) => row.exercise_name);

describe("saveWorkoutItemsForSession", () => {
  beforeEach(() => {
    db.rows = [saved("squat", 0), saved("bench", 1), saved("row", 2)];
    db.failOn = null;
  });

  it("saves after one exercise is removed and another added", async () => {
    const result = await saveWorkoutItemsForSession(
      "s1",
      [
        saved("bench", 1),
        saved("row", 2),
        { id: "curl", exercise_name: "curl", category: "exercise" },
      ],
      "u1",
    );

    expect(result.success).toBe(true);
    expect(storedNames()).toEqual(["bench", "row", "curl"]);
  });

  it("keeps the order the items are given in", async () => {
    await saveWorkoutItemsForSession(
      "s1",
      [saved("row", 2), saved("squat", 0), saved("bench", 1)],
      "u1",
    );

    expect(storedNames()).toEqual(["row", "squat", "bench"]);
  });

  it.each(["select", "insert", "delete"] as const)(
    "keeps the saved exercises when the %s fails",
    async (action) => {
      db.failOn = action;

      const result = await saveWorkoutItemsForSession(
        "s1",
        [saved("bench", 1)],
        "u1",
      );

      expect(result.success).toBe(false);
      expect(storedNames()).toEqual(
        expect.arrayContaining(["squat", "bench", "row"]),
      );
    },
  );

  it("leaves one copy when a save is retried after the delete failed", async () => {
    db.failOn = "delete";
    await saveWorkoutItemsForSession("s1", [saved("bench", 1)], "u1");
    db.failOn = null;
    await saveWorkoutItemsForSession("s1", [saved("bench", 1)], "u1");

    expect(storedNames()).toEqual(["bench"]);
  });

  it("removes every exercise when given none, leaving other sessions alone", async () => {
    db.rows.push({ ...saved("other", 0), session_id: "s2" });

    await saveWorkoutItemsForSession("s1", [], "u1");

    expect(db.rows.map((row) => row.id)).toEqual(["other"]);
  });
});
