/** The parts of the browser `Storage` API the app uses; tests pass a fake. */
export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

/**
 * Returns `storage` when given, otherwise `localStorage`, or null when there is
 * no browser window.
 */
export function resolveLocalStorage(
  storage?: StorageLike | null,
): StorageLike | null {
  if (storage) {
    return storage
  }

  return typeof window === 'undefined' ? null : globalThis.localStorage
}
