# Gym Pilot data schema

## Data types

### App setting — app_setting

| Field         | Type   | Notes                     |
| ------------- | ------ | ------------------------- |
| id            | string | Primary key               |
| setting_key   | string | Unique setting identifier |
| setting_value | Json   | Stored JSON payload       |
| created_at    | string | Creation timestamp        |
| updated_at    | string | Last update timestamp     |

### Workout assignment — workout_assignment

| Field               | Type           | Notes                                |
| ------------------- | -------------- | ------------------------------------ |
| id                  | string         | Primary key                          |
| user_id             | string         | Creator / owner of the assignment    |
| assignment_name     | string         | Friendly assignment title            |
| assigned_to_user_id | string \| null | Optional assignee                    |
| description         | string \| null | Optional assignment summary          |
| goal                | string \| null | Assignment-level goal                |
| notes               | string \| null | Assignment-level notes               |
| source_plan_id      | string \| null | Reference to the source workout plan |
| created_at          | string         | Creation timestamp                   |
| updated_at          | string         | Last update timestamp                |

### Workout assignment session — workout_assignment_session

| Field         | Type           | Notes                               |
| ------------- | -------------- | ----------------------------------- |
| id            | string         | Primary key                         |
| assignment_id | string         | Foreign key to `workout_assignment` |
| name          | string         | Session label                       |
| position      | number         | Ordering within the assignment      |
| goal          | string \| null | Session-level goal                  |
| notes         | string \| null | Session-level notes                 |
| created_at    | string         | Creation timestamp                  |
| updated_at    | string         | Last update timestamp               |

### Workout assignment exercise — workout_assignment_exercise

| Field                 | Type           | Notes                                       |
| --------------------- | -------------- | ------------------------------------------- |
| id                    | string         | Primary key                                 |
| assignment_id         | string         | Foreign key to `workout_assignment`         |
| assignment_session_id | string         | Foreign key to `workout_assignment_session` |
| exercise_id           | string         | Catalog exercise id                         |
| exercise_name         | string \| null | Display name for the exercise               |
| position              | number         | Ordering within the session                 |
| reps                  | string \| null | Repetition target                           |
| weight                | string \| null | Weight target                               |
| notes                 | string \| null | Exercise notes                              |
| goal                  | string \| null | Exercise goal                               |
| created_at            | string         | Creation timestamp                          |
| updated_at            | string         | Last update timestamp                       |

### Audit log — audit_log

| Field      | Type                            | Notes                   |
| ---------- | ------------------------------- | ----------------------- |
| id         | string                          | Primary key             |
| message    | string                          | Audit event description |
| details    | Record<string, unknown> \| null | Optional payload        |
| created_at | string                          | Creation timestamp      |

### Error log — error_log

| Field      | Type                            | Notes                  |
| ---------- | ------------------------------- | ---------------------- |
| id         | string                          | Primary key            |
| message    | string                          | Error description      |
| details    | Record<string, unknown> \| null | Optional error payload |
| created_at | string                          | Creation timestamp     |

### Exercise — local/seed data (no dedicated Supabase table)

| Field             | Type             | Notes                           |
| ----------------- | ---------------- | ------------------------------- |
| id                | string           | Primary key                     |
| name              | string           | Exercise name                   |
| category          | string           | Exercise category               |
| body_part         | string           | Main body part                  |
| equipment         | string           | Equipment requirement           |
| instructions      | { en: string }   | Localised instructions          |
| instruction_steps | { en: string[] } | Localised step-by-step guidance |
| muscle_group      | string           | Primary muscle group            |
| secondary_muscles | string[]         | Secondary muscle groups         |
| target            | string           | Target focus                    |
| image             | string           | Image path                      |
| gif_url           | string           | GIF media path                  |
| media_id          | string           | Media reference                 |
| created_at        | string           | Creation timestamp              |
| attribution       | string           | Source attribution              |

