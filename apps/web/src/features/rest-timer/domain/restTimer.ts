/** The rest lengths on offer, in seconds. */
export const REST_PRESETS = [60, 90, 120, 180]
const DEFAULT_REST_SECONDS = 90

/** Whole seconds left, rounded up. Both times are in milliseconds. */
export function getRemainingSeconds(endsAt: number, now: number): number {
  return Math.max(0, Math.ceil((endsAt - now) / 1000))
}

/** Formats seconds as m:ss. */
export function formatRestTime(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60)
  return `${minutes}:${String(totalSeconds % 60).padStart(2, '0')}`
}

/** Reads a saved rest length, ignoring anything that isn't a preset. */
export function resolveSavedRestSeconds(value: string | null): number {
  const seconds = Number(value)
  return REST_PRESETS.includes(seconds) ? seconds : DEFAULT_REST_SECONDS
}
