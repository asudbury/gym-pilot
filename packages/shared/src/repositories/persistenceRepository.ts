import { logger } from "../logging";

/**
 * The shape returned when a remote persistence layer has already stored a value.
 */
export type RemoteRecordResponse<T> = {
  found: boolean;
  value: T | null;
};

/**
 * The dependencies required to create a persistence repository that can read and
 * write through local and remote stores.
 */
export type PersistenceRepositoryDependencies<TLocalResponse = unknown> = {
  loadLocal: <T>(key: string, fallback: T) => Promise<T>;
  saveLocal: <T>(key: string, value: T) => Promise<void>;
  removeLocal: (key: string) => Promise<void>;
  listLocal: () => Promise<TLocalResponse>;
  loadRemote: <T>(key: string) => Promise<RemoteRecordResponse<T>>;
  saveRemote: <T>(key: string, value: T) => Promise<void>;
  removeRemote: (key: string) => Promise<void>;
  isRemoteEnabled: () => boolean;
  shouldUseRemoteForKey: (key: string) => boolean;
};

/**
 * A small repository abstraction that coordinates storage across local and
 * remote persistence layers.
 */
export interface PersistenceRepository<TListResponse = unknown> {
  load<T>(key: string, fallback: T): Promise<T>;
  save<T>(key: string, value: T): Promise<void>;
  remove(key: string): Promise<void>;
  list<TResponse = TListResponse>(): Promise<TResponse>;
}

/** Logs a storage failure that the app can carry on from. */
function logPersistenceWarning(
  operation: string,
  key: string,
  error: unknown,
): void {
  logger.warn("[persistenceRepository] Non-fatal persistence error", {
    operation,
    key,
    error,
  });
}

/** Whether two values are the same when written as JSON. */
function areValuesEqual(a: unknown, b: unknown): boolean {
  if (a === b) {
    return true;
  }

  try {
    return JSON.stringify(a) === JSON.stringify(b);
  } catch {
    return false;
  }
}

/**
 * Creates a repository that prefers local storage but can fall back to or sync
 * with a remote store when enabled for a given key.
 */
export function createPersistenceRepository<TListResponse = unknown>(
  dependencies: PersistenceRepositoryDependencies<TListResponse>,
): PersistenceRepository<TListResponse> {
  const {
    loadLocal,
    saveLocal,
    removeLocal,
    listLocal,
    loadRemote,
    saveRemote,
    removeRemote,
    isRemoteEnabled,
    shouldUseRemoteForKey,
  } = dependencies;
  const lastSavedValues = new Map<string, unknown>();
  const usesRemote = (key: string) =>
    isRemoteEnabled() && shouldUseRemoteForKey(key);

  /** Reads the key from the remote store, or returns the fallback. */
  async function loadRemoteOrFallback<T>(
    key: string,
    fallback: T,
    stage: string,
  ): Promise<T> {
    if (!usesRemote(key)) {
      return fallback;
    }
    try {
      const remote = await loadRemote<T>(key);
      if (remote.found && remote.value !== null) {
        return remote.value;
      }
    } catch (error) {
      logPersistenceWarning(stage, key, error);
    }
    return fallback;
  }

  /** True when the value matches what was last saved, or what is stored locally. */
  async function isUnchanged(key: string, value: unknown): Promise<boolean> {
    const previousValue = lastSavedValues.get(key);
    if (previousValue !== undefined && areValuesEqual(previousValue, value)) {
      return true;
    }

    const missingMarker = Symbol("missing");
    try {
      const existingValue = await loadLocal<unknown>(key, missingMarker);
      return (
        existingValue !== missingMarker && areValuesEqual(existingValue, value)
      );
    } catch (error) {
      logPersistenceWarning("load-local-before-save", key, error);
      return false;
    }
  }

  return {
    async load<T>(key: string, fallback: T): Promise<T> {
      const missingMarker = Symbol("missing");
      let localValue: T | typeof missingMarker;

      try {
        localValue = await loadLocal<T | typeof missingMarker>(
          key,
          missingMarker,
        );
      } catch (error) {
        logPersistenceWarning("load-local", key, error);
        return loadRemoteOrFallback(
          key,
          fallback,
          "load-remote-after-local-error",
        );
      }

      if (localValue !== missingMarker) {
        return localValue;
      }
      return loadRemoteOrFallback(
        key,
        fallback,
        "load-remote-after-local-miss",
      );
    },
    async save<T>(key: string, value: T): Promise<void> {
      const shouldSkipRemoteSave = await isUnchanged(key, value);

      await saveLocal(key, value);
      lastSavedValues.set(key, value);

      if (shouldSkipRemoteSave) {
        return;
      }

      if (usesRemote(key)) {
        try {
          await saveRemote(key, value);
        } catch (error) {
          logPersistenceWarning("save-remote", key, error);
          lastSavedValues.delete(key);
        }
      }
    },
    async remove(key: string): Promise<void> {
      if (isRemoteEnabled() && shouldUseRemoteForKey(key)) {
        try {
          await removeRemote(key);
        } catch (error) {
          logPersistenceWarning("remove-remote", key, error);
        }
      }

      await removeLocal(key);
    },
    async list<TResponse = unknown>(): Promise<TResponse> {
      return listLocal() as unknown as Promise<TResponse>;
    },
  };
}
