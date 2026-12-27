import { describe, expect, it, vi } from "vitest";
import { getSupabaseClient } from "../supabase";
import { listSessions } from "./sessionDataService";

vi.mock("../supabase", () => ({
  getSupabaseClient: vi.fn(),
}));

describe("listSessions", () => {
  it("queries from the start of the first day to the start of the day after the last", async () => {
    const from = "2026-08-02";
    const to = "2026-08-02";
    const gte = vi.fn().mockImplementation(function (this: unknown) {
      return this;
    });
    const lte = vi.fn().mockImplementation(function (this: unknown) {
      return this;
    });
    const order = vi.fn().mockResolvedValue({ data: [], error: null });
    const select = vi.fn().mockImplementation(function (this: unknown) {
      return this;
    });

    const query = {
      eq: vi.fn().mockImplementation(function (this: unknown) {
        return this;
      }),
      gte,
      lte,
      order,
      select,
    };

    const client = {
      from: vi.fn().mockReturnValue(query),
    };

    vi.mocked(getSupabaseClient).mockReturnValue(client as never);

    await listSessions({ from, to });

    expect(gte).toHaveBeenCalledWith("start_at", "2026-08-02");
    expect(lte).toHaveBeenCalledWith("start_at", "2026-08-03");
  });

  it("keeps only rows that start on the requested local days", async () => {
    const at = (date: string) => new Date(date).toISOString();
    const rows = [
      { id: "before", start_at: at("2026-08-01T23:59:00") },
      { id: "first", start_at: at("2026-08-02T00:00:00") },
      { id: "last", start_at: at("2026-08-02T23:59:00") },
      { id: "after", start_at: at("2026-08-03T00:00:00") },
      { id: "no-start", start_at: null },
    ];
    const query = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      gte: vi.fn().mockReturnThis(),
      lte: vi.fn().mockReturnThis(),
      order: vi.fn().mockResolvedValue({ data: rows, error: null }),
    };
    vi.mocked(getSupabaseClient).mockReturnValue({
      from: vi.fn().mockReturnValue(query),
    } as never);

    const { sessions } = await listSessions({
      from: "2026-08-02",
      to: "2026-08-02",
    });

    expect(sessions.map((session) => session.id)).toEqual(["first", "last"]);
    expect(sessions[0].session).toMatchObject({ start_at: rows[1].start_at });
  });
});
