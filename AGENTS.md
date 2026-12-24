# AGENTS.md

## Setup and verification

- Use Node.js 26 with npm; CI, Docker, and `.npmrc` (`engine-strict=true`) assume it. Use `npm ci` for a clean install.
- Initial development setup is `cp .env.example .env.development && npm run dev`. `.env.development` is gitignored; replace `TODO` client IDs only when exercising those integrations.
- Match CI with `npm run lint`, `npm run build`, then `npm test -- --run`. `lint` runs Prettier in check mode before ESLint. There is no standalone `typecheck` script.
- Bare `npm test` starts Vitest in watch mode locally. For one file, use `npm test -- --run src/lib/db.test.ts` (substitute the desired test path).

## Application structure

- This is a SvelteKit app using Svelte 5 runes. SvelteKit and `adapter-node` are configured inline in `vite.config.ts`; there is no `svelte.config.js`. Production starts the generated `build/` directory with `node build`.
- The package import alias `#lib/*` maps to `src/lib/*`. Routes live in `src/routes`, editor UI/state in `src/lib/editor`, and Zod data models in `src/lib/schema`.
- `/` and `/editor` are prerendered. OAuth callbacks explicitly disable SSR because they require `sessionStorage`; playlist data uses IndexedDB and settings/tokens use browser storage, so do not move these accesses into unguarded server code.
- Declare public environment variables in `src/env.ts` with `defineEnvVars` and document them in `.env.example`; code imports them from `$app/env/public`.

## Persisted-data invariants

- Persisted schema changes require an incremental migration in `src/lib/db.ts`, a `DATABASE_VERSION` bump, and migration coverage in `src/lib/db.test.ts`. Tests use `fake-indexeddb`; no external database service is needed.
- Playlist item IDs are stable UUIDs. Preserve them when moving items; mint fresh IDs only for new, imported, duplicated, or copied items (`withFreshIds`). Export schemas omit IDs and accept older exports by dropping them.
- Sync fingerprints deliberately exclude item IDs and local-only fields. If syncable playlist content changes, update `src/lib/schema/fingerprint.ts` and its tests rather than hashing the whole object indiscriminately.
- Playlist durations and offsets are milliseconds (`durationMs`, `startOffsetMs`, `plannedBroadcast.durationMs`), and broadcast `start` is epoch milliseconds. `plannedBroadcast` is required but nullable. Legacy `seconds` handling exists only for backward-compatible imports/migrations.
