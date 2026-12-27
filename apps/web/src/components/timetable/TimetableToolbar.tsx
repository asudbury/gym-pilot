import type { Ref } from 'react'
import { appTokens } from '../../constants/tokens'
import { Button } from '../ui/Button'

type DayOption = { dateKey: string; label: string }

type TimetableToolbarProps = {
  lastRefreshedAt: string | null
  onRefresh: () => void
  days: DayOption[]
  /** A day's `dateKey`, or `'all'`. */
  activeDayKey: string
  onDayChange: (dayKey: string) => void
  instructorOptions: string[]
  activeInstructor: string
  onInstructorChange: (instructor: string) => void
  classOptions: string[]
  activeClassName: string
  onClassNameChange: (className: string) => void
  classSelectRef: Ref<HTMLSelectElement>
  /** Briefly outline the class filter (used for `?prefill=class`). */
  highlightClassFilter: boolean
}

/** Refresh button, day chips and the instructor and class filters. */
export function TimetableToolbar({
  lastRefreshedAt,
  onRefresh,
  days,
  activeDayKey,
  onDayChange,
  instructorOptions,
  activeInstructor,
  onInstructorChange,
  classOptions,
  activeClassName,
  onClassNameChange,
  classSelectRef,
  highlightClassFilter,
}: Readonly<TimetableToolbarProps>) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="text-sm text-slate-500">
          {lastRefreshedAt
            ? `Last refreshed: ${lastRefreshedAt}`
            : 'Refresh to update the latest timetable data.'}
        </div>
        <Button type="button" onClick={onRefresh} tone="chip">
          Refresh
        </Button>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          onClick={() => onDayChange('all')}
          tone={activeDayKey === 'all' ? 'chip-blue' : 'chip'}
        >
          All days
        </Button>
        {days.map((day) => (
          <Button
            key={day.dateKey}
            type="button"
            onClick={() => onDayChange(day.dateKey)}
            tone={activeDayKey === day.dateKey ? 'chip-blue' : 'chip'}
          >
            {day.label}
          </Button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-4">
        <label className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3 self-start text-sm text-slate-700">
          <span className="font-medium">Instructor</span>
          <select
            value={activeInstructor}
            onChange={(event) => onInstructorChange(event.target.value)}
            className={`min-w-36 ${appTokens.pill} text-sm text-slate-700`}
          >
            <option value="all">All</option>
            {instructorOptions.map((instructorName) => (
              <option key={instructorName} value={instructorName}>
                {instructorName}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm text-slate-700 sm:flex-row sm:items-center sm:gap-3">
          <span className="font-medium">Class</span>
          <select
            value={activeClassName}
            onChange={(event) => onClassNameChange(event.target.value)}
            ref={classSelectRef}
            className={`w-full min-w-0 sm:w-auto sm:min-w-36 ${appTokens.pill} text-sm text-slate-700 ${
              highlightClassFilter ? 'ring-2 ring-amber-300' : ''
            }`}
          >
            <option value="all">All</option>
            {classOptions.map((className) => (
              <option key={className} value={className}>
                {className}
              </option>
            ))}
          </select>
        </label>
      </div>
    </div>
  )
}
