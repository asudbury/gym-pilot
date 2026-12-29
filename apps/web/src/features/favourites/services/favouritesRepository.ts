import {
  createPersistenceRepository,
  loadJsonRecord as loadDexieJsonRecord,
  loadSupabaseJsonRecord,
  removeJsonRecord as removeDexieJsonRecord,
  removeSupabaseJsonRecord,
  saveJsonRecord as saveDexieJsonRecord,
  saveSupabaseJsonRecord,
  type PersistenceRepository,
} from '@gym-pilot/shared'
import { FAVORITES_KEY } from '../../../constants/storageKeys'
import {
  normalizeFavouritesState,
  type FavouritesStorageValue,
} from '../domain/quickLinks'

const LOCAL_ONLY_KEYS = new Set(['gym-pilot-auth-session'])

/** Whether a key is also saved to Supabase. */
function shouldUseRemoteForKey(key: string) {
  return !LOCAL_ONLY_KEYS.has(key)
}

let favouritesRepository: PersistenceRepository | undefined

/**
 * Returns the shared favourites repository, creating it on first use. It
 * ignores every key but `FAVORITES_KEY`.
 */
export function createFavouritesRepository(): PersistenceRepository {
  if (favouritesRepository) {
    return favouritesRepository
  }

  favouritesRepository = createPersistenceRepository({
    loadLocal: async <T>(key: string, fallback: T) => {
      if (key !== FAVORITES_KEY) {
        return fallback
      }

      return loadDexieJsonRecord<T>(key, fallback)
    },
    saveLocal: async <T>(key: string, value: T) => {
      if (key !== FAVORITES_KEY) {
        return
      }

      await saveDexieJsonRecord(key, value)
    },
    removeLocal: async (key: string) => {
      if (key !== FAVORITES_KEY) {
        return
      }

      await removeDexieJsonRecord(key)
    },
    listLocal: async () => [],
    loadRemote: async <T>(key: string) => {
      if (key !== FAVORITES_KEY) {
        return { found: false, value: null }
      }

      return loadSupabaseJsonRecord<T>(key)
    },
    saveRemote: async <T>(key: string, value: T) => {
      if (key !== FAVORITES_KEY) {
        return
      }

      await saveSupabaseJsonRecord(key, value)
    },
    removeRemote: async (key: string) => {
      if (key !== FAVORITES_KEY) {
        return
      }

      await removeSupabaseJsonRecord(key)
    },
    isRemoteEnabled: () => true,
    shouldUseRemoteForKey,
  })

  return favouritesRepository
}

/** Loads the user's favourites. */
export async function loadFavouritesStorage(): Promise<FavouritesStorageValue> {
  const repository = createFavouritesRepository()
  const storedValue = await repository.load<unknown>(FAVORITES_KEY, {
    favorites: [],
    folders: [],
  })
  return normalizeFavouritesState(storedValue)
}

/** Saves the user's favourites. */
export async function saveFavouritesStorage(value: FavouritesStorageValue) {
  const repository = createFavouritesRepository()
  await repository.save(FAVORITES_KEY, value)
}