### Favourite folder — favourite_folder

| Field      | Type   | Notes                 |
| ---------- | ------ | --------------------- |
| id         | string | Primary key           |
| user_id    | string | Owner of the folder   |
| name       | string | Folder label          |
| created_at | string | Creation timestamp    |
| updated_at | string | Last update timestamp |

### Favourite link — favourite

| Field      | Type           | Notes                     |
| ---------- | -------------- | ------------------------- |
| id         | string         | Primary key               |
| user_id    | string         | Owner of the link         |
| path       | string         | Route or target path      |
| label      | string         | Display label             |
| folder     | string \| null | Optional folder name      |
| folder_id  | string \| null | Optional folder reference |
| created_at | string         | Creation timestamp        |
| updated_at | string         | Last update timestamp     |

### Plan — workout_plan

| Field      | Type   | Notes                 |
| ---------- | ------ | --------------------- |
| id         | string | Primary key           |
| user_id    | string | Plan owner            |
| plan_name  | string | Plan title            |
| created_at | string | Creation timestamp    |
| updated_at | string | Last update timestamp |

### Workout plan exercise — workout_plan_exercise

| Field         | Type   | Notes                                  |
| ------------- | ------ | -------------------------------------- |
| id            | string | Primary key                            |
| plan_id       | string | Foreign key to `workout_plan`          |
| session_id    | string | Foreign key to `workout_plan_session`  |
| exercise_id   | string | Catalog exercise id (stored as text)   |
| exercise_name | string | Denormalised exercise name for display |
| position      | number | Ordering within the session            |
| created_at    | string | Creation timestamp                     |
| updated_at    | string | Last update timestamp                  |

### Profile — gym_pilot_profile

| Field                      | Type           | Notes                                           |
| -------------------------- | -------------- | ----------------------------------------------- |
| id                         | string         | Primary key                                     |
| user_id                    | string         | Supabase auth user (unique)                     |
| friendly_name              | string \| null | Display name                                    |
| must_change_password       | boolean        | Flag to require password change on next sign-in |
| terms_accepted             | boolean        | Acceptance flag                                 |
| terms_accepted_at          | string \| null | Acceptance timestamp                            |
| trainer_id                 | string \| null | Optional trainer reference                      |
| application_name           | string \| null | App identifier for the profile                  |
| gym_brand                  | string \| null | Gym brand name                                  |
| gym_name                   | string \| null | Gym or club display name                        |
| gym_club_id                | number \| null | External gym/club id                            |
| account_tier               | 'free'         | 'bronze'                                        | 'silver' | 'gold' | Account tier (enum) |
| access_ends_at             | string \| null | Subscription / access expiry timestamp          |
| is_frozen                  | boolean        | Whether the profile is frozen                   |
| last_logged_in_at          | string \| null | Last login timestamp                            |
| previous_last_logged_in_at | string \| null | Previous login timestamp                        |
| email                      | string \| null | Optional email (kept in profile snapshot)       |
| created_at                 | string         | Creation timestamp                              |
| updated_at                 | string         | Last update timestamp                           |

### Session workout item — gym_pilot_user_session_workout_item

| Field            | Type                                                       | Notes                          |
| ---------------- | ---------------------------------------------------------- | ------------------------------ |
| id               | string                                                     | Primary key                    |
| session_id       | string                                                     | Parent session identifier      |
| session_row_id   | string \| null                                             | Optional session row reference |
| user_id          | string                                                     | Owner of the workout row       |
| item_index       | number                                                     | Unique within the session      |
| category         | exercise \| warm_up \| stretch \| cool_down \| run \| spin | Workout item category          |
| exercise_name    | string \| null                                             | Exercise label                 |
| exercise_id      | string \| null                                             | Optional canonical exercise id |
| reps             | string \| null                                             | Repetition value               |
| sets             | string \| null                                             | Set count                      |
| weight           | string \| null                                             | Weight value                   |
| duration_minutes | string \| null                                             | Duration value                 |
| distance_km      | string \| null                                             | Distance value                 |
| speed_kph        | string \| null                                             | Speed value                    |
| notes            | string \| null                                             | Optional notes                 |
| plan_item_id     | string \| null                                             | Optional related plan item     |
| sort_order       | number \| null                                             | Optional ordering field        |
| created_at       | string                                                     | Creation timestamp             |
| updated_at       | string                                                     | Last update timestamp          |

