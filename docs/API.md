# Gym Pilot data access guide

How the web app reads and writes data, and which helpers in `@gym-pilot/shared` to use. Every name below is a real export. If you rename one, update this page.

For table definitions, see [data-schema.md](data-schema.md).

## Which tool to use

| You want to… | Use | Defined in |
| --- | --- | --- |
| Get the list of users (profiles) in a component, or reload it | `useUsers()` inside `UsersProvider` | `packages/shared/src/usersContext.tsx` |
| Read or change workout plans | `workoutPlansService` (talks to the `workout_plan` tables directly) | `apps/web/src/features/workoutPlans/services/workoutPlansService.ts` |
| Save or load app state that should work offline and sync (favourites, settings) | `loadJsonRecord` / `saveJsonRecord` | `packages/shared/src/storage.ts` |
| Query or write a specific Supabase table | `getSupabaseClient().from(TableNames.X)` | `packages/shared/src/supabase.ts`, `dataServices/tableNames.ts` |
| Read or write the user's profile or roles | `loadSupabaseProfileSnapshot`, `saveSupabaseProfile…` | `packages/shared/src/profilePersistence.ts`; the full list via `listSupabaseProfiles` in `profileDirectory.ts` |
| Save a recorded workout session, even offline | `saveSessionOrQueue` | `packages/shared/src/pendingSessions.ts` |
| Read workout history for charts, personal bests or streaks | `loadWorkoutHistorySessions`, `loadWorkoutHistoryItems` | `packages/shared/src/dataServices/workoutHistoryDataService.ts` |
| Sign in, sign up or sign out | `signInWithPassword`, `signUpWithPassword`, `signOutFromSupabase` | `packages/shared/src/supabase.ts` |
| Keep a small UI preference in the browser only | `localStorage` with a key from `storageKeys.ts` | `apps/web/src/constants/storageKeys.ts` |
| Log something | `logger` | `packages/shared/src/logging.ts` |

## Key/value persistence (local-first)

Favourites and similar app state are stored as JSON values under a string key.

```ts
import { FAVORITES_KEY, loadJsonRecord, saveJsonRecord } from '@gym-pilot/shared'

const stored = await loadJsonRecord(FAVORITES_KEY, { favorites: [], folders: [] })
await saveJsonRecord(FAVORITES_KEY, { ...stored, folders: [...stored.folders, 'Legs'] })
```

The four functions (`loadJsonRecord`, `saveJsonRecord`, `removeJsonRecord`, `listJsonRecords`) are backed by a `PersistenceRepository` from [repositories/persistenceRepository.ts](../packages/shared/src/repositories/persistenceRepository.ts). It is a key/value store with two layers:

| Operation | Behaviour |
| --- | --- |
| `load(key, fallback)` | Reads IndexedDB first. On a miss or a local error it tries Supabase, then returns `fallback`. |
| `save(key, value)` | Writes IndexedDB, then Supabase. Skips the Supabase write if the value hasn't changed. |
| `remove(key)` | Deletes from Supabase, then IndexedDB. |
| `list()` | Lists IndexedDB records only. |

Error handling:

- Supabase failures are logged as warnings and never thrown. The local copy is the source of truth until the next successful sync.
- An IndexedDB failure during `save` or `remove` is thrown.
- `gym-pilot-auth-session` is never sent to Supabase (`LOCAL_ONLY_KEYS` in `storage.ts`).

### Where synced keys go in Supabase

`RECORD_TABLES` in [dataServices/jsonRecordDataService.ts](../packages/shared/src/dataServices/jsonRecordDataService.ts) maps a key to a module in [dataServices/jsonRecords](../packages/shared/src/dataServices/jsonRecords) that reads and writes its tables:

| Key | Supabase table(s) |
| --- | --- |
| `FAVORITES_KEY` (`gym-pilot.favorites`) | `favourite`, `favourite_folder` |
| Any other key | `app_state` (one JSON row per user and key) |

`FAVORITES_KEY` is defined in [packages/shared/src/storageKeys.ts](../packages/shared/src/storageKeys.ts). Shared code must never import from `apps/web`.

### Testing with your own stores

`createPersistenceRepository(dependencies)` builds a repository from your own local and remote functions. This is how the repository is unit tested.

```ts
const repo = createPersistenceRepository({
  loadLocal, saveLocal, removeLocal, listLocal,
  loadRemote, saveRemote, removeRemote,
  isRemoteEnabled: () => true,
  shouldUseRemoteForKey: (key) => key !== 'local-only',
})
```

