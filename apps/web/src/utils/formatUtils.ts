/**
 * Capitalises each word and turns underscores into spaces. A leading "BB" or
 * "DB" (barbell, dumbbell) stays in upper case.
 */
export const formatLabel = (value?: string | null) => {
  const input = value ?? ''
  return input
    .replaceAll('_', ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((word, index) => {
      // If the first word is 'BB' or 'DB' (case-insensitive), keep it as is (uppercase)
      if (
        index === 0 &&
        (word.toUpperCase() === 'BB' || word.toUpperCase() === 'DB')
      ) {
        return word.toUpperCase()
      }
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
    })
    .join(' ')
}

/**
 * Reads a database value as text: strings as they are, numbers as digits,
 * anything else (null, objects) as an empty string.
 */
export function textOrEmpty(value: unknown): string {
  if (typeof value === 'string') {
    return value
  }
  if (typeof value === 'number' || typeof value === 'bigint') {
    return String(value)
  }
  return ''
}

/** Capitalises the destination in a "Back to …" label; other labels are unchanged. */
export function formatBackLabel(label: string): string {
  const parts = label.split(' ')
  const isBackTo =
    parts.length >= 3 &&
    parts[0].toLowerCase() === 'back' &&
    parts[1].toLowerCase() === 'to'

  if (!isBackTo) {
    return label
  }

  parts[2] = parts[2].charAt(0).toUpperCase() + parts[2].slice(1)
  return parts.join(' ')
}