### Imported workout — imported_workout

| Field        | Type           | Notes                                              |
| ------------ | -------------- | -------------------------------------------------- |
| id           | string         | Primary key                                        |
| user_id      | string         | Owner of the imported workout                      |
| display_name | string         | Human-friendly workout name                        |
| start_date   | string         | Start timestamp                                    |
| duration     | number         | Duration in seconds                                |
| energy       | number \| null | Optional energy reading                            |
| energy_unit  | string \| null | Optional energy unit                               |
| original_id  | string \| null | Optional original provider id (for de-duplication) |
| session_id   | string \| null | Optional linked `user_workout` session identifier  |
| created_at   | string         | Creation timestamp                                 |

### HealthKit data — healthkit_data

| Field         | Type           | Notes                                                             |
| ------------- | -------------- | ----------------------------------------------------------------- |
| id            | string         | Primary key                                                       |
| user_id       | string         | Owner, taken from the caller's access token by `healthkit-ingest` |
| device        | string \| null | Device name from the mobile app                                   |
| recorded_at   | string         | Timestamp of the HealthKit sample                                 |
| steps         | string \| null | Latest step count value                                           |
| heart_rate    | string \| null | Latest heart-rate value                                           |
| active_energy | string \| null | Latest active energy value                                        |
| created_at    | string         | Creation timestamp                                                |

### Workout template — workout_template

| Field       | Type                    | Notes                     |
| ----------- | ----------------------- | ------------------------- |
| id          | string                  | Primary key               |
| user_id     | string                  | Owner of the template     |
| name        | string                  | Template name             |
| description | string \| null          | Optional long description |
| metadata    | Record<string, unknown> | Arbitrary JSON metadata   |
| created_at  | string                  | Creation timestamp        |
| updated_at  | string \| null          | Last update timestamp     |

### Workout template exercise — workout_template_exercise

| Field         | Type                    | Notes                                     |
| ------------- | ----------------------- | ----------------------------------------- |
| id            | string                  | Primary key                               |
| template_id   | string                  | Foreign key to `workout_template`         |
| exercise_id   | string                  | Catalog exercise id (stored as text)      |
| exercise_name | string \| null          | Denormalised exercise name for display    |
| position      | number                  | Ordering within the template              |
| details       | Record<string, unknown> | JSON details / overrides for the exercise |
| created_at    | string                  | Creation timestamp                        |

### User — auth.users

| Field | Type                                | Notes                   |
| ----- | ----------------------------------- | ----------------------- |
| id    | string                              | Primary key             |
| name  | string                              | Display name            |
| slug  | string                              | URL-friendly identifier |
| role  | admin \| trainer \| client \| guest | Assigned role           |

### User role — gym_pilot_user_role

| Field      | Type                                | Notes                  |
| ---------- | ----------------------------------- | ---------------------- |
| id         | string                              | Primary key            |
| user_id    | string                              | User who owns the role |
| role       | admin \| trainer \| client \| guest | Assigned role          |
| created_at | string                              | Creation timestamp     |
| updated_at | string                              | Last update timestamp  |

Row-level security: users can read their own roles and admins can read all roles. Only admins can insert, update or delete roles, so a user cannot grant themselves a role.

### User session — user_workout

