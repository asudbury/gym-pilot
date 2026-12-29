/**
 * Pure helpers that build `user_workout` (TableNames.UserSession) rows for
 * sessionDataService.ts.
 */

/** The kinds of session that can be stored. */
export type SessionType = "class" | "personal_training" | "solo";

/** Unknown session types are stored as "solo". */
export function normalizeSessionTypeForPersistence(
  sessionType: string | null | undefined,
): SessionType {
  return sessionType === "class" || sessionType === "personal_training"
    ? sessionType
    : "solo";
}

/** A rating from 1 to 5 (number or numeric string), otherwise null. */
export function normalizeSessionRating(
  value: number | string | null | undefined,
): number | null {
  const rating = typeof value === "string" ? Number(value) : value;

  return typeof rating === "number" &&
    Number.isFinite(rating) &&
    rating >= 1 &&
    rating <= 5
    ? rating
    : null;
}

/** The trimmed text, or null when it is blank. */
function trimmedOrNull(value: string | null | undefined): string | null {
  return value?.trim() || null;
}

/** An id as text, or null when there is none. */
function idOrNull(value: string | number | null | undefined): string | null {
  return value == null ? null : String(value);
}

/** A timetable class the user attended or taught. */
export type AttendanceInput = {
  sessionId?: string | number | null;
  classId?: string | number | null;
  className?: string | null;
  instructorName?: string | null;
  startedAt?: string | null;
  attendanceType: "attended" | "taught";
  notes?: string | null;
  rating?: number | null;
  durationMinutes?: number | null;
};

/**
 * A row recording that the user attended or taught a session. Without an
 * explicit `sessionType`, a class id or name means "class", an instructor
 * means "personal_training", and anything else "solo".
 */
export function buildSessionBookingSessionPayload(
  input: AttendanceInput & {
    userId: string;
    metadata?: unknown;
    createdAt?: string | null;
    updatedAt?: string | null;
    role?: "client" | "trainer" | null;
    status?:
      "booked" | "cancelled" | "attended" | "no_show" | "declined" | null;
    sessionType?: SessionType | null;
  },
) {
  const now = new Date().toISOString();
  const nonClassType: SessionType = input.instructorName
    ? "personal_training"
    : "solo";
  const inferredType: SessionType =
    input.classId || input.className ? "class" : nonClassType;

  return {
    user_id: input.userId,
    session_id: idOrNull(input.sessionId),
    class_id: idOrNull(input.classId),
    class_name: input.className ?? null,
    trainer_name: trimmedOrNull(input.instructorName),
    start_at: input.startedAt ?? null,
    attendance_type: input.attendanceType,
    notes: trimmedOrNull(input.notes),
    rating: normalizeSessionRating(input.rating),
    duration_minutes: input.durationMinutes ?? null,
    metadata: input.metadata ?? null,
    created_at: input.createdAt ?? now,
    updated_at: input.updatedAt ?? now,
    role:
      input.role ?? (input.attendanceType === "taught" ? "trainer" : "client"),
    status: input.status ?? "attended",
    session_type: normalizeSessionTypeForPersistence(
      input.sessionType ?? inferredType,
    ),
  };
}

/** The details logged as user activity when attendance can't be stored. */
export function buildAttendanceActivityDetails(input: AttendanceInput) {
  return {
    sessionId: idOrNull(input.sessionId),
    classId: idOrNull(input.classId),
    className: input.className ?? null,
    instructorName: trimmedOrNull(input.instructorName),
    startedAt: input.startedAt ?? null,
    attendanceType: input.attendanceType,
    notes: trimmedOrNull(input.notes),
    rating: input.rating ?? null,
  };
}

/** A new session row (created before it is booked or recorded). */
export function buildSessionRecordPayload(input: {
  userId?: string | null;
  gymClubId?: number | null;
  sessionType: SessionType;
  classId?: string | null;
  className?: string | null;
  trainerId?: string | null;
  trainerName?: string | null;
  startAt: string;
  durationMinutes?: number | null;
  location?: string | null;
  capacity?: number | null;
  price?: number | null;
  metadata?: unknown;
}) {
  const now = new Date().toISOString();

  return {
    gym_club_id: input.gymClubId ?? null,
    session_type: normalizeSessionTypeForPersistence(input.sessionType),
    class_id: input.classId ?? null,
    class_name: input.className ?? null,
    trainer_id: input.trainerId ?? null,
    trainer_name: input.trainerName ?? null,
    start_at: input.startAt,
    duration_minutes: input.durationMinutes ?? null,
    location: input.location ?? null,
    capacity: input.capacity ?? null,
    price: input.price ?? null,
    metadata: input.metadata ?? null,
    user_id: input.userId ?? null,
    session_id: null,
    role: null,
    status: "attended",
    notes: null,
    rating: null,
    attendance_type: null,
    created_at: now,
    updated_at: now,
  };
}

/**
 * "2026-08-02" or "2026-08-02T…" → "2026-08-02" for a start boundary, or the
 * next day ("2026-08-03") for an end boundary. Anything else → undefined.
 */
export function normalizeDateBoundary(
  value: string | undefined,
  boundary: "start" | "end",
): string | undefined {
  const match = value?.split("T")[0]?.match(/^(\d{4})-(\d{2})-(\d{2})$/);

  if (!match) {
    return undefined;
  }

  const date = match[0];

  if (boundary === "start") {
    return date;
  }

  const next = new Date(`${date}T00:00:00`);
  next.setDate(next.getDate() + 1);

  return [
    next.getFullYear(),
    String(next.getMonth() + 1).padStart(2, "0"),
    String(next.getDate()).padStart(2, "0"),
  ].join("-");
}

/** True for Supabase errors that mean the table has not been created. */
export function isMissingTableError(error: unknown): boolean {
  const message =
    typeof error === "object" && error !== null && "message" in error
      ? (error as { message?: unknown }).message
      : undefined;

  return (
    typeof message === "string" &&
    (message.includes("Could not find the table") ||
      message.includes("does not exist"))
  );
}
