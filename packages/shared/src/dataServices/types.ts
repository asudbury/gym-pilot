import type { Tables, TablesInsert } from "./databaseTypes";
import type { TableNames } from "./tableNames";

/** Row of `app_setting`. */
export type AppSetting = Tables<typeof TableNames.AppSetting>;
/** Row of `app_state`. */
export type AppState = Tables<typeof TableNames.AppState>;

/** Row of `workout_assignment`, with the names the app uses for its users. */
export type WorkoutAssignment = Tables<typeof TableNames.WorkoutAssignment> & {
  allocatedByUserId?: string | null;
  assignedToUserId?: string | null;
};
/** Row of `workout_assignment_session`. */
export type WorkoutAssignmentSession = Tables<
  typeof TableNames.WorkoutAssignmentSession
>;
/** Row of `workout_assignment_exercise`. */
export type WorkoutAssignmentExercise = Tables<
  typeof TableNames.WorkoutAssignmentExercise
>;
/** Row of `audit_log`. */
export type AuditLog = Tables<typeof TableNames.AuditLog>;
/** Row of `error_log`. */
export type ErrorLog = Tables<typeof TableNames.ErrorLog>;
/** Row of `favourite`. */
export type Favourite = Tables<typeof TableNames.Favourite>;
/** Row of `favourite_folder`. */
export type FavouriteFolder = Tables<typeof TableNames.FavouriteFolder>;
/** Row of `imported_workout`. */
export type ImportedWorkout = Tables<typeof TableNames.ImportedWorkout>;
/** Row of `workout_template`. */
export type WorkoutTemplate = Tables<typeof TableNames.WorkoutTemplate>;
/** Row of `workout_template_exercise`. */
export type WorkoutTemplateExercise = Tables<
  typeof TableNames.WorkoutTemplateExercise
>;
/** Row of `workout_plan_exercise`. */
export type WorkoutPlanExercise = Tables<typeof TableNames.WorkoutPlanExercise>;

/** New row for `workout_template`. */
export type WorkoutTemplateInsert = TablesInsert<
  typeof TableNames.WorkoutTemplate
>;
/** New row for `workout_template_exercise`. */
export type WorkoutTemplateExerciseInsert = TablesInsert<
  typeof TableNames.WorkoutTemplateExercise
>;

/** Row of `workout_plan_session`. */
export type WorkoutPlanSession = Tables<
  typeof TableNames.WorkoutPlanSession
> & {
  planItems: WorkoutPlanExercise[]; // Add this to hold exercises within a session
};

/** Row of `workout_plan` with its sessions and exercises. */
// Assuming 'Plan' is the application-level type that maps to WorkoutPlan
export type Plan = Tables<typeof TableNames.WorkoutPlan> & {
  planExercises: WorkoutPlanExercise[]; // Add this to reflect the new structure
  planName: string; // Ensure these are present if they are part of the application-level Plan type
  planSessions: WorkoutPlanSession[]; // Add this to reflect the new structure
  createdByUserId: string; // Add this as it's used in loadSupabaseJsonRecord
};
/** Row of `workout_plan`. */
export type WorkoutPlan = Tables<typeof TableNames.WorkoutPlan>;
/** Row of `gym_pilot_profile`. */
export type Profile = Tables<typeof TableNames.Profile>;
/** Row of `user_activity`. */
export type UserActivity = Tables<typeof TableNames.UserActivity>;
/** Row of `gym_pilot_user_role`. */
export type UserRole = Tables<typeof TableNames.UserRole>;
/** Row of `user_workout`. */
export type UserSession = Tables<typeof TableNames.UserSession>;
/** Row of `gym_pilot_user_session_workout_item`. */
export type UserSessionWorkoutItem = Tables<
  typeof TableNames.UserSessionWorkoutItem
>;
