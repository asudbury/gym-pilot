import { createUUID, type UserSessionWorkoutItem } from '@gym-pilot/shared'
import clsx from 'clsx'
import { useEffect, useState } from 'react'
import { appTokens } from '../constants/tokens'
import { formatDateForDisplay } from '../dateTimeFormatter'
import {
  applyLastPerformance,
  describePerformance,
  getExerciseKey,
  type LastPerformance,
} from '../features/session-record/domain/lastPerformance'
import { formatLabel } from '../utils/formatUtils'
import { useIsDesktop } from '../utils/useMediaQuery'
import { ExerciseMultiPicker } from './exercises/ExerciseMultiPicker'
import { ItemControls } from './ItemControls'
import { Button } from './ui/Button'

/** Returns a new id for a workout item. */
export function createSessionWorkoutItemId() {
  return createUUID()
}

/** Adds items to the end of the list, giving an id to any without one. */
function addSessionWorkoutItems(
  items: Partial<UserSessionWorkoutItem>[],
  newItems: Partial<UserSessionWorkoutItem>[],
): Partial<UserSessionWorkoutItem>[] {
  const newWorkoutItems = newItems.map((item) => ({
    id: createSessionWorkoutItemId(),
    ...item,
  }))
  return [...items, ...newWorkoutItems]
}

/** Returns the items without the one at `index`. */
function removeSessionWorkoutItem(
  items: Partial<UserSessionWorkoutItem>[],
  index: number,
): Partial<UserSessionWorkoutItem>[] {
  return items.filter((_, i) => i !== index)
}

/** Moves the item at `index` one place up or down. */
function reorderSessionWorkoutItem(
  items: Partial<UserSessionWorkoutItem>[],
  index: number,
  direction: 'up' | 'down',
): Partial<UserSessionWorkoutItem>[] {
  const newItems = [...items]
  const [movedItem] = newItems.splice(index, 1)
  const newIndex = direction === 'up' ? index - 1 : index + 1
  newItems.splice(newIndex, 0, movedItem)
  return newItems
}

/** Applies `updates` to the item with the given id. */
function updateSessionWorkoutItem(
  items: Partial<UserSessionWorkoutItem>[],
  itemId: string,
  updates: Partial<UserSessionWorkoutItem>,
): Partial<UserSessionWorkoutItem>[] {
  return items.map((item) =>
    item.id === itemId ? { ...item, ...updates } : item,
  )
}

type SessionWorkoutEditorProps = {
  items: Partial<UserSessionWorkoutItem>[]
  onChange: (items: Partial<UserSessionWorkoutItem>[]) => void
  className?: string
  /** Each exercise's most recent numbers, shown as "Last time". */
  lastPerformance?: Map<string, LastPerformance>
}

/**
 * The item to show expanded: the active one if it is still in the list,
 * otherwise the first.
 */
export function resolveExpandedWorkoutItemId(
  items: Partial<UserSessionWorkoutItem>[],
  activeItemId: string | null,
) {
  if (items.length === 0) {
    return null
  }

  if (activeItemId && items.some((item) => item.id === activeItemId)) {
    return activeItemId
  }

  return items[0]?.id ?? null
}