| Field            | Type                                                           | Notes                      |
| ---------------- | -------------------------------------------------------------- | -------------------------- |
| id               | string                                                         | Primary key                |
| user_id          | string \| null                                                 | Session owner              |
| session_type     | class \| personal_training \| solo                             | Session category           |
| start_at         | string                                                         | Start timestamp            |
| duration_minutes | number \| null                                                 | Optional duration          |
| trainer_id       | string \| null                                                 | Optional trainer reference |
| trainer_name     | string \| null                                                 | Optional trainer label     |
| class_id         | string \| null                                                 | Optional class reference   |
| class_name       | string \| null                                                 | Optional class label       |
| location         | string \| null                                                 | Optional location          |
| capacity         | number \| null                                                 | Optional capacity          |
| price            | number \| null                                                 | Optional price             |
| metadata         | Record<string, unknown> \| null                                | Session metadata payload   |
| role             | client \| trainer \| null                                      | User role for the session  |
| status           | booked \| cancelled \| attended \| no_show \| declined \| null | Booking state              |
| notes            | string \| null                                                 | Optional notes             |
| rating           | number \| null                                                 | Optional rating            |
| attendance_type  | attended \| taught \| null                                     | Attendance classification  |
| created_at       | string                                                         | Creation timestamp         |
| updated_at       | string                                                         | Last update timestamp      |

## Storage model

The app uses a local-first data layer based on Dexie plus shared repository-style persistence helpers in `packages/shared`.

