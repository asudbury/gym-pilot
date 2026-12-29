import { listJsonRecords } from '@gym-pilot/shared'
import { useEffect, useMemo, useState } from 'react'
import { AdminSectionShell } from '../../components/admin/AdminSectionShell'

/** Lists the JSON records stored in this browser. */
export function AdminDatabasePage() {
  const [databaseEntries, setDatabaseEntries] = useState<
    Array<{ key: string; value: unknown }>
  >([])

  useEffect(() => {
    void listJsonRecords().then((records) => setDatabaseEntries(records))
  }, [])

  const formattedEntries = useMemo(
    () =>
      databaseEntries.map((entry) => ({
        ...entry,
        value:
          typeof entry.value === 'string'
            ? entry.value
            : JSON.stringify(entry.value, null, 2),
      })),
    [databaseEntries],
  )

  return (
    <AdminSectionShell
      title="Database"
      subtitle="Inspect the stored JSON records"
      className="max-w-6xl"
      icon="database"
    >
      <div>
        {formattedEntries.map((entry) => (
          <div
            key={entry.key}
            className="rounded-2xl border border-slate-200 bg-white p-3 mb-4 mt-4"
          >
            <p className="text-sm font-semibold text-slate-800">{entry.key}</p>
            <pre className="mt-2 overflow-x-auto whitespace-pre-wrap text-xs text-slate-600">
              {String(entry.value)}
            </pre>
          </div>
        ))}
      </div>
    </AdminSectionShell>
  )
}
