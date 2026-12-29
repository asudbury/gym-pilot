import { isNetworkError, isOffline } from "./connectivity";
import type { UserSession, UserSessionWorkoutItem } from "./dataServices/types";
import { updateUserSession } from "./dataServices/userSessionDataService";
import {
  listJsonRecordsByPrefix,
  removeJsonRecord,
  saveJsonRecord,
} from "./dexie";
import { logger } from "./logging";
import { saveWorkoutItemsForSession } from "./sessionWorkoutPersistence";

/** Window event fired whenever a session is queued or leaves the queue. */
export const PENDING_SESSIONS_UPDATED_EVENT =
  "gym-pilot-pending-sessions-updated";

/** A recorded session that is stored on this device until it can be uploaded. */
export type PendingSession = {
  session: UserSession;
  workoutItems: Partial<UserSessionWorkoutItem>[];
  queuedAt: string;
};

/** The outcome of uploading the waiting sessions. */
export type PendingSessionSyncResult = {
  uploaded: number;
  remaining: number;
  /** True when the backend rejected a session, so retrying alone may not help. */
  rejected: boolean;
};

/** Start of the storage key of every session a user has waiting. */
function getPendingSessionPrefix(userId: string) {
  return `pending-session:${userId}:`;
}

/** Storage key of one waiting session. */
function getPendingSessionKey(userId: string, sessionId: string) {
  return `${getPendingSessionPrefix(userId)}${sessionId}`;
}

/** Tells the page that the waiting sessions have changed. */
function notifyPendingSessionsUpdated() {
  if (typeof window !== "undefined") {
    globalThis.dispatchEvent(new CustomEvent(PENDING_SESSIONS_UPDATED_EVENT));
  }
}

/**
 * Uploads a session and its workout rows. Safe to repeat, because the session is
 * upserted by id and its workout rows are replaced.
 */
async function uploadSession(
  session: UserSession,
  workoutItems: Partial<UserSessionWorkoutItem>[],
  userId: string,
) {
  const { data, error } = await updateUserSession(session);
  if (error) {
    throw error;
  }

  if (workoutItems.length === 0) {
    return;
  }

  const result = await saveWorkoutItemsForSession(
    data?.id ?? session.id,
    workoutItems,
    userId,
  );
  if (!result.success) {
    throw result.error ?? new Error("Could not save workout items");
  }
}

/** Stores a session on this device to upload later. */
async function queueSession(
  session: UserSession,
  workoutItems: Partial<UserSessionWorkoutItem>[],
  userId: string,
) {
  const pending: PendingSession = {
    session,
    workoutItems,
    queuedAt: new Date().toISOString(),
  };

  // Local only: this must not go through the remote-backed storage helpers.
  await saveJsonRecord(getPendingSessionKey(userId, session.id), pending);
  notifyPendingSessionsUpdated();
}

/**
 * Saves a recorded session, keeping it on this device when the backend cannot be
 * reached. Errors where the backend rejects the session are thrown.
 *
 * @returns `"saved"` when uploaded, or `"queued"` when stored for later upload.
 */
export async function saveSessionOrQueue(
  session: UserSession,
  workoutItems: Partial<UserSessionWorkoutItem>[],
  userId: string,
): Promise<"saved" | "queued"> {
  if (!isOffline()) {
    try {
      await uploadSession(session, workoutItems, userId);
      return "saved";
    } catch (error) {
      if (!isOffline() && !isNetworkError(error)) {
        throw error;
      }
    }
  }

  await queueSession(session, workoutItems, userId);
  return "queued";
}

/** Lists the sessions waiting to upload for a user, oldest first. */
export async function listPendingSessions(
  userId: string,
): Promise<PendingSession[]> {
  const records = await listJsonRecordsByPrefix<PendingSession>(
    getPendingSessionPrefix(userId),
  );

  return records
    .map((record) => record.value)
    .sort((left, right) => left.queuedAt.localeCompare(right.queuedAt));
}

/**
 * Uploads the waiting sessions one by one. Stops if the connection drops, but
 * carries on past a rejected session.
 */
async function runSync(userId: string): Promise<PendingSessionSyncResult> {
  const pendingSessions = await listPendingSessions(userId);
  let uploaded = 0;
  let rejected = false;

  for (const pending of isOffline() ? [] : pendingSessions) {
    try {
      await uploadSession(pending.session, pending.workoutItems, userId);
      await removeJsonRecord(getPendingSessionKey(userId, pending.session.id));
      uploaded += 1;
    } catch (error) {
      logger.warn("[PendingSessions] Could not upload session", error);
      if (isOffline() || isNetworkError(error)) {
        break;
      }
      rejected = true;
    }
  }

  if (uploaded > 0) {
    notifyPendingSessionsUpdated();
  }

  return { uploaded, remaining: pendingSessions.length - uploaded, rejected };
}

const activeSyncs = new Map<string, Promise<PendingSessionSyncResult>>();

/**
 * Uploads the sessions waiting on this device. Sessions that fail stay queued.
 * Calls made while a sync is running share its result.
 */
export function syncPendingSessions(
  userId: string,
): Promise<PendingSessionSyncResult> {
  const activeSync = activeSyncs.get(userId);
  if (activeSync) {
    return activeSync;
  }

  const sync = runSync(userId).finally(() => activeSyncs.delete(userId));
  activeSyncs.set(userId, sync);
  return sync;
}
