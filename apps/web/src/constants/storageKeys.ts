/**
 * Browser storage keys used by the web app.
 *
 * Every key the app reads or writes lives here, so storage stays auditable.
 * docs/data-schema.md ("Client-side storage") lists where each one is stored and
 * what it holds: update that table when you add or change a key.
 *
 * Keys for records synced through the shared persistence layer (plans,
 * assignments, favourites) are defined in packages/shared/src/storageKeys.ts.
 */

export { FAVORITES_KEY } from '@gym-pilot/shared'

export const HOME_FILTER_KEY = 'gym-pilot.home-filters'
export const TIMETABLE_ATTENDANCE_KEY = 'gym-pilot.timetable-attendance'
export const SPREADSHEET_INPUT_KEY = 'gym-pilot:spreadsheetImportInput'
export const SPREADSHEET_PREVIEW_KEY = 'gym-pilot:spreadsheetImportPreview'
export const TEMPLATE_EXERCISES_KEY = 'gym-pilot-selected-template-exercises'
export const INSTALL_HINT_KEY = 'gym-pilot:install-hint-dismissed'
export const REST_TIMER_SECONDS_KEY = 'gym-pilot:rest-timer-seconds'
export const TIMETABLE_CLUB_KEY = 'gym-pilot:timetable-club'
export const RECORD_SESSION_DRAFT_KEY = 'gym-pilot:record-session-draft'
