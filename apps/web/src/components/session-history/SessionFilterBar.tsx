import { appTokens } from '../../constants/tokens'
import {
  EMPTY_SESSION_FILTERS,
  hasActiveFilters,
  SESSION_TYPE_OPTIONS,
  type SessionFilters,
  type SessionTypeFilter,
} from '../../features/session-history/domain/sessionFilters'
import { Button } from '../ui/Button'

type SessionFilterBarProps = {
  filters: SessionFilters
  onChange: (filters: SessionFilters) => void
  shownCount: number
  totalCount: number
}

/** Search box, type and date filters for the session history. */
export function SessionFilterBar({
  filters,
  onChange,
  shownCount,
  totalCount,
}: Readonly<SessionFilterBarProps>) {
  const update = (patch: Partial<SessionFilters>) =>
    onChange({ ...filters, ...patch })
  const isFiltered = hasActiveFilters(filters)

  return (
    <search className="mb-4 space-y-3 px-4 sm:px-0">
      <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
        <label className="block text-sm text-slate-700">
          <span className="font-medium">Search</span>
          <input
            type="search"
            value={filters.query}
            onChange={(event) => update({ query: event.target.value })}
            placeholder="Exercise, name, instructor or notes"
            className={`${appTokens.input} mt-1 w-full`}
          />
        </label>
        <label className="block text-sm text-slate-700">
          <span className="font-medium">Type</span>
          <select
            value={filters.type}
            onChange={(event) =>
              update({ type: event.target.value as SessionTypeFilter })
            }
            className={`${appTokens.input} mt-1 w-full`}
          >
            {SESSION_TYPE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:max-w-md">
        <label className="block text-sm text-slate-700">
          <span className="font-medium">From</span>
          <input
            type="date"
            value={filters.from}
            max={filters.to || undefined}
            onChange={(event) => update({ from: event.target.value })}
            className={`${appTokens.input} mt-1 w-full`}
          />
        </label>
        <label className="block text-sm text-slate-700">
          <span className="font-medium">To</span>
          <input
            type="date"
            value={filters.to}
            min={filters.from || undefined}
            onChange={(event) => update({ to: event.target.value })}
            className={`${appTokens.input} mt-1 w-full`}
          />
        </label>
      </div>
      {isFiltered ? (
        <div className="flex items-center gap-3 text-sm text-slate-600">
          <span>
            Showing {shownCount} of {totalCount}
          </span>
          <Button tone="chip" onClick={() => onChange(EMPTY_SESSION_FILTERS)}>
            Clear filters
          </Button>
        </div>
      ) : null}
    </search>
  )
}