## Direct Supabase access

Use the shared client and the `TableNames` constants rather than table-name strings:

```ts
import { getSupabaseClient } from '@gym-pilot/shared'
import { TableNames } from '@gym-pilot/shared/src/dataServices/tableNames'
import type { Tables } from '@gym-pilot/shared/src/dataServices/databaseTypes'

type Template = Tables<typeof TableNames.WorkoutTemplate>

const { data, error } = await getSupabaseClient()
  .from(TableNames.WorkoutTemplate)
  .select('*')
  .eq('user_id', userId)
```

- `databaseTypes.ts` is generated from the database. Use `Tables<…>` and `TablesInsert<…>` from it instead of writing row types by hand.
- Prefer explicit `insert` or `update` over `upsert` when you know which one you need.
- When you add a new call pattern, add it to the call inventory in [data-schema.md](data-schema.md#supabase-call-inventory).

### Focused data services

Before writing a new query, check [packages/shared/src/dataServices](../packages/shared/src/dataServices) for an existing helper:

| Module | Covers |
| --- | --- |
| `sessionDataService.ts` | Timetable sessions, bookings and attendance (`createSession`, `bookSession`, `recordSession`, `cancelBooking`, `listSessions`, `listBookings`, `saveTimetableAttendance`) |
| `userSessionDataService.ts` | A user's recorded workouts (`getUserSessions`, `getUserSession`, `updateUserSession`, `deleteUserSession`) |
| `userSessionWorkItemDataService.ts` | Exercise rows within a recorded workout |
| `workoutHistoryDataService.ts` | Paged history reads for progress, personal bests and streaks |
| `workoutAssignmentDataService.ts` | Building the rows that copy a plan into an assignment |
| `importedWorkoutsDataService.ts` | Apple Fitness and spreadsheet imports |
| `auditLogDataService.ts`, `errorLogDataService.ts`, `userActivityDataService.ts` | Log tables |

Profiles live one level up from `dataServices`: reads and writes for one user in `profilePersistence.ts`, the full list in `profileDirectory.ts`, the shared types in `profileTypes.ts`, row mapping in `profileNormalization.ts`, and the snapshot cache (memory and IndexedDB, cleared on every write and sign-in) in `profileCache.ts`. Add new helpers to a focused module like these and export them from `packages/shared/src/index.ts`.

## Offline session recording

```ts
import { saveSessionOrQueue, syncPendingSessions } from '@gym-pilot/shared'

const result = await saveSessionOrQueue(session, workoutItems, userId)
// "saved": uploaded now. "queued": stored on the device, uploaded later.
```

`saveSessionOrQueue` queues only when the device is offline or the request fails with a network error. If Supabase rejects the data, it throws. `syncPendingSessions` uploads the queue and runs automatically when the browser comes back online (see `features/pending-sessions`).

## Browser-only storage keys

UI preferences that never leave the device use `localStorage` or `sessionStorage` directly. Every key is a named constant in [apps/web/src/constants/storageKeys.ts](../apps/web/src/constants/storageKeys.ts). Never write a key string inline. The full list is in [data-schema.md](data-schema.md#client-side-storage).

```ts
import { REST_TIMER_SECONDS_KEY } from '../constants/storageKeys'

localStorage.setItem(REST_TIMER_SECONDS_KEY, String(seconds))
```

## Logging

Use the shared logger instead of `console.*`:

```ts
import { logger } from '@gym-pilot/shared'

logger.info('Session saved', { sessionId })
logger.warn('Falling back to local data', { key })
logger.error('Failed to save plan', { error })
```

`logger` provides `debug`, `info`, `warn`, `error` and `log`. `persistErrorLog` and `persistAuditLog` also write to the `error_log` and `audit_log` tables, but only when those settings are switched on in admin app settings.

## Patterns for feature code

Keep React out of business rules. Put filtering, grouping, mapping and state transitions in a pure function under `features/<name>/domain/` and test it there. The hook or page then calls the function.

```ts
// For example, in features/assignments/domain/
export function filterAssignmentsForUser(
  assignments: Assignment[],
  userId: string,
): Assignment[] {
  return assignments.filter((a) => a.assignedUserId === userId)
}
```

For the full set of architecture rules, see [.github/copilot-instructions.md](../.github/copilot-instructions.md).
