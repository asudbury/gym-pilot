import type { ImportedWorkout, UserSession } from '@gym-pilot/shared'
import { AppleFitnessWorkoutCard } from '../AppleFitnessWorkoutCard'
import { StatusMessageNotification } from '../ui/StatusMessageNotification'

type WorkoutCardListProps = {
  title: string
  workouts: ImportedWorkout[]
  emptyMessage: string
  linkedSessions: Map<string, UserSession>
  onUnlink: (workout: ImportedWorkout) => void
  onNoLink: (workout: ImportedWorkout) => void
}

/** A heading and one card per imported workout, or a message when empty. */
export function WorkoutCardList({
  title,
  workouts,
  emptyMessage,
  linkedSessions,
  onUnlink,
  onNoLink,
}: Readonly<WorkoutCardListProps>) {
  return (
    <div className="mt-5">
      <h3 className="mb-2.5 text-slate-800">
        <b>{title}</b>
      </h3>
      {workouts.length > 0 ? (
        workouts.map((workout) => (
          <div className="mb-4" key={workout.id}>
            <AppleFitnessWorkoutCard
              workout={workout}
              onUnlink={onUnlink}
              onNoLink={onNoLink}
              linkedSession={
                workout.session_id
                  ? linkedSessions.get(workout.session_id)
                  : undefined
              }
              selectedDate={new Date(workout.start_date)}
            />
          </div>
        ))
      ) : (
        <StatusMessageNotification message={emptyMessage} tone="info" />
      )}
    </div>
  )
}
