import {
  resolveLocalStorage,
  type StorageLike,
} from '../../../utils/browserStorage'

const REMEMBERED_EMAIL_STORAGE_KEY = 'gym-pilot-remembered-email'
const REMEMBER_EMAIL_PREFERENCE_STORAGE_KEY =
  'gym-pilot-remember-email-preference'

export function readStoredRememberEmailPreference(
  storage?: StorageLike | null,
): boolean {
  const activeStorage = resolveLocalStorage(storage)

  if (!activeStorage) {
    return true
  }

  const storedPreference = activeStorage.getItem(
    REMEMBER_EMAIL_PREFERENCE_STORAGE_KEY,
  )
  return storedPreference === null ? true : storedPreference === 'true'
}

export function readStoredRememberedEmail(
  storage?: StorageLike | null,
): string {
  const activeStorage = resolveLocalStorage(storage)

  if (!activeStorage) {
    return ''
  }

  return activeStorage.getItem(REMEMBERED_EMAIL_STORAGE_KEY) ?? ''
}

export function persistRememberEmailPreference(
  shouldRememberEmail: boolean,
  storage?: StorageLike | null,
) {
  const activeStorage = resolveLocalStorage(storage)

  if (!activeStorage) {
    return
  }

  activeStorage.setItem(
    REMEMBER_EMAIL_PREFERENCE_STORAGE_KEY,
    String(shouldRememberEmail),
  )
}

export function persistRememberedEmail(
  value: string,
  shouldRememberEmail: boolean,
  storage?: StorageLike | null,
) {
  const activeStorage = resolveLocalStorage(storage)

  if (!activeStorage) {
    return
  }

  if (!shouldRememberEmail) {
    activeStorage.removeItem(REMEMBERED_EMAIL_STORAGE_KEY)
    return
  }

  const trimmedValue = value.trim()

  if (trimmedValue) {
    activeStorage.setItem(REMEMBERED_EMAIL_STORAGE_KEY, trimmedValue)
    return
  }

  activeStorage.removeItem(REMEMBERED_EMAIL_STORAGE_KEY)
}