/** Editor for the exercises in a session: add, edit, reorder and remove. */
export function SessionWorkoutEditor({
  items,
  onChange,
  className = '',
  lastPerformance,
}: Readonly<SessionWorkoutEditorProps>) {
  const isDesktop = useIsDesktop()
  const [expandedItemId, setExpandedItemId] = useState<string | null>(() =>
    resolveExpandedWorkoutItemId(items, null),
  )
  const [moved, setMoved] = useState<string | null>(null)
  const [showExercisePicker, setShowExercisePicker] = useState(false)
  const [showEditExercisePicker, setShowEditExercisePicker] = useState<
    string | null
  >(null)

  useEffect(() => {
    if (moved) {
      const timer = setTimeout(() => {
        setMoved(null)
      }, 500)
      return () => clearTimeout(timer)
    }
  }, [moved])

  const handleExpandItem = (itemId: string) => {
    setExpandedItemId((current) => (current === itemId ? null : itemId))
  }

  return (
    <div className={`${className}`}>
      <div className="mb-2 flex flex-col gap-2 sm:flex-row sm:items-center">
        <Button
          tone="blue"
          onClick={() => setShowExercisePicker(true)}
          className="w-full min-h-10 px-3 py-2 sm:w-auto"
        >
          Add Exercises
        </Button>
        <ExerciseMultiPicker
          isOpen={showExercisePicker}
          onSelectExercises={(exercises) => {
            const newItems = addSessionWorkoutItems(
              items,
              exercises.map((exercise) => ({
                category: 'exercise',
                exercise_name: formatLabel(exercise.name),
                exercise_id: exercise.id,
              })),
            )
            onChange(newItems)
            setShowExercisePicker(false)
          }}
          onCancel={() => setShowExercisePicker(false)}
        />
      </div>

      {items.map((item, index) => {
        const itemId = item.id ?? null
        const isExpanded = itemId !== null && expandedItemId === itemId
        const isEditingExercises =
          itemId !== null && showEditExercisePicker === itemId
        const lastTime = lastPerformance?.get(getExerciseKey(item))

        return (
          <div
            key={item.id}
            className={clsx(
              'rounded-2xl border border-slate-200 bg-white p-3 transition-colors sm:p-4',
              {
                'bg-yellow-100': itemId !== null && moved === itemId,
              },
            )}
          >
            <div className="flex flex-col gap-3 md:flex-row md:items-center">
              <div className="flex flex-1 items-center gap-2">
                <Button
                  tone="default"
                  className="min-h-10 px-3 py-2 text-xs"
                  onClick={() => handleExpandItem(item.id!)}
                  aria-label={isExpanded ? 'Collapse item' : 'Expand item'}
                >
                  {isExpanded ? '−' : '+'}
                </Button>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-slate-800">
                    {item.exercise_name?.trim() || 'Untitled item'}
                  </div>
                  {lastTime ? (
                    <div className="text-xs text-slate-500">
                      Last time: {describePerformance(lastTime.values)} (
                      {formatDateForDisplay(lastTime.date)})
                    </div>
                  ) : null}
                </div>
              </div>
              <ItemControls
                itemName={item.exercise_name || 'item'}
                onRemove={() =>
                  onChange(removeSessionWorkoutItem(items, index))
                }
                onReorder={(direction) => {
                  const reorderedItems = reorderSessionWorkoutItem(
                    items,
                    index,
                    direction,
                  )
                  const movedItem =
                    reorderedItems[direction === 'up' ? index - 1 : index + 1]
                  if (movedItem) {
                    setMoved(movedItem.id!)
                  }
                  onChange(reorderedItems)
                }}
                isFirst={index === 0}
                isLast={index === items.length - 1}
                removeText={isDesktop}
                className="w-full justify-end md:w-auto"
              />
            </div>

            {isExpanded ? (
              <div className="mt-3 space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-3">
                <div className="flex flex-col gap-2 md:flex-row">
                  {item.category === 'exercise' ? (
                    <ExerciseMultiPicker
                      isOpen={isEditingExercises}
                      onSelectExercises={(exercises) => {
                        const newItems = exercises.map((exercise) => ({
                          category: 'exercise' as const,
                          exercise_name: formatLabel(exercise.name),
                          exercise_id: exercise.id,
                        }))
                        const itemsWithoutOld = removeSessionWorkoutItem(
                          items,
                          index,
                        )
                        const finalItems = addSessionWorkoutItems(
                          itemsWithoutOld,
                          newItems,
                        )
                        onChange(finalItems)
                        setExpandedItemId(finalItems.at(-1)?.id ?? null)
                        setShowEditExercisePicker(null)
                      }}
                      onCancel={() => setShowEditExercisePicker(null)}
                    />
                  ) : (
                    <input
                      value={item.exercise_name || ''}
                      onChange={(event) => {
                        onChange(
                          updateSessionWorkoutItem(items, item.id!, {
                            exercise_name: event.target.value,
                          }),
                        )
                      }}
                      placeholder="Exercise or activity"
                      className={`${appTokens.input} flex-1 min-w-12`}
                    />
                  )}
                </div>

                {lastTime ? (
                  <Button
                    tone="chip"
                    onClick={() =>
                      onChange(
                        updateSessionWorkoutItem(
                          items,
                          item.id!,
                          applyLastPerformance(item, lastTime.values),
                        ),
                      )
                    }
                  >
                    Use last time ({describePerformance(lastTime.values)})
                  </Button>
                ) : null}

                <div className="grid gap-2 md:grid-cols-2">
                  <input
                    value={item.sets ?? ''}
                    onChange={(event) => {
                      onChange(
                        updateSessionWorkoutItem(items, item.id!, {
                          sets: event.target.value,
                        }),
                      )
                    }}
                    placeholder="Sets"
                    className={`${appTokens.input}`}
                  />
                  <input
                    value={item.reps ?? ''}
                    onChange={(event) => {
                      onChange(
                        updateSessionWorkoutItem(items, item.id!, {
                          reps: event.target.value,
                        }),
                      )
                    }}
                    placeholder="Reps"
                    className={`${appTokens.input}`}
                  />
                  <input
                    value={item.weight ?? ''}
                    onChange={(event) => {
                      onChange(
                        updateSessionWorkoutItem(items, item.id!, {
                          weight: event.target.value,
                        }),
                      )
                    }}
                    placeholder="Weight"
                    className={`${appTokens.input}`}
                  />
                  <input
                    value={item.duration_minutes ?? ''}
                    onChange={(event) => {
                      onChange(
                        updateSessionWorkoutItem(items, item.id!, {
                          duration_minutes: event.target.value,
                        }),
                      )
                    }}
                    placeholder="Duration (mins)"
                    className={`${appTokens.input}`}
                  />
                  <input
                    value={item.distance_km ?? ''}
                    onChange={(event) => {
                      onChange(
                        updateSessionWorkoutItem(items, item.id!, {
                          distance_km: event.target.value,
                        }),
                      )
                    }}
                    placeholder="Distance (km)"
                    className={`${appTokens.input}`}
                  />
                  <input
                    value={item.speed_kph ?? ''}
                    onChange={(event) => {
                      onChange(
                        updateSessionWorkoutItem(items, item.id!, {
                          speed_kph: event.target.value,
                        }),
                      )
                    }}
                    placeholder="Speed (km/h)"
                    className={`${appTokens.input}`}
                  />
                </div>

                <textarea
                  value={item.notes ?? ''}
                  onChange={(event) => {
                    onChange(
                      updateSessionWorkoutItem(items, item.id!, {
                        notes: event.target.value,
                      }),
                    )
                  }}
                  rows={2}
                  placeholder="Notes"
                  className={`${appTokens.input} mt-2 w-full`}
                />
              </div>
            ) : null}
          </div>
        )
      })}
    </div>
  )
}
