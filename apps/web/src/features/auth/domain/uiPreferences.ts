import {
  resolveLocalStorage,
  type StorageLike,
} from '../../../utils/browserStorage'

export type ThemePreference = 'light' | 'dark'

const THEME_STORAGE_KEY = 'gym-pilot-theme-preference'

export function readStoredThemePreference(
  storage?: StorageLike | null,
): ThemePreference {
  const activeStorage = resolveLocalStorage(storage)

  if (!activeStorage) {
    return 'light'
  }

  const storedTheme = activeStorage.getItem(THEME_STORAGE_KEY)
  return storedTheme === 'dark' ? 'dark' : 'light'
}

export function persistThemePreference(
  themePreference: ThemePreference,
  storage?: StorageLike | null,
) {
  const activeStorage = resolveLocalStorage(storage)

  if (!activeStorage) {
    return
  }

  activeStorage.setItem(THEME_STORAGE_KEY, themePreference)
}
