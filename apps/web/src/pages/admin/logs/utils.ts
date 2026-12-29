/** An error or audit log entry. */
export type LogEntryRow = {
  id: string
  message: string
  details: unknown
  created_at: string | null
}

/** A user activity log entry. */
export type ActivityLogEntryRow = {
  id: string
  event_type: string | null
  event_data: unknown
  created_at: string | null
}

/** Formats an entry's details as text, using JSON for objects. */
export function formatDetails(details: unknown): string {
  if (!details) {
    return '—'
  }

  if (typeof details === 'string') {
    return details
  }

  try {
    return JSON.stringify(details, null, 2)
  } catch {
    // Circular or otherwise unserialisable details.
    return '(details could not be displayed)'
  }
}

/** Formats an entry's time, returning text that is not a date unchanged. */
export function formatTimestamp(value: string | null): string {
  if (!value) {
    return '—'
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return value
  }

  return date.toLocaleString()
}

/** Keeps the entries whose message, details or event contain the text. */
export function filterLogEntriesByText<T extends Record<string, unknown>>(
  entries: T[],
  filterText: string,
): T[] {
  const normalizedFilter = filterText.trim().toLowerCase()

  if (!normalizedFilter) {
    return entries
  }

  return entries.filter((entry) => {
    const searchableText = [
      typeof entry.message === 'string' ? entry.message : '',
      typeof entry.details === 'string'
        ? entry.details
        : JSON.stringify(entry.details ?? {}),
      typeof entry.event_type === 'string' ? entry.event_type : '',
      typeof entry.event_data === 'string'
        ? entry.event_data
        : JSON.stringify(entry.event_data ?? {}),
    ]
      .join(' ')
      .toLowerCase()

    return searchableText.includes(normalizedFilter)
  })
}
