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
