import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { UserSession } from "./dataServices/types";

const { records, updateUserSession, saveWorkoutItemsForSession } = vi.hoisted(
  () => ({
    records: new Map<string, unknown>(),
    updateUserSession: vi.fn(),
    saveWorkoutItemsForSession: vi.fn(),
  }),
);

vi.mock("./dexie", () => ({
  saveJsonRecord: async (key: string, value: unknown) => {
    records.set(key, value);
  },
  removeJsonRecord: async (key: string) => {
    records.delete(key);
  },
  listJsonRecordsByPrefix: async (prefix: string) =>
    [...records]
      .filter(([key]) => key.startsWith(prefix))
      .map(([key, value]) => ({ key, value })),
}));
vi.mock("./dataServices/userSessionDataService", () => ({ updateUserSession }));
vi.mock("./sessionWorkoutPersistence", () => ({ saveWorkoutItemsForSession }));

import {
  listPendingSessions,
  saveSessionOrQueue,
  syncPendingSessions,
} from "./pendingSessions";

const session = (id: string) => ({ id }) as UserSession;
const items = [{ id: "item-1", exercise_name: "Squat" }];
const networkError = { message: "TypeError: Failed to fetch" };
const rejection = { message: "permission denied" };

beforeEach(() => {
  records.clear();
  updateUserSession.mockReset().mockResolvedValue({ data: null, error: null });
  saveWorkoutItemsForSession.mockReset().mockResolvedValue({ success: true });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("saveSessionOrQueue", () => {
  it("uploads straight away when online", async () => {
    expect(await saveSessionOrQueue(session("a"), items, "u1")).toBe("saved");
    expect(saveWorkoutItemsForSession).toHaveBeenCalledWith("a", items, "u1");
    expect(records.size).toBe(0);
  });

  it("queues without calling the backend when offline", async () => {
    vi.stubGlobal("navigator", { onLine: false });
    expect(await saveSessionOrQueue(session("a"), items, "u1")).toBe("queued");
    expect(updateUserSession).not.toHaveBeenCalled();
    expect(await listPendingSessions("u1")).toHaveLength(1);
  });

  it("queues everything when the connection drops part way", async () => {
    saveWorkoutItemsForSession.mockResolvedValue({
      success: false,
      error: networkError,
    });
    expect(await saveSessionOrQueue(session("a"), items, "u1")).toBe("queued");
    const [pending] = await listPendingSessions("u1");
    expect(pending?.workoutItems).toEqual(items);
  });

  it("throws, and does not queue, when the backend rejects it", async () => {
    updateUserSession.mockResolvedValue({ data: null, error: rejection });
    await expect(saveSessionOrQueue(session("a"), items, "u1")).rejects.toBe(
      rejection,
    );
    expect(records.size).toBe(0);
  });
});

describe("syncPendingSessions", () => {
  const queue = async (...ids: string[]) => {
    vi.stubGlobal("navigator", { onLine: false });
    for (const id of ids) {
      await saveSessionOrQueue(session(id), items, "u1");
    }
    vi.unstubAllGlobals();
  };

  it("uploads and clears the queue", async () => {
    await queue("a", "b");
    expect(await syncPendingSessions("u1")).toEqual({
      uploaded: 2,
      remaining: 0,
      rejected: false,
    });
    expect(records.size).toBe(0);
  });

  it("never uploads another user's sessions", async () => {
    await queue("a");
    expect((await syncPendingSessions("u2")).uploaded).toBe(0);
    expect(records.size).toBe(1);
  });

  it("keeps a rejected session and still uploads the rest", async () => {
    await queue("a", "b");
    updateUserSession.mockImplementation(async ({ id }: UserSession) => ({
      data: null,
      error: id === "a" ? rejection : null,
    }));
    expect(await syncPendingSessions("u1")).toEqual({
      uploaded: 1,
      remaining: 1,
      rejected: true,
    });
  });

  it("stops at the first network error and keeps the queue", async () => {
    await queue("a", "b");
    updateUserSession.mockResolvedValue({ data: null, error: networkError });
    expect(await syncPendingSessions("u1")).toEqual({
      uploaded: 0,
      remaining: 2,
      rejected: false,
    });
    expect(updateUserSession).toHaveBeenCalledTimes(1);
  });

  it("shares one upload between simultaneous calls", async () => {
    await queue("a");
    await Promise.all([syncPendingSessions("u1"), syncPendingSessions("u1")]);
    expect(updateUserSession).toHaveBeenCalledTimes(1);
  });
});
