import type { PlanSessionState } from '../../features/workoutPlans/domain/workoutPlanState'
import type { ReorderDirection } from '../../features/workoutPlans/domain/workoutPlanEditState'
import clsx from 'clsx'
import { ItemControls } from '../ItemControls'
import { Button } from '../ui/Button'

type PlanSessionTabsProps = {
  sessions: PlanSessionState[]
  activeIndex: number
  /** The session just moved, highlighted briefly. */
  movedSessionId: string | null
  onSelect: (index: number) => void
  onRename: (name: string) => void
  onRemove: (index: number) => void
  onReorder: (index: number, direction: ReorderDirection) => void
  onAdd: () => void
}

/**
 * One chip per session. The active session's chip is a text box for its name;
 * every chip has remove and move controls.
 */
export function PlanSessionTabs({
  sessions,
  activeIndex,
  movedSessionId,
  onSelect,
  onRename,
  onRemove,
  onReorder,
  onAdd,
}: Readonly<PlanSessionTabsProps>) {
  return (
    <div className="flex flex-wrap gap-2 mt-2">
      {sessions.map((session, index) => (
        <div
          key={session.id}
          className={clsx(
            'flex items-center gap-2 rounded-md border p-2 transition-colors',
            {
              'bg-blue-100': movedSessionId === session.id,
              'border-blue-500 bg-blue-50': index === activeIndex,
            },
          )}
        >
          {index === activeIndex ? (
            <input
              type="text"
              aria-label="Session name"
              value={session.name}
              onChange={(event) => onRename(event.target.value)}
              className="rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm p-1"
              autoFocus
            />
          ) : (
            <Button tone="chip" onClick={() => onSelect(index)}>
              {session.name}
            </Button>
          )}
          <ItemControls
            itemName={session.name}
            onRemove={() => onRemove(index)}
            onReorder={(direction) => onReorder(index, direction)}
            isFirst={index === 0}
            isLast={index === sessions.length - 1}
            removeText={false}
            className="flex items-center gap-1"
          />
        </div>
      ))}
      <Button tone="default" onClick={onAdd}>
        Add Session
      </Button>
    </div>
  )
}
