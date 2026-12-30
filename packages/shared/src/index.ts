export * from "./appSettings";
export * from "./appSettingsService";
export * from "./adminAuth";
export * from "./connectivity";
// "./exerciseData" is left out on purpose: it holds the 2 MB exercise list, so
// only code that loads on demand should import it, by its own path.
export * from "./dataServices/auditLogDataService";
export * from "./dataServices/errorLogDataService";
export * from "./dataServices/importedWorkoutsDataService";
export * from "./dataServices/types";
export * from "./dataServices/userActivityDataService";
export * from "./dataServices/userSessionDataService";
export * from "./dataServices/userSessionWorkItemDataService";
export * from "./dataServices/workoutAssignmentDataService";
export * from "./dataServices/workoutHistoryDataService";
export type * from "./exerciseSchema";
export {
  loadSupabaseJsonRecord,
  removeSupabaseJsonRecord,
  saveSupabaseJsonRecord,
} from "./dataServices/jsonRecordDataService";
export {
  bookSession,
  createSession,
  listSessions,
  recordSession,
  saveTimetableAttendance,
} from "./dataServices/sessionDataService";
export { listSupabaseProfiles } from "./profileDirectory";
export * from "./logging";
export * from "./pendingSessions";
export * from "./usersContext";
export { invalidateSupabaseProfileCache } from "./profileCache";
export * from "./profilePersistence";
export type * from "./profileTypes";
export * from "./repositories";
export * from "./schemaDocs";
export * from "./sessionWorkout";
export * from "./sessionWorkoutPersistence";
export * from "./storage";
export * from "./storageKeys";
export {
  changeSupabasePassword,
  ensureAuthenticatedSupabaseSession,
  getSupabaseClient,
  resetSupabasePassword,
  signInWithPassword,
  signOutFromSupabase,
  signUpWithPassword,
} from "./supabase";
export * from "./userActivity";
export * from "./utils";
// DB-derived types (workout_template) are exported via dataServices/types
