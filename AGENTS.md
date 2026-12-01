# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: read this first. It sums up the whole product as it stands today, defines the words the spec uses, and indexes the area files. Together with them it is the source of truth for how the product behaves and looks
- `docs/specs/<area>.md`: the detail of the spec, one file per product area (such as `docs/specs/deals.md`), listed in the index in `docs/spec.md`. After `docs/spec.md`, read only the area files the current change touches
- `docs/STANDARDS.md`: how code is written in this repo. Follow it in every change, and never edit it
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far
- `docs/changes/<branch name>/`: one folder per change, named after its branch, with its `intent.md` (what the change is for) and `plan.md` (how it gets built)
- `docs/IMPROVE.md`: follow it at Deploy, after the review fixes and before the merge

Read only the current change's folder, the one named after the branch you're on. The other folders are the history of earlier changes: don't read them, since what they decided is already in the spec. A change keeps the spec up to date on its branch, in the same change: every area file in `docs/specs/` whose behavior or look it changes, and `docs/spec.md` when the summary, the words it defines or the index change (such as a new area file). Once it merges, the spec still describes the whole product.

Update `docs/STATUS.md` when you finish a piece of work

## Commands

- `npm test` runs every test: Vitest (frontend unit tests, after a `tsc -b` type check), then pytest (backend unit tests), then Playwright (end-to-end tests in `e2e/`, in the installed Google Chrome). It stops at the first stage that fails and exits non-zero. Playwright starts its own servers on ports 8100 and 5273 with its own database, so nothing else needs to be running, it works while `npm run dev` is running, and your data is never touched. The whole run takes about 9 minutes.
- `npm run check` runs every check the code must pass, and fails if any of them fails: Prettier and ESLint (recommended TypeScript, React Hooks and accessibility rules) for the frontend, `ruff format` and `ruff check` for the backend, a cyclomatic complexity of at most 15 per function (ESLint's `complexity`, ruff's `C901`), `tsc` and `ty`, gitleaks across the repo (the git-ignored `.env` is allowed), and `npm test` with at least 80% unit test coverage on both the frontend and the backend. It runs them all even after one fails, then prints a summary. `npm run check:quick` runs the same without the end-to-end tests (about 2 minutes).
- Run `npm run check` before saying a piece of work is done, and fix any failure by fixing the code, never by weakening a rule (no disable comments, `noqa`, ignores or lower thresholds). If a rule doesn't suit this project, ask first.
- `npm run format` fixes the formatting (Prettier for the frontend, `ruff format` for the backend).
- One stage at a time: `npm run test:web`, `npm run test:api`, `npm run test:e2e` (add a file, e.g. `npm run test:e2e -- e2e/pipeline.spec.ts`, to run only that one).
- `npm run dev` builds the frontend and starts the app against Supabase. It needs `.env` with `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` (`.env.example` says where to find each one), and stops naming each one missing. `npm run dev:hot` starts it on Vite's dev server instead (it follows code changes, but is slower than a second per screen).
- `npm run dev:local` runs the app on this computer without Supabase: local sign-in only (`ACCOUNTABLE_AUTH=local`, as Sam Taylor, `sam@example.com`, password `accountable-local`), and the SQLite file `data/accountable.db`, created and seeded if it's missing. It never reads `.env`. Use it to try a change without touching the team's data.
- `npm start` runs the app the way Render does: one FastAPI server on port 8000 serving the API and the built frontend, against Supabase. It runs the migrations as it starts and never seeds.
- `npm run seed` resets the data to the sample data. With Supabase's settings in `.env`, it names the project and asks "This replaces the data the whole team shares. Type yes to go on."; anything but `yes` changes nothing. `npm run seed -- --local` seeds `data/accountable.db` and asks nothing. Never seed Supabase without the owner's yes.
- `npm run api:types` regenerates the API types after an API change.
- The tests never touch Supabase: they sign in locally, with the settings set empty, on a database of their own. Unit tests must each take under a second (Vitest's `testTimeout`, and a hook in `backend/tests/conftest.py`): share slow setup in a session or module fixture rather than raising the limit.
- That second holds on a computer doing nothing else. Stop `npm run dev:local` and wait for ui-check to finish before running a check or ending a turn, since the Stop hook runs `npm run check:quick`. A unit test that goes over the second only while the computer is busy, and passes alone (`npx vitest run <file>` in `frontend/`), is load, not a bug: run the check again with nothing else running, and leave the limit and the test as they are.

## Hooks

- `git commit` runs lefthook's pre-commit hook (`lefthook.yml`): it formats the staged files and stages the result, then runs ESLint, `ruff check`, `tsc`, `ty` and gitleaks on the staged changes. It leaves out the tests. Fix what it finds rather than skipping it with `--no-verify`.
- Claude Code runs `npm run check:quick` when it finishes a turn (`.claude/hooks/check-on-stop.mjs`) and sends any failure back to fix. It blocks once per turn, then lets the agent stop, and it skips the check when nothing changed since the last run that passed.
- Claude Code can't change `.env` (`.claude/hooks/protect-env.mjs`): the file tools are blocked for `.env` and `.env.*` other than `.env.example`, and so is any shell command that names one of them. Ask the owner to change it.
- The reviewer subagent's shell only runs commands that read (`.claude/hooks/reviewer-read-only.mjs`, set in its own file): `git diff`, `git log`, `git show`, `git grep`, `grep` and the like. Writing to a file, command substitution and any other program are blocked.

## Subagents

Project subagents are in `.claude/agents/`. Claude Code loads new ones when a session starts.

- `reviewer` (Sonnet): reviews the changes on a branch, or a commit or range it's given, against `docs/REVIEW.md`, and reports Important findings and at most five nits. It only reads. Use it at Deploy.
- `ui-check` (Sonnet): opens the running app with the Playwright MCP server, takes a screenshot of each page in light and dark mode (and in Spanish in light mode), checks them against the brand skill and `docs/spec.md`, and reports what's broken or off-brand. It checks the sign-in screen too, and signs in as Sam Taylor. Start the app first with `npm run dev:local`, never `npm run dev`, so it never reaches Supabase. It saves its screenshots in `.playwright-mcp/`, which git ignores, and changes no code or data.

## Layout

- Business code goes in its area's folder: `backend/crm/<part>/` (`router.py`, `service.py`, `schemas.py`) and `frontend/src/features/crm/<part>/`, each with its own translations in `i18n/`.
- Shared code goes in `backend/core/` or `frontend/src/shared/`. Shared code never imports from an area, except in a test that tries it inside a real screen.
- The app's frame, routes and providers are in `frontend/src/app/`. End-to-end tests are in `e2e/`, with their helpers in `e2e/helpers/`.
