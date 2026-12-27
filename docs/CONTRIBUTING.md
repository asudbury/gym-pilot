# Contributing to Gym Pilot

This guide covers setting up, making a change and getting it merged. For what the repo contains and where each feature lives, start with the [README](../README.md).

## Setup

You need Node.js 24 (the version CI uses), npm and Git.

```bash
git clone https://github.com/asudbury/gym-pilot.git
cd gym-pilot
npm install
git config core.hooksPath .githooks          # turn on the pre-commit hook (npm scripts are disabled by .npmrc)
cp apps/web/.env.example apps/web/.env    # only needed for Supabase sync
npm run dev:web
```

[README: Getting started](../README.md#getting-started) explains the environment variables.

## Workflow

1. Branch from `master` using `type/short-description`: `feature/…`, `fix/…`, `refactor/…`, `docs/…` or `chore/…`. Use lowercase and hyphens.
2. Make your change, with tests (see [Testing](#testing)).
3. Commit. The pre-commit hook formats the files you changed, then runs `npm run verify:precommit` (lint, type checks, all tests, build). If it fails, fix the cause rather than skipping the hook.
4. Open a pull request and fill in the [PR template](../.github/pull_request_template.md). CI runs the same checks plus knip.

Commit messages and PR titles use [Conventional Commits](https://www.conventionalcommits.org/) prefixes: `feat:`, `fix:`, `refactor:`, `docs:`, `chore:`, `test:`. For example: `fix: keep session date when editing offline`.

Keep PRs focused. Split a large refactor into steps that each keep the app working.

## Where code goes

The short version. The full rules are in [.github/copilot-instructions.md](../.github/copilot-instructions.md).

| Kind of code | Location |
| --- | --- |
| Routes | `apps/web/src/routes/` |
| Pages: read state, render views, no business logic | `apps/web/src/pages/` |
| Presentational components | `apps/web/src/components/` |
| Business rules: filtering, mapping, validation, state transitions | `apps/web/src/features/<feature>/domain/`, as pure functions with tests next to them |
| React state and effects shared across pages | `apps/web/src/features/<feature>/hooks/` |
| Persistence or API calls for one feature | `apps/web/src/features/<feature>/services/` |
| Anything used by more than one feature or app: Supabase access, persistence, logging | `packages/shared/src/` |
| Shared domain types | `packages/types/src/` |

Rules of thumb:

- If a hook or page computes something, move the computation into a `domain/` function and test that.
- `packages/shared` must never import from `apps/web`.
- To read or write data, follow [API.md](API.md).
- If you change a table, a Supabase call or a storage key, update [data-schema.md](data-schema.md) in the same PR.

## Code style

Prettier and ESLint enforce formatting. Beyond that:

- **Types.** Give exported functions explicit parameter and return types. Avoid `any`. Use `type` aliases for object shapes, as the codebase does, and `import type` for type-only imports. For table rows use the generated `Tables<…>` and `TablesInsert<…>` types rather than writing them by hand.
- **React.** Write components as function declarations (`export function MyCard() {}`), one per PascalCase file.
- **Naming.** Use `camelCase` for functions and variables, `PascalCase` for types and components, and `UPPER_SNAKE_CASE` for constants, including storage keys.
- **Logging.** Use `logger` from `@gym-pilot/shared`, not `console.*`.
- **Docs.** Give exported functions in `packages/shared` a short JSDoc comment covering purpose, side effects and anything surprising.
- **Styling.** Use Tailwind utility classes in components. Global CSS lives only in `apps/web/src/index.css`: theme tokens, base elements and react-calendar overrides. Tailwind v4 is configured in that file, not in a `tailwind.config.js`. Add custom variants there with `@custom-variant`, the way `dark:` and `pwa:` are defined.
- **Icons.** Keep the `iconComponents` map in `DecorativeIcon.tsx` in alphabetical order.

## Testing

- Tests use Vitest and sit next to the code they cover, as `*.test.ts` or `*.test.tsx`.
- Test pure `domain/` functions first. They are fast and don't break when the UI changes.
- Run `npm run test:all` before pushing, or `npm run test:coverage` for a coverage report.

```ts
describe('filterExercises', () => {
  it('returns only exercises matching the search term', () => {
    expect(filterExercises(exercises, 'squat')).toHaveLength(1)
  })
})
```

## Questions

Search the [issues](https://github.com/asudbury/gym-pilot/issues) or ask in the issue or PR you are working on. Be respectful and constructive.