- Dexie stores key/value records in IndexedDB (database `gym-pilot-db`).
- Shared persistence helpers coordinate local and Supabase-backed reads and writes for plans, assignments, favourites, and profile data. [API.md](API.md#keyvalue-persistence-local-first) explains the read and write order.

## Supabase schema

The schema is built up by the migrations in [supabase/migrations](../supabase/migrations), applied in filename order with `supabase db push`. Older migrations create tables under earlier names (for example `gym_pilot_plan` and `gym_pilot_app_state`), and later migrations rename them. The table names in this document are the current ones, and they match `TableNames` in [tableNames.ts](../packages/shared/src/dataServices/tableNames.ts).

### Supabase call inventory

The shared Supabase helpers in [packages/shared/src/dataServices](../packages/shared/src/dataServices), together with [profilePersistence.ts](../packages/shared/src/profilePersistence.ts) and [profileDirectory.ts](../packages/shared/src/profileDirectory.ts) and exported from [index.ts](../packages/shared/src/index.ts), centralise the app's remote persistence and auth calls. When this surface changes, update this section and the Mermaid diagram below.

| Area                    | Current call patterns                                                                                                                                                                                                                                                                                                                                            | Tables / resources                                                                                                                           |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Auth and session        | `client.auth.getSession()`, `client.auth.signInWithOAuth()`, `client.auth.signInWithPassword()`, `client.auth.signUp()`, `client.auth.resetPasswordForEmail()`, `client.auth.updateUser()`, `client.auth.signOut()`                                                                                                                                              | Supabase Auth users and session state                                                                                                        |
| Admin auth management   | `client.functions.invoke('admin-user-management', ...)` for privileged create/list/get auth-user operations. This function validates the caller's admin role and uses the service-role key only on the server-side Edge Function.                                                                                                                                | `auth.users`, `gym_pilot_user_role`, `gym_pilot_profile`                                                                                     |
| Profiles and settings   | `loadSupabaseProfileSnapshot()`, `saveSupabaseProfileName()`, `saveSupabaseApplicationName()`, `saveSupabaseGymBrand()`, `saveSupabaseGymName()`, `saveSupabaseProfileAccessSettings()`, `saveSupabaseProfileFlag()`, `loadSupabaseProfileTermsAcceptance()`, `saveSupabaseProfileTermsAcceptance()`, `loadSupabaseProfileRoles()`, `saveSupabaseProfileRoles()` | `gym_pilot_profile`, `gym_pilot_user_role`                                                                                                   |
| Key/value persistence   | `loadSupabaseJsonRecord()`, `saveSupabaseJsonRecord()`, `removeSupabaseJsonRecord()`                                                                                                                                                                                                                                                                             | `app_state` for most keys. Plans, assignments and favourites map to their own tables (see [API.md](API.md#where-synced-keys-go-in-supabase)) |
| Plans and assignments   | `select`, `insert`, `upsert`, `delete` against remote rows                                                                                                                                                                                                                                                                                                       | `workout_plan`, `workout_assignment`, `workout_assignment_session`, `workout_assignment_exercise`                                            |
| Favourites and folders  | `select`, `insert`, `upsert`, `delete` against remote rows                                                                                                                                                                                                                                                                                                       | `favourite_folder`, `favourite`                                                                                                              |
| Activity logging        | `recordSupabaseUserActivity()` uses `insert` into `user_activity`; it skips inserts when the app is running on localhost-style hosts                                                                                                                                                                                                                             | `user_activity`                                                                                                                              |
| Session recording       | `saveTimetableAttendance()` inserts role-based session records with optional notes and a 1-5 rating for a session/class                                                                                                                                                                                                                                          | `user_workout`                                                                                                                               |
| Workout items           | `loadWorkoutItemsForSession()` and `saveWorkoutItemsForSession()` read/write ordered workout rows for a session. Saving inserts the new rows, then deletes the old ones by id, so a failed save never loses them                                                                                                                                                                                                                                                  | `gym_pilot_user_session_workout_item`                                                                                                        |
| Workout history         | `loadWorkoutHistorySessions()` and `loadWorkoutHistoryItems()` page through `select` reads for personal bests, progress charts and streaks                                                                                                                                                                                                                       | `user_workout`, `gym_pilot_user_session_workout_item`                                                                                        |
| Offline sessions        | `saveSessionOrQueue()` uploads a recorded session, or stores it locally if Supabase can't be reached. `syncPendingSessions()` uploads stored sessions later                                                                                                                                                                                                      | `user_workout`, `gym_pilot_user_session_workout_item`                                                                                        |
| Imported workouts       | Import pipeline and CSV/GPX/connected-service imports — `importWorkout()` and related helpers read/write imported workout rows                                                                                                                                                                                                                                   | `imported_workout`                                                                                                                           |
| Templates               | Create and reuse workout templates via `createWorkoutTemplate()`, `loadWorkoutTemplates()` and related helpers                                                                                                                                                                                                                                                   | `workout_template`, `workout_template_exercise`                                                                                              |
| Error and audit logging | `persistErrorLog()` and `persistAuditLog()` write to `error_log` and `audit_log` only when the matching app settings are enabled                                                                                                                                                                                                                                 | `error_log`, `audit_log`                                                                                                                     |

### Entity relationship overview

```mermaid
erDiagram
    auth_users ||--o{ app_state : owns
    auth_users ||--o{ gym_pilot_profile : owns
    auth_users ||--o{ gym_pilot_user_role : has
    auth_users ||--o{ favourite_folder : owns
    auth_users ||--o{ favourite : owns
    auth_users ||--o{ workout_plan : owns
    auth_users ||--o{ workout_assignment : owns
    auth_users ||--o{ user_activity : records
    auth_users ||--o{ user_workout : records
    workout_plan ||--o{ workout_assignment : uses
    workout_assignment ||--o{ workout_assignment_session : contains
    workout_assignment_session ||--o{ workout_assignment_exercise : contains
    user_workout ||--o{ gym_pilot_user_session_workout_item : contains

    app_state {
        uuid id
        uuid user_id
        text key
        jsonb value
        timestamptz updated_at
    }

    gym_pilot_profile {
        uuid id
        uuid user_id
        text friendly_name
        boolean must_change_password
        uuid trainer_id
        text application_name
        text gym_brand
        text gym_name
        bigint gym_club_id
        text account_tier
        timestamptz access_ends_at
        boolean is_frozen
        boolean terms_accepted
        timestamptz terms_accepted_at
        timestamptz last_logged_in_at
        timestamptz previous_last_logged_in_at
        timestamptz created_at
        timestamptz updated_at
    }

    gym_pilot_user_role {
        uuid id
        uuid user_id
        text role
        timestamptz created_at
        timestamptz updated_at
    }

    favourite_folder {
        uuid id
        uuid user_id
        text name
        timestamptz created_at
        timestamptz updated_at
    }

    favourite {
        uuid id
        uuid user_id
        text path
        text label
        text folder
        uuid folder_id
        timestamptz created_at
        timestamptz updated_at
    }

    workout_plan {
        uuid id
        uuid user_id
        text plan_name
        timestamptz created_at
        timestamptz updated_at
    }

    workout_plan_exercise {
        uuid id
        uuid plan_id
        text exercise_id
        text exercise_name
        integer position
        jsonb details
        timestamptz created_at
        timestamptz updated_at
    }

    workout_assignment {
        uuid id
        uuid user_id
        uuid plan_id
        text assignment_name
        uuid assigned_to_user_id
        text description
        text goal
        text notes
        timestamptz created_at
        timestamptz updated_at
    }

    workout_assignment_session {
        uuid id
        uuid assignment_id
        text name
        int position
        text goal
        text notes
        timestamptz created_at
        timestamptz updated_at
    }

    workout_assignment_exercise {
        uuid id
        uuid assignment_id
        uuid assignment_session_id
        text exercise_id
        text exercise_name
        int position
        text reps
        text weight
        text notes
        text goal
        timestamptz created_at
        timestamptz updated_at
    }

    user_activity {
        uuid id
        uuid user_id
        text event_type
        jsonb event_data
        timestamptz created_at
    }

    user_workout {
        uuid id
        bigint gym_club_id
        text session_type
        text class_id
        text class_name
        uuid trainer_id
        text trainer_name
        timestamptz start_at
        int duration_minutes
        text location
        int capacity
        int price
        jsonb metadata
        uuid user_id
        text session_id
        text role
        text status
        text notes
        smallint rating
        text attendance_type
        double precision energy
        text energy_unit
        timestamptz created_at
        timestamptz updated_at
    }

    gym_pilot_user_session_workout_item {
        uuid id
        text session_id
        uuid session_row_id
        uuid user_id
        int item_index
        text category
        text exercise_name
        text exercise_id
        text reps
        text sets
        text weight
        text duration_minutes
        text distance_km
        text speed_kph
        text notes
        text plan_item_id
        int sort_order
        timestamptz created_at
        timestamptz updated_at
    }
```

### Notes

- a shared app state table for user-scoped key/value persistence
- a profile table for friendly names, gym brand/club metadata, optional user settings, and the terms-and-conditions acceptance state used by the welcome flow
- a favourites table plus folders for saved exercise and link shortcuts
- a plan table for workout plans plus normalized assignment/session/exercise tables for user-specific assignments
- a dedicated workout-item table for session workout rows so workout data can be queried independently from the session metadata payload
- row-level security policies for authenticated users
- auth metadata can mark a user as requiring a password change on next sign-in
- privileged admin auth-user operations are routed through a server-side Edge Function so the web build never needs a service-role key

## Client-side storage

Everything the app keeps in the browser, and where it is defined. Keys in the first table go through the shared persistence layer and also sync to Supabase. Keys in the other tables never leave the device. Add a row here whenever you add a key.

### Synced key/value records (IndexedDB, then Supabase)

| Key                   | Defined in                                                                                   | Contents                    |
| --------------------- | -------------------------------------------------------------------------------------------- | --------------------------- |
| `gym-pilot.favorites` | `FAVORITES_KEY`, [packages/shared/src/storageKeys.ts](../packages/shared/src/storageKeys.ts) | Favourite links and folders |

Older versions also kept `gym-pilot-plans` and `gym-pilot-assignments` here. Nothing reads them any more; plans are read and written directly in the `workout_plan` tables.

### Device-only IndexedDB records

| Key                                    | Defined in                                 | Contents                                                                                                  |
| -------------------------------------- | ------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| `gym-pilot-auth-session`               | `features/auth/services/authRepository.ts` | The cached signed-in session. Excluded from sync by `LOCAL_ONLY_KEYS` in `packages/shared/src/storage.ts` |
| `pending-session:<userId>:<sessionId>` | `packages/shared/src/pendingSessions.ts`   | A recorded session and its workout rows, waiting to upload. Removed once uploaded                         |

### localStorage

Unless noted, the constant is in [apps/web/src/constants/storageKeys.ts](../apps/web/src/constants/storageKeys.ts).

| Key                                                                 | Constant                                                                             | Contents                                                                                              |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| `gym-pilot.timetable-attendance`                                    | `TIMETABLE_ATTENDANCE_KEY`                                                           | Timetable attendance form state                                                                       |
| `gym-pilot:timetable-club`                                          | `TIMETABLE_CLUB_KEY`                                                                 | The club last selected on the timetable                                                               |
| `gym-pilot:rest-timer-seconds`                                      | `REST_TIMER_SECONDS_KEY`                                                             | The last rest length chosen                                                                           |
| `gym-pilot:record-session-draft:<userId>:<type>`                    | `RECORD_SESSION_DRAFT_KEY`                                                           | A session being recorded but not yet saved, restored when the record page reopens                     |
| `gym-pilot:install-hint-dismissed`                                  | `INSTALL_HINT_KEY`                                                                   | Whether the "install the app" hint was dismissed                                                      |
| `gym-pilot-selected-template-exercises`                             | `TEMPLATE_EXERCISES_KEY`                                                             | Exercises picked for a template that hasn't been saved yet                                            |
| `gym-pilot:spreadsheetImportInput`                                  | `SPREADSHEET_INPUT_KEY`                                                              | Raw text pasted into the Apple Fitness spreadsheet import                                             |
| `gym-pilot:spreadsheetImportPreview`                                | `SPREADSHEET_PREVIEW_KEY`                                                            | Parsed rows awaiting import confirmation                                                              |
| `gym-pilot.exercise-picker.recent`                                  | `EXERCISE_PICKER_RECENT_KEY` in `features/exercises/domain/exercisePickerStorage.ts` | Recently picked exercise ids                                                                          |
| `gym-pilot-theme-preference`                                        | `THEME_STORAGE_KEY` in `features/auth/domain/uiPreferences.ts`                       | Light or dark theme. Also read by the inline script in `apps/web/index.html`, so rename both together |
| `gym-pilot-remembered-email`, `gym-pilot-remember-email-preference` | `features/auth/domain/loginPreferences.ts`                                           | The "remember my email" choice and the email itself                                                   |
| `importedWorkoutAnalysisFilter`                                     | `LOCAL_STORAGE_FILTER_KEY` in `pages/ImportedWorkoutAnalysisPage.tsx`                | Filters on the workout analysis page                                                                  |

### sessionStorage (cleared when the tab closes)

| Key                             | Defined in                                      | Contents                                      |
| ------------------------------- | ----------------------------------------------- | --------------------------------------------- |
| `gym-pilot.home-filters`        | `HOME_FILTER_KEY` in `constants/storageKeys.ts` | Exercise list filters                         |
| `gym-pilot-current-user-id`     | `features/auth/services/authStorage.ts`         | Id of the signed-in user                      |
| `gym-pilot-auth-logout-pending` | `features/auth/services/authStorage.ts`         | Set while a sign-out is in progress           |
| `gym-pilot-auth-expired`        | `pages/LoginPage.tsx`                           | Shows the "your session expired" message once |

These preferences stay in the browser because they are small UI choices, not shared data. Move one to the profile table only if it needs to follow the user across devices.
