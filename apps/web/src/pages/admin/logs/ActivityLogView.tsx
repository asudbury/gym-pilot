import { deleteAllActivity, getUserActivity } from '@gym-pilot/shared'
import { useEffect, useState } from 'react'
import { Button } from '../../../components/ui/Button'
import { StatusMessageNotification } from '../../../components/ui/StatusMessageNotification'
import {
  filterLogEntriesByText,
  formatDetails,
  formatTimestamp,
  type ActivityLogEntryRow,
} from './utils'
import { getListNotice } from '../../../utils/listNotice'

type ActivityLogViewProps = {
  logFilterText: string
  reloadCounter: number
}

/** The user activity log. */
export function ActivityLogView({
  logFilterText,
  reloadCounter,
}: Readonly<ActivityLogViewProps>) {
  const [activityLogs, setActivityLogs] = useState<ActivityLogEntryRow[]>([])
  const [loading, setLoading] = useState(true)
  const [clearing, setClearing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let isActive = true

    void (async () => {
      setLoading(true)
      const { data, error: queryError } = await getUserActivity()

      if (!isActive) {
        return
      }

      if (queryError) {
        setError('Could not load the log right now.')
        return
      }

      setActivityLogs(data ?? [])
      setLoading(false)
    })()

    return () => {
      isActive = false
    }
  }, [reloadCounter])

  const handleClearLogs = async () => {
    setClearing(true)
    setError(null)

    try {
      const { error: deleteError } = await deleteAllActivity()

      if (deleteError) {
        setError('Could not clear the logs right now.')
        return
      }

      setActivityLogs([])
    } catch {
      setError('Could not clear the logs right now.')
    } finally {
      setClearing(false)
    }
  }

  const filteredActivityLogs = filterLogEntriesByText(
    activityLogs,
    logFilterText,
  )

  if (loading) {
    return <div className="text-sm text-slate-600">Loading logs…</div>
  }

  const listNotice = getListNotice({
    totalCount: activityLogs.length,
    shownCount: filteredActivityLogs.length,
    emptyText: 'No activity log entries yet.',
    noMatchesText: 'No activity log entries match this filter.',
  })

  return (
    <section>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-slate-900">Activity log</h2>
        <div className="flex items-center gap-2">
          <span className="text-sm text-slate-500">
            {filteredActivityLogs.length} / {activityLogs.length} rows
          </span>
          <Button
            tone="default"
            onClick={() => void handleClearLogs()}
            disabled={clearing}
          >
            {clearing ? 'Clearing…' : 'Clear log'}
          </Button>
        </div>
      </div>
      <StatusMessageNotification
        message={error}
        tone="error"
        className="mb-3"
      />
      <div className="space-y-3">
        {listNotice?.kind === 'empty' && (
          <div className="rounded-xl border border-dashed border-slate-200 p-4 text-sm text-slate-600">
            {listNotice.text}
          </div>
        )}
        {listNotice === null &&
          filteredActivityLogs.map((entry) => (
            <article
              key={entry.id}
              className="rounded-xl border border-slate-200 bg-slate-50 p-3"
            >
              <div className="mb-2 flex items-center justify-between gap-3">
                <div className="text-sm font-semibold text-slate-900">
                  {entry.event_type ?? 'activity'}
                </div>
                <div className="text-xs text-slate-500">
                  {formatTimestamp(entry.created_at)}
                </div>
              </div>
              <pre className="overflow-x-auto whitespace-pre-wrap wrap-break-word text-xs text-slate-700">
                {formatDetails(entry.event_data)}
              </pre>
            </article>
          ))}
      </div>
    </section>
  )
}
