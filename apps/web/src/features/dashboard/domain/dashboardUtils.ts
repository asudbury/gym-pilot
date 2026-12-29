/**
 * Formats a time relative to today, such as "Yesterday, 9:30", for the last
 * week and as a date before that. Null when missing or invalid.
 */
export function formatDashboardTimestamp(value?: string | null) {
  if (!value) {
    return null
  }

  const parsedDate = new Date(value)

  if (Number.isNaN(parsedDate.getTime())) {
    return null
  }

  const now = new Date()
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  )
  const startOfYesterday = new Date(startOfToday)
  startOfYesterday.setDate(startOfYesterday.getDate() - 1)
  const startOfSevenDaysAgo = new Date(startOfToday)
  startOfSevenDaysAgo.setDate(startOfSevenDaysAgo.getDate() - 6)

  const formattedTime = new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  }).format(parsedDate)

  if (parsedDate >= startOfToday) {
    return `Today, ${formattedTime}`
  }

  if (parsedDate >= startOfYesterday) {
    return `Yesterday, ${formattedTime}`
  }

  if (parsedDate >= startOfSevenDaysAgo) {
    const dayDifference = Math.floor(
      (startOfToday.getTime() - parsedDate.getTime()) / (24 * 60 * 60 * 1000),
    )
    if (dayDifference === 1) {
      return `Yesterday, ${formattedTime}`
    }

    return `${dayDifference} days ago, ${formattedTime}`
  }

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(parsedDate)
}

/**
 * The text for a stored timestamp such as a last sign-in, and whether to
 * highlight it because it is today.
 */
export function describeStoredTimestamp(value?: string | null): {
  text: string
  isToday: boolean
} {
  if (!value) {
    return { text: 'Not recorded yet', isToday: false }
  }

  const formattedTimestamp = formatDashboardTimestamp(value)

  if (!formattedTimestamp) {
    return { text: 'Invalid date', isToday: false }
  }

  return {
    text: formattedTimestamp,
    isToday: formattedTimestamp.startsWith('Today,'),
  }
}
