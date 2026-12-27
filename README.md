# Gym Pilot

Gym Pilot is a fitness planning app for trainers and gym members. Trainers build reusable workout templates and plans and assign them to members. Members record sessions, track personal bests and streaks, book timetable classes and import workouts from Apple Fitness.

The web app is local-first. Data is written to the browser's IndexedDB (via Dexie) and synced to Supabase when the user is signed in and online.

## Repository layout

| Path                                             | What it is                                                                                                                                                 |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [apps/web](apps/web)                             | The main product: a React 19 + Vite single-page app, deployed to GitHub Pages                                                                              |
| [apps/mobile-ios-native](apps/mobile-ios-native) | A SwiftUI iOS app that reads HealthKit data and uploads it to Supabase. See its [README](apps/mobile-ios-native/README.md)                                 |
| [packages/shared](packages/shared)               | Code shared by the app and future clients: Supabase access, local/remote persistence, logging and plan state (published to the app as `@gym-pilot/shared`) |
| [packages/types](packages/types)                 | Shared TypeScript domain types (`@gym-pilot/types`)                                                                                                        |
| [supabase/migrations](supabase/migrations)       | Database schema history, applied with `supabase db push`                                                                                                   |
| [supabase/functions](supabase/functions)         | Deno Edge Functions: `admin-user-management`, `healthkit-ingest`, `import-workouts`, `login`, `ping`                                                       |
| [http](http)                                     | REST Client request files for calling the Edge Functions by hand                                                                                           |
| [docs](docs)                                     | Developer documentation (see [Documentation](#documentation))                                                                                              |

## Where to find each feature

Routes are declared in [apps/web/src/routes](apps/web/src/routes). Pages in [apps/web/src/pages](apps/web/src/pages) are kept thin. The logic behind them lives in [apps/web/src/features](apps/web/src/features), with each feature split into `domain/` (pure, tested helpers), `hooks/` and `services/`.

| Feature                                                             | Route(s)                             | Code                                                                  |
| ------------------------------------------------------------------- | ------------------------------------ | --------------------------------------------------------------------- |
| Dashboard and streaks                                               | `/` (signed in)                      | `features/dashboard`, `features/streaks`                              |
| Exercise catalogue                                                  | `/exercises`, `/exercise/:slug`      | `features/exercises`                                                  |
| Favourites                                                          | `/favourites`                        | `features/favourites`                                                 |
| Workout templates                                                   | `/workout-templates`                 | `features/workoutTemplates`                                           |
| Workout plans                                                       | `/workout-plans`                     | `features/workoutPlans`                                               |
| Assignments                                                         | `/workout-assignments`               | `features/assignments`                                                |
| Record or repeat a session, drafts, last time's numbers, rest timer | `/record-session`                    | `features/session-record`, `features/rest-timer`                      |
| Offline session queue                                               | (background)                         | `features/pending-sessions`, `packages/shared/src/pendingSessions.ts` |
| Session history, search, undo delete                                | `/sessions`                          | `features/session-history`                                            |
| Personal bests and progress                                         | `/personal-bests`                    | `features/progress`                                                   |
| Timetable, class booking, add to calendar                           | `/timetable`                         | `features/timetable`                                                  |
| Apple Fitness import and analysis                                   | `/apple-fitness`, `/analysis`        | `features/import`, `features/importedWorkouts`                        |
| Sign-in, welcome and preferences                                    | `/login`, `/welcome`, `/preferences` | `features/auth`                                                       |
| Admin (users, settings, logs)                                       | `/admin/*`                           | `features/admin`                                                      |
| App shell (navigation, install hint, offline bar)                   | all pages                            | `features/app-shell`, `components/PendingSessionsNotice.tsx`          |
| Unsaved-changes warning                                             | editing pages                        | `hooks/useUnsavedChangesGuard.tsx`, `hooks/useChangeTracker.ts`       |

## Getting started

You need Node.js 24 (the version CI uses) and npm. The repo uses npm workspaces, so install from the root:

```bash
npm install
```

Then turn on the git hooks. The repo's `.npmrc` sets `ignore-scripts=true`, so `npm install` does not do this for you:

```bash
git config core.hooksPath .githooks
```

The pre-commit hook in [.githooks](.githooks) formats the files you changed, then runs lint, type checks, all tests and a production build.

To use Supabase-backed sync, create an environment file:

```bash
cp apps/web/.env.example apps/web/.env
```

and set:

| Variable                 | Purpose                                                |
| ------------------------ | ------------------------------------------------------ |
| `VITE_SUPABASE_URL`      | Your Supabase project URL                              |
| `VITE_SUPABASE_ANON_KEY` | The project's public anon key                          |
| `VITE_ENABLE_ANALYTICS`  | `true` loads Google Analytics. Keep it `false` locally |

Never put the Supabase service-role key in the web app. Privileged user management runs server-side in the `admin-user-management` Edge Function.

Start the app:

```bash
npm run dev:web
```

## Commands

Run these from the repository root.

| Command                                         | What it does                                                                                                                          |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev:web`                               | Start the Vite dev server                                                                                                             |
| `npm run build`                                 | Type-check and build the web app for production                                                                                       |
| `npm run format:web`, `npm run format:packages` | Format the web app, or `packages/*`, with Prettier                                                                                    |
| `npm run lint:web`                              | ESLint, a Prettier check and a type check for the web app                                                                             |
| `npm run lint:packages`                         | Prettier check and type check for `packages/*` (`typecheck:shared` runs the type check alone)                                         |
| `npm run test:all`                              | Run the web and shared Vitest suites (`test:web` and `test:shared` run one each)                                                      |
| `npm run test:coverage`                         | Run all tests with coverage                                                                                                           |
| `npm run knip`                                  | Report unused files, exports and dependencies                                                                                         |
| `npm run verify`                                | Format, lint, type checks, tests, build and knip in one go. The pre-commit hook runs `verify:precommit`, which is the same minus knip |
| `npm run sonar:up`, `npm run sonar:analyze`     | Run SonarQube locally in Docker and analyse the repo                                                                                  |
| `npm run format:swift`, `npm run lint:swift`    | Format and lint the iOS app (needs SwiftFormat and SwiftLint)                                                                         |

## Deployment

Pushing to `master` runs [.github/workflows/deploy-pages.yml](.github/workflows/deploy-pages.yml), which builds the web app and publishes it to GitHub Pages under `/gym-pilot/`. If the repository is renamed, update `base` in [apps/web/vite.config.ts](apps/web/vite.config.ts) so assets, the manifest and install links still resolve.

Every push and pull request runs [quality-checks.yml](.github/workflows/quality-checks.yml): lint for the web app and packages, tests with coverage, a knip dependency check and a build.

## Documentation

| Document                                                           | Read it when                                                                                      |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md)                       | You are making your first change: setup, branches, code style, PRs                                |
| [docs/API.md](docs/API.md)                                         | You need to read or write data: the persistence layer, Supabase helpers, storage keys and logging |
| [docs/data-schema.md](docs/data-schema.md)                         | You are changing a table, a Supabase call or a storage key                                        |
| [docs/visibility-components.md](docs/visibility-components.md)     | You are showing or hiding UI by device or subscription tier                                       |
| [docs/user-guide.md](docs/user-guide.md)                           | You want a non-technical overview of the product for trainers and staff                           |
| [.github/copilot-instructions.md](.github/copilot-instructions.md) | You are an AI assistant, or want the full list of architecture rules                              |

## Tech stack

React 19, TypeScript, Vite, Tailwind CSS, React Router, Recharts, Dexie (IndexedDB), Supabase (Postgres, Auth, Edge Functions), Vitest, SwiftUI and HealthKit.
