import type { UserSession } from '@gym-pilot/shared'
import { useNavigate } from 'react-router-dom'
import { formatDateTimeForDisplay } from '../../dateTimeFormatter'
import {
  getSessionEntryRating,
  getSessionEntryTitle,
} from '../../features/session-history/domain/sessionHistoryViewModel'
import { Button } from '../ui/Button'
import { DecorativeIcon } from '../ui/DecorativeIcon'

function formatAttendanceDate(value?: string | null) {
  if (!value) {
    return 'Unknown date'
  }

  const parsed = new Date(value)

  if (Number.isNaN(parsed.getTime())) {
    return value
  }

  return formatDateTimeForDisplay(parsed)
}

/** What clicking the card does, for its screen reader label. */
function getCardActionLabel(onCardClick: unknown, onSelect: unknown): string {
  if (onCardClick) {
    return 'Open'
  }
  if (onSelect) {
    return 'Select'
  }
  return 'Edit'
}

type SessionEntryCardProps = {
  entry: UserSession
  pendingDeleteEntryId?: string | null
  setPendingDeleteEntryId?: (id: string | null) => void
  deleteEntry?: (entryId: string) => void
  onSelect?: (sessionId: string) => void
  selected?: boolean
  onCardClick?: (sessionId: string) => void
  showEditButton?: boolean
  extendedDetails?: boolean
}

export function SessionEntryCard({
  entry,
  pendingDeleteEntryId,
  setPendingDeleteEntryId,
  deleteEntry,
  onSelect,
  selected,
  onCardClick,
  children,
  showEditButton = false,
  extendedDetails = true,
}: SessionEntryCardProps & { children?: React.ReactNode }) {
  const navigate = useNavigate()

  const handleCardClick = () => {
    if (onCardClick) {
      onCardClick(entry.id)
    } else if (onSelect) {
      onSelect(entry.id)
    } else {
      void navigate(`/sessions/${entry.id}/edit`)
    }
  }

  return (
    <div
      key={entry.id}
      className={`relative m-0 bg-white p-0 sm:m-4 sm:rounded-2xl sm:border sm:border-slate-200 sm:p-4 shadow-sm ${selected ? 'ring-2 ring-indigo-500' : ''}`}
    >
      {/*
        The whole card is clickable through this button, which sits behind the
        content. The content lets clicks through, except on its own controls.
      */}
      <button
        type="button"
        aria-label={`${getCardActionLabel(onCardClick, onSelect)} ${getSessionEntryTitle(entry)}`}
        onClick={handleCardClick}
        className="absolute inset-0 h-full w-full cursor-pointer sm:rounded-2xl"
      />
      <div className="pointer-events-none relative [&_a]:pointer-events-auto [&_button]:pointer-events-auto [&_input]:pointer-events-auto">
        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div className="flex items-center">
            {onSelect && (
              <input
                type="radio"
                name="session-selection"
                id={`session-${entry.id}`}
                checked={selected}
                onChange={() => onSelect(entry.id)}
                className="mr-4 h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300"
              />
            )}
            <div className="space-y-1">
              <p className="text-base font-semibold text-slate-900">
                {getSessionEntryTitle(entry)}
              </p>

              <p className="text-sm text-slate-600">
                {formatAttendanceDate(entry.start_at)}
              </p>
              {entry.trainer_name && extendedDetails ? (
                <p className="text-sm text-slate-600">
                  Instructor: {entry.trainer_name}
                </p>
              ) : null}
              {entry.notes && extendedDetails ? (
                <p className="text-sm text-slate-600">{entry.notes}</p>
              ) : null}
              {entry.duration_minutes != null && extendedDetails ? (
                <p className="text-sm text-slate-600">
                  Duration: {entry.duration_minutes} min
                </p>
              ) : null}

              {(() => {
                const rating = getSessionEntryRating(entry)
                return rating != null && extendedDetails ? (
                  <p className="text-sm text-slate-600">Rating: {rating} / 5</p>
                ) : null
              })()}
            </div>
          </div>

          {showEditButton && <Button onClick={handleCardClick}>Edit</Button>}

          {deleteEntry && (
            <div className="flex flex-wrap gap-2">
              {pendingDeleteEntryId === entry.id ? null : (
                <Button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    void navigate(`/sessions/${entry.id}/edit`)
                  }}
                  tone="chip"
                >
                  <DecorativeIcon icon="edit" className="h-4 w-4" />
                  <span>Edit</span>
                </Button>
              )}
              {pendingDeleteEntryId === entry.id ? (
                <>
                  <Button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      setPendingDeleteEntryId?.(null)
                    }}
                    tone="chip"
                  >
                    <DecorativeIcon icon="close" className="h-4 w-4" />
                    <span>Cancel</span>
                  </Button>
                  <Button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      deleteEntry(entry.id)
                    }}
                    tone="chip-destructive"
                  >
                    <DecorativeIcon icon="check" className="h-4 w-4" />
                    <span>Confirm</span>
                  </Button>
                </>
              ) : (
                <Button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    // Ask for confirmation first; Confirm does the delete.
                    setPendingDeleteEntryId?.(entry.id)
                  }}
                  tone="chip-rose"
                >
                  <DecorativeIcon icon="trash" className="h-4 w-4" />
                  <span>Delete</span>
                </Button>
              )}
            </div>
          )}
        </div>
        {children}
      </div>
    </div>
  )
}
