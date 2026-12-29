import { textOrEmpty } from '../../../utils/formatUtils'

/** An assignment as shown in the assignment list. */
export type WorkoutAssignmentViewModel = {
  id: string
  assignmentName: string
  assigneeUserId?: string | null
  description?: string | null
  goal?: string | null
  createdAt?: string | null
  updatedAt?: string | null
}

/** Maps assignment rows for the assignment list. */
export function mapWorkoutAssignmentRows(
  rows: Array<Partial<Record<string, unknown>>>,
): WorkoutAssignmentViewModel[] {
  return (rows ?? []).map((row) => ({
    id: textOrEmpty(row.id),
    assignmentName: textOrEmpty(row.assignment_name),
    assigneeUserId:
      (row.assigned_to_user_id as string | null | undefined) ?? null,
    description: (row.description as string | null | undefined) ?? null,
    goal: (row.goal as string | null | undefined) ?? null,
    createdAt: (row.created_at as string | null | undefined) ?? null,
    updatedAt: (row.updated_at as string | null | undefined) ?? null,
  }))
}
