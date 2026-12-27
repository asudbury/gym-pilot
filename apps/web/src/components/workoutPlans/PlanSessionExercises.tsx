import type { PlanSessionState } from '../../features/workoutPlans/domain/workoutPlanState'
import type { ReorderDirection } from '../../features/workoutPlans/domain/workoutPlanEditState'
import clsx from 'clsx'
import { formatLabel } from '../../utils/formatUtils'
import { useIsDesktop } from '../../utils/useMediaQuery'
import { ItemControls } from '../ItemControls'
import { Button } from '../ui/Button'

type PlanSessionExercisesProps = {
  session: PlanSessionState
  /** The exercise just moved, highlighted briefly. */
  movedItemId: string | null
  onAddFromTemplate: () => void
  onClear: () => void
  onRemove: (itemIndex: number) => void
  onReorder: (itemIndex: number, direction: ReorderDirection) => void
}

/** The active session's exercises, with add, clear, remove and move. */
export function PlanSessionExercises({
  session,
  movedItemId,
  onAddFromTemplate,
  onClear,
  onRemove,
  onReorder,
}: Readonly<PlanSessionExercisesProps>) {
  const isDesktop = useIsDesktop()

  return (
    <div className="mt-4 p-4 border rounded-md bg-slate-50">
      <h4 className="text-md font-semibold mb-3">
        Exercises for {session.name}
      </h4>
      <div className="flex items-center gap-2 mb-4">
        <Button tone="blue" onClick={onAddFromTemplate}>
          Add from Template
        </Button>
        <Button tone="default" onClick={onClear}>
          Clear
        </Button>
      </div>

      {session.planItems.length === 0 ? (
        <p className="text-slate-500">
          No exercises in this session. Add some from a template.
        </p>
      ) : (
        <ul className="space-y-2">
          {session.planItems.map((item, index) => (
            <li
              key={item.id}
              className={clsx(
                'flex flex-col gap-2 rounded-md border p-2 transition-colors sm:flex-row sm:items-center sm:justify-between',
                { 'bg-blue-100': movedItemId === item.id },
              )}
            >
              <span className="text-sm font-medium text-slate-700">
                {formatLabel(item.exercise_name)}
              </span>
              <ItemControls
                itemName={item.exercise_name ?? ''}
                onRemove={() => onRemove(index)}
                onReorder={(direction) => onReorder(index, direction)}
                isFirst={index === 0}
                isLast={index === session.planItems.length - 1}
                removeText={isDesktop}
                className="flex items-center justify-end gap-2"
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
