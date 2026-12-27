/**
 * Key/value record keys owned by the shared persistence layer.
 *
 * Records saved under these keys go through `saveJsonRecord()`: they are
 * written to IndexedDB first and then mirrored to Supabase. RECORD_TABLES in
 * `dataServices/jsonRecordDataService.ts` lists the tables each key maps to.
 *
 * They live here, not in the web app, so `packages/shared` never has to import
 * from `apps/web`. Browser-only UI keys stay in
 * `apps/web/src/constants/storageKeys.ts`.
 */

/** Workout plans for the signed-in user. Synced to `workout_plan`. */
export const PLANS_KEY = "gym-pilot-plans";

/** Workout assignments for the signed-in user. Synced to `workout_assignment`. */
export const ASSIGNMENTS_KEY = "gym-pilot-assignments";

/** Favourite links and folders. Synced to `favourite` and `favourite_folder`. */
export const FAVORITES_KEY = "gym-pilot.favorites";
