/**
 * Two-level cache for profile snapshots: an in-memory promise per user (so
 * parallel callers share one request) and a copy in IndexedDB under
 * `profile:<userId>` (so the profile is available offline and on reload).
 *
 * Every profile write calls `invalidateSupabaseProfileCache`, and the web app
 * calls it after each sign-in, so a fresh copy is read at least once per
 * session.
 */
import {
  loadJsonRecord as loadDexieJsonRecord,
  saveJsonRecord as saveDexieJsonRecord,
} from "./dexie";
import { logger } from "./logging";
import type { SupabaseProfileSnapshot } from "./profileTypes";

type LocalCacheEntry = {
  userId: string;
  snapshot: SupabaseProfileSnapshot;
  storedAt: string;
};

const inMemory = new Map<string, Promise<SupabaseProfileSnapshot>>();

/** IndexedDB key for a user's cached profile. */
function localKey(userId: string) {
  return `profile:${userId}`;
}

/**
 * The profile cached in IndexedDB, or null when there is none or it cannot be
 * read.
 */
async function loadLocal(
  userId: string,
): Promise<SupabaseProfileSnapshot | null> {
  try {
    const entry = await loadDexieJsonRecord<LocalCacheEntry | null>(
      localKey(userId),
      null,
    );
    return entry?.snapshot ?? null;
  } catch (error) {
    logger.warn(
      "[Supabase] Could not load profile snapshot from local cache",
      error,
    );
    return null;
  }
}

/** Caches a profile in IndexedDB. Failures are only logged. */
async function saveLocal(userId: string, snapshot: SupabaseProfileSnapshot) {
  try {
    const entry: LocalCacheEntry = {
      userId,
      snapshot,
      storedAt: new Date().toISOString(),
    };
    await saveDexieJsonRecord(localKey(userId), entry);
  } catch (error) {
    logger.warn(
      "[Supabase] Could not persist profile snapshot to local cache",
      error,
    );
  }
}

/**
 * The cached snapshot for `userId`, or the result of `fetchRemote` (which is
 * then cached). `fetchRemote` sets `cacheable: false` for a result that must
 * not be stored in IndexedDB, such as the empty snapshot after a failed read.
 */
export function getCachedProfileSnapshot(
  userId: string,
  fetchRemote: () => Promise<{
    snapshot: SupabaseProfileSnapshot;
    cacheable: boolean;
  }>,
): Promise<SupabaseProfileSnapshot> {
  const cached = inMemory.get(userId);

  if (cached !== undefined) {
    return cached;
  }

  const pending = (async () => {
    const local = await loadLocal(userId);

    if (local) {
      return local;
    }

    const { snapshot, cacheable } = await fetchRemote();

    if (cacheable) {
      await saveLocal(userId, snapshot);
    }

    return snapshot;
  })();

  inMemory.set(userId, pending);
  return pending;
}

/**
 * Forgets the cached snapshot for one user (memory and IndexedDB), or the
 * in-memory snapshots of all users when `userId` is omitted.
 */
export async function invalidateSupabaseProfileCache(userId?: string) {
  if (!userId) {
    inMemory.clear();
    return;
  }

  inMemory.delete(userId);

  try {
    await saveDexieJsonRecord(localKey(userId), null);
  } catch (error) {
    logger.warn(
      "[Supabase] Could not clear local profile snapshot cache",
      error,
    );
  }
}
