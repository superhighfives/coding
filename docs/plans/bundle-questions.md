# Plan: bundle the question bank instead of seeding it into D1

## Why

The question text lives in `questions/questions.md`. Its lessons and guides are bundled from `questions/guides/*.json`. The site reads the questions themselves from the `questions` table in D1, which `bun run seed:remote` fills. So a question change needs both a push and a seed, and the two halves can go live at different times. A seeded question can be live while its guide isn't, and what's live can't be checked against git.

After this change, `questions.md` is the only source. A push deploys questions and guides together, and if the file doesn't parse, the build fails in CI before deploy.

## Facts this plan relies on

- No question in the live database is missing from `questions.md`, and no run points at one that is missing. Checked on 2026-12-06 against the live database.
- `questions.md` is 1.5 MB (about 360 KB gzipped). The guides already add 4.1 MB to the bundle.
- `runs.question_id` has a foreign key to `questions.id` (`src/db/schema.ts:52`). That's the only thing that references the table.
- CI runs `db:migrate` and then `deploy` (`.github/workflows/`), so a migration goes live before the code that comes with it.

## Design

### A virtual bank module, built at build time

Add a small Vite plugin, `src/lib/bank-plugin.ts`. It reads and parses `questions/questions.md` with `parseQuestions` and serves two virtual modules:

- `virtual:bank`: the index (`id, num, title, topic, difficulty, kind, skills` for every question, in file order), plus one lazy loader per question.
- `virtual:bank/<ID>`: that question in full (`intro` and `levels`), as its own chunk, loaded the first time it's needed. This works like `guideFile()` in `src/lib/guides.ts`.

A parse error throws in `load`, so it stops the build. Add the file to `addWatchFile` so dev reloads when it changes. Register the plugin in **both** `vite.config.ts` and `vitest.config.ts`. They're separate files, so tests need it registered too.

Then wrap the virtual modules in `src/lib/bank.ts`:

```ts
export type QuestionMeta = Omit<ParsedQuestion, "intro" | "levels">;
export function bankIndex(): QuestionMeta[];            // sync, ordered by num
export function metaById(id: string): QuestionMeta | null;
export function metaByNum(num: number): QuestionMeta | null;
export async function questionById(id: string): Promise<ParsedQuestion | null>;
```

`ParsedQuestion` already has the same fields as the table row, apart from `updatedAt`, which nothing reads. Point `Question` in `src/lib/runs.ts:32` at `ParsedQuestion`. Move `Level`, `Difficulty` and `Kind` from `src/db/schema.ts` to `src/lib/questions-md.ts` and update the imports (`lesson.ts` and others).

### Tests: inject the bank, don't mock modules

`inbound.test.ts` fills the table with `upsertSql` from a sample bank. Instead, add the bank to the deps (`Store` or `appDeps`) as `{ index, load }`. Production passes `bank.ts`, and tests pass a bank built from `parseQuestions(SAMPLE_BANK)`. This follows how the db is passed in already, and it avoids `vi.mock`.

### Callers to change

| Where | Today | After |
| --- | --- | --- |
| `src/lib/runs.ts:59` `upcoming` | selects the metadata from the table | `bankIndex()` |
| `src/lib/runs.ts:111` `startRun` | `findFirst` by id | `questionById`; throws if it's missing, as it does now |
| `src/lib/runs.ts:130` `loadRun` | `findFirst` by `run.questionId` | `questionById`; returns null if it's missing, as it does now |
| `src/lib/inbound.ts:172` | `findFirst` by id | `questionById` |
| `src/lib/learn.ts:146` `currentSkillCounts` | joins attempts → runs → questions for `skills` | select attempts joined to runs, then look up `metaById(run.questionId)?.skills` in JS; skip a missing id |
| `src/lib/api.ts:84` `getOverview` | whole table, ordered by num | `bankIndex()` |
| `src/lib/api.ts:160` reading page | whole table, filtered by skills | `bankIndex()`, same filter |
| `src/lib/api.ts:231` question page | `findFirst` by id or old `Q<num>` | `metaByNum` / `questionById` |

The overview and reading pages only need the metadata, so they shouldn't load question bodies.

**A question removed from `questions.md` later:** its runs stay. Pages that list runs skip a run whose question is missing instead of crashing. Its question page shows the not-found state, and a reply to its thread takes the "run is gone" path from `0ce1175`.

### Schema: two pull requests, because migrations run before deploy

**PR 1 (code):** everything above. Leave the table and the foreign key in place. Nothing reads them any more, but the code that's still live during the deploy does.

**PR 2 (migration), after PR 1 is live:**
1. Back up first: `bunx wrangler d1 export coding --remote --output backup.sql`, and note the time for D1 Time Travel.
2. Remove `.references(() => questions.id)` from `runs.questionId`, delete the `questions` table from `schema.ts`, and run `drizzle-kit generate`. SQLite can't drop a foreign key in place, so drizzle rebuilds `runs` (create `__new_runs`, copy, drop, rename). Read the generated SQL. It must copy every column, and `PRAGMA foreign_keys` must be handled while `runs` is rebuilt, because `attempts`, `messages` and `emails` all reference `runs.id` (no `ON DELETE`). With foreign keys on, dropping the old `runs` fails or leaves those references broken.
3. Try the migration on a copy first: `bun run db:migrate` locally against a database imported from the backup. Count rows in `runs`, `attempts`, `messages` and `emails` before and after.

### Remove seeding

- Delete `scripts/seed.ts`, `scripts/seed-sql.ts` and the `seed:local`/`seed:remote` scripts in `package.json`.
- Docs: `AGENTS.md` step 5 becomes "commit `questions/questions.md` and the guide file together; pushing deploys them". Update `README.md` lines 108, 141 and 190 (and the `questions/questions.md` section), `SETUP.md:31`, and the schema comment.

## Checking it worked

- `bunx biome ci .`, `bun run typecheck`, `bun run test`.
- `bun run build`: compare the Worker upload size before and after against the Workers limit for your plan. Every chunk is uploaded, even the lazy ones.
- Break the file on purpose (a duplicate ID) and confirm `bun run build` fails.
- `bun run dev` with the questions table empty locally: the home page, the bank, `/q/TAB`, an old `/q/Q12` link, a reading page, "Email me one now", and a local reply through `/cdn-cgi/handler/email`.
- After PR 2: the row counts from step 3 match on the live database, and the live pages above still load.

## Out of scope

- Moving the reading pieces (`reading/`) or anything that's already in files.
- Changing the format of `questions.md`.
