import {
  loadJsonRecord as loadDexieJsonRecord,
  saveJsonRecord as saveDexieJsonRecord,
  removeJsonRecord as removeDexieJsonRecord,
  listJsonRecords as listDexieJsonRecords,
} from "./dexie";
import {
  loadSupabaseJsonRecord,
  removeSupabaseJsonRecord,
  saveSupabaseJsonRecord,
} from "./dataServices/jsonRecordDataService";
import { createPersistenceRepository } from "./repositories";

/**
 * Minimal persistence contract used by the shared storage helpers.
 */
export interface IPersistenceStore {
  load<T>(key: string, fallback: T): Promise<T>;
  save<T>(key: string, value: T): Promise<void>;
}

const LOCAL_ONLY_KEYS = new Set(["gym-pilot-auth-session"]);

/** Whether a key is also saved to Supabase. */
function shouldUseSupabaseForKey(key: string) {
  return !LOCAL_ONLY_KEYS.has(key);
}

/**
 * Local persistence adapter backed by IndexedDB through the Dexie helpers.
 */
export class DexiePersistence implements IPersistenceStore {
  async load<T>(key: string, fallback: T): Promise<T> {
    return loadJsonRecord<T>(key, fallback);
  }

  async save<T>(key: string, value: T): Promise<void> {
    await saveJsonRecord(key, value);
  }

  async remove(key: string): Promise<void> {
    await removeJsonRecord(key);
  }
}

const persistenceRepository = createPersistenceRepository({
  loadLocal: async <T>(key: string, fallback: T) => {
    return loadDexieJsonRecord<T>(key, fallback);
  },
  saveLocal: async <T>(key: string, value: T) => {
    await saveDexieJsonRecord(key, value);
  },
  removeLocal: async (key: string) => {
    await removeDexieJsonRecord(key);
  },
  listLocal: async () => listDexieJsonRecords(),
  loadRemote: async <T>(key: string) => loadSupabaseJsonRecord<T>(key),
  saveRemote: async <T>(key: string, value: T) => {
    await saveSupabaseJsonRecord(key, value);
  },
  removeRemote: async (key: string) => {
    await removeSupabaseJsonRecord(key);
  },
  isRemoteEnabled: () => true,
  shouldUseRemoteForKey: (key: string) => shouldUseSupabaseForKey(key),
});

/**
 * Loads a JSON record from the shared persistence layer, falling back to the
 * provided value if the record cannot be read.
 */
export async function loadJsonRecord<T>(key: string, fallback: T): Promise<T> {
  try {
    const localValue = await persistenceRepository.load<T>(key, fallback);
    return localValue;
  } catch {
    // An unreadable record is treated like a missing one: the caller's fallback is the result.
    return fallback;
  }
}

/**
 * Saves a JSON record through the shared persistence repository.
 */
export async function saveJsonRecord<T>(key: string, value: T): Promise<void> {
  await persistenceRepository.save(key, value);
}

/**
 * Removes a JSON record from the shared persistence layer.
 */
export async function removeJsonRecord(key: string): Promise<void> {
  await persistenceRepository.remove(key);
}

/**
 * Lists the JSON records currently persisted through the shared repository.
 */
export async function listJsonRecords(): Promise<
  Array<{ key: string; value: unknown }>
> {
  return persistenceRepository.list<Array<{ key: string; value: unknown }>>();
}
