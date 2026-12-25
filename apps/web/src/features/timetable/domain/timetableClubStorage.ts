const CLUB_ID_PATTERN = /^\d+$/

/** Returns true for a Virgin Active club id, which is a string of digits. */
export function isValidTimetableClubId(value: string | null | undefined) {
  return CLUB_ID_PATTERN.test(value?.trim() ?? '')
}

/**
 * Reads the club a signed-out visitor last chose on this device.
 * Returns an empty string when nothing valid is stored or storage is unavailable.
 */
export function readStoredTimetableClubId(
  storage: Pick<Storage, 'getItem'> | null | undefined,
  key: string,
): string {
  try {
    const value = storage?.getItem(key)?.trim() ?? ''
    return isValidTimetableClubId(value) ? value : ''
  } catch {
    return ''
  }
}

/** Remembers a signed-out visitor's club on this device. Storage errors are ignored. */
export function writeStoredTimetableClubId(
  storage: Pick<Storage, 'setItem'> | null | undefined,
  key: string,
  clubId: string,
) {
  try {
    storage?.setItem(key, clubId.trim())
  } catch {
    // Remembering the club is optional
  }
}

/**
 * Picks the club to show first: the club saved on the signed-in user's profile,
 * otherwise the club stored on this device.
 */
export function resolveInitialTimetableClubId(
  profileClubId: string | null | undefined,
  storedClubId: string,
): string {
  return profileClubId?.trim() || storedClubId
}
