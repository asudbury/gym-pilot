import { describe, expect, it } from "vitest";
import {
  buildAttendanceActivityDetails,
  buildSessionBookingSessionPayload,
  isMissingTableError,
  normalizeDateBoundary,
  normalizeSessionRating,
  normalizeSessionTypeForPersistence,
} from "./sessionPayloads";

describe("normalizeSessionTypeForPersistence", () => {
  it("keeps known types and stores anything else as solo", () => {
    expect(normalizeSessionTypeForPersistence("class")).toBe("class");
    expect(normalizeSessionTypeForPersistence("personal_training")).toBe(
      "personal_training",
    );
    expect(normalizeSessionTypeForPersistence("workshop")).toBe("solo");
    expect(normalizeSessionTypeForPersistence(null)).toBe("solo");
  });
});

describe("normalizeSessionRating", () => {
  it("accepts 1 to 5 as numbers or numeric strings", () => {
    expect(normalizeSessionRating(4)).toBe(4);
    expect(normalizeSessionRating("2")).toBe(2);
  });

  it("rejects anything else", () => {
    expect(normalizeSessionRating(0)).toBeNull();
    expect(normalizeSessionRating(6)).toBeNull();
    expect(normalizeSessionRating("abc")).toBeNull();
    expect(normalizeSessionRating(null)).toBeNull();
  });
});

describe("buildSessionBookingSessionPayload", () => {
  const base = { userId: "user-1", attendanceType: "attended" as const };

  it("defaults the role, status and session type", () => {
    const payload = buildSessionBookingSessionPayload({
      ...base,
      sessionId: "session-1",
    });

    expect(payload).toMatchObject({
      session_id: "session-1",
      role: "client",
      status: "attended",
      session_type: "solo",
    });
  });

  it("infers the session type from the class or instructor", () => {
    expect(
      buildSessionBookingSessionPayload({ ...base, className: "Spin" })
        .session_type,
    ).toBe("class");
    expect(
      buildSessionBookingSessionPayload({ ...base, instructorName: "Alex" })
        .session_type,
    ).toBe("personal_training");
  });

  it("makes trainers the role for taught sessions", () => {
    expect(
      buildSessionBookingSessionPayload({ ...base, attendanceType: "taught" })
        .role,
    ).toBe("trainer");
  });

  it("trims text, stringifies ids and drops invalid ratings", () => {
    expect(
      buildSessionBookingSessionPayload({
        ...base,
        classId: 12,
        instructorName: "  Alex ",
        notes: "   ",
        rating: 9,
      }),
    ).toMatchObject({
      class_id: "12",
      trainer_name: "Alex",
      notes: null,
      rating: null,
    });
  });
});

describe("buildAttendanceActivityDetails", () => {
  it("records the same cleaned-up details", () => {
    expect(
      buildAttendanceActivityDetails({
        attendanceType: "attended",
        sessionId: 7,
        instructorName: " Alex ",
        notes: "",
      }),
    ).toEqual({
      sessionId: "7",
      classId: null,
      className: null,
      instructorName: "Alex",
      startedAt: null,
      attendanceType: "attended",
      notes: null,
      rating: null,
    });
  });
});

describe("normalizeDateBoundary", () => {
  it("keeps the date for a start boundary", () => {
    expect(normalizeDateBoundary("2026-08-02T10:00:00Z", "start")).toBe(
      "2026-08-02",
    );
  });

  it("moves to the next day for an end boundary, across months", () => {
    expect(normalizeDateBoundary("2026-08-31", "end")).toBe("2026-09-01");
  });

  it("ignores anything that isn't a date", () => {
    expect(normalizeDateBoundary("yesterday", "start")).toBeUndefined();
    expect(normalizeDateBoundary(undefined, "end")).toBeUndefined();
  });
});

describe("isMissingTableError", () => {
  it("recognises Supabase's missing-table messages", () => {
    expect(isMissingTableError({ message: "Could not find the table x" })).toBe(
      true,
    );
    expect(
      isMissingTableError({ message: 'relation "x" does not exist' }),
    ).toBe(true);
    expect(isMissingTableError({ message: "permission denied" })).toBe(false);
    expect(isMissingTableError(null)).toBe(false);
  });
});
