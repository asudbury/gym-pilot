import { GymClubSelector } from '../GymClubSelector'

type TimetableClubPickerProps = {
  clubId: string
  helperText: string
  isSaving: boolean
  message: string | null
  onChange: (clubId: string) => void
}

/** Lets the user choose which club's timetable to show. */
export function TimetableClubPicker({
  clubId,
  helperText,
  isSaving,
  message,
  onChange,
}: Readonly<TimetableClubPickerProps>) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 shadow-sm">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-slate-900">Club</p>
          <p className="mt-1 text-sm text-slate-600">{helperText}</p>
        </div>
        <div className="min-w-60">
          <GymClubSelector
            value={clubId}
            onChange={onChange}
            placeholder="Select a club"
            disabled={isSaving}
          />
        </div>
      </div>
      {isSaving && (
        <output className="mt-3 block text-sm text-slate-600">
          Saving your club…
        </output>
      )}
      {!isSaving && message ? (
        <p className="mt-3 text-sm text-slate-600">{message}</p>
      ) : null}
    </div>
  )
}
