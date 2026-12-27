import { describeStoredTimestamp } from '../../features/dashboard/domain/dashboardUtils'

/** A stored timestamp such as a last sign-in, in bold when it is today. */
export function StoredTimestamp({
  value,
}: Readonly<{ value?: string | null }>) {
  const { text, isToday } = describeStoredTimestamp(value)

  return (
    <span
      className={
        isToday ? 'font-semibold text-slate-900 dark:text-slate-100' : undefined
      }
    >
      {text}
    </span>
  )
}
