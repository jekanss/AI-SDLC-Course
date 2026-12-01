# Status

The MVP (`docs/changes/mvp/`) is built and merged, with its review fixes, and the harness is in place (see The harness). Its walk-through by a person is still open (see Next). Dark mode is being built on the branch `dark-mode`. Sign-in with Supabase, the team's database and the deployment to Render are being built on the branch `multi-user`: Phase 1 is done in code, and its steps with the owner against Supabase and Render are still open (see "Multi-user, Phase 1" under The harness).

## How to run it

You need Node.js 24 or later and [uv](https://docs.astral.sh/uv/getting-started/installation/). Google Chrome is needed only for the end-to-end tests.

- `npm run dev` runs the app against Supabase. It needs `.env` (copy `.env.example`) with `DATABASE_URL` (the session pooler's address), `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, and stops naming each one missing. It installs whatever is missing, runs the migrations on Supabase and seeds it if it has no records yet, builds the frontend (about two seconds), starts the API on port 8000 and the web server on port 5173 serving the build, waits for `/api/health`, and opens `http://localhost:5173`. Sign in as someone added in Supabase's dashboard. Ctrl+C stops both.
- `npm run dev:local` does the same on this computer only, without Supabase and without reading `.env`: local sign-in (`ACCOUNTABLE_AUTH=local`) as Sam Taylor, `sam@example.com`, password `accountable-local`, and the SQLite file `data/accountable.db`, created and seeded if it's missing.
- `npm run dev:hot` is `npm run dev` with Vite's dev server, which follows changes to the code. Use it while working on the frontend; its screens can take more than a second.
- `npm start` runs the app the way Render does: it builds the frontend and starts one FastAPI server on port 8000 serving the API and the build, at `http://localhost:8000`, against Supabase. The API runs the migrations as it starts; nothing seeds.
- `npm run seed` replaces all the data with the sample data. With Supabase's settings in `.env`, it names the project and asks "This replaces the data the whole team shares. Type yes to go on."; anything but `yes` stops it with "Nothing was changed." `npm run seed -- --local` seeds `data/accountable.db` and asks nothing. It works while the app is running.
- Supabase's free plan pauses a project after a week with no use, and the app then can't reach its database or sign anyone in. To resume it, open the project in Supabase's dashboard and restore it, then wait a few minutes until it's up.
- `npm test` runs Vitest, pytest and Playwright in turn, and stops at the first failure. The Playwright tests start their own servers on ports 8100 and 5273, with local sign-in, Supabase's settings set empty and a database of their own in the system's temporary folder, so they never touch Supabase. Each unit test must take under a second.
- `npm run check` runs every check: Prettier, ESLint, ruff, the complexity limit, `tsc`, `ty`, gitleaks and `npm test` with at least 80% unit test coverage. It runs them all, then prints a summary and fails if any failed. `npm run check:quick` leaves out the end-to-end tests. `npm run format` fixes the formatting.
- `git commit` runs lefthook's pre-commit hook, installed by `npm install`: it formats the staged files, then runs ESLint, `ruff check`, `tsc`, `ty` and gitleaks (about 20 seconds, without the tests).
- GitHub Actions (`.github/workflows/ci.yml`) runs one job, `check`, on every push to any branch: gitleaks across the whole history and the files first, then `npm ci` and `npm run check:quick` on Node 26 and the latest uv. It leaves out the end-to-end tests, so run `npm run check` locally before saying a piece of work is done. It uses no secrets.
- `npm run api:types` writes the API's schema to `frontend/src/shared/api/openapi.json` and the TypeScript types to `schema.d.ts`. Run it after any change to the API.

## Done

- `docs/intent.md`, `docs/spec.md` (with Mockup C chosen), `docs/plan.md` (the first and last now in `docs/changes/mvp/`) and `docs/traceability.md` (2026-11-26).
- **Phase 1, the skeleton and the one command** (2026-11-26):
  - `scripts/dev.mjs` checks for Node 24+ and uv, installs what's missing, seeds a new database, checks the ports (and names the program holding one), starts both servers with `[api]` and `[web]` in front of their output, waits for `/api/counts` through Vite, and opens the browser. When either server stops, the other is stopped too, with `taskkill /T` on Windows.
  - Tried on this Windows machine from a copy with no `node_modules`, `.venv` or `data/`: it installed everything, created the database and started. Stopping one server stopped the other and freed both ports. A test made to fail on purpose in Vitest, pytest and Playwright, one at a time, made `npm test` stop each time.
  - Still to be tried by a person: Ctrl+C in a real terminal, and a run with the network off.
- **Phase 2, the database, the rules and the sample data**: five tables and their first Alembic migration (checked by hand against the spec), SQLite settings (foreign keys, WAL, busy timeout, real transactions), the pure rules, accent-free search text, and a repeatable seed (30 organizations, 150 contacts, 90 deals, 400 activities, revenue won in every one of the last 12 months). `npm run seed` works while the app runs.
- **Phase 3, the records API**: list, search, sort, page, create, get, update, delete and options for organizations, contacts and deals, plus the industries list. Stage changes in the deal form follow the stage rules. Errors have the spec's shape.
- **Phase 4**: activities, contact and deal timelines, the pipeline board and moves, and the counts.
- **Phase 5**: `GET /api/dashboard` with every figure in one call. On the large data set (1,000 contacts, 300 deals) every endpoint answers in well under 200 ms.

- **Phase 6, the frontend's frame**: the color tokens (written only in `tokens.css`), the fonts served by the app, English and Spanish texts with a check for missing keys, formatting of money, numbers and dates in `en-US` and `es-419`, the side menu with its counts and its shrunk state, the language switcher, the page header and document titles, "Page not found", and the UI parts (buttons, dialogs, messages, fields, pickers, the date field).
- **Phase 7, tables, forms, record pages and timelines**:
  - The Organizations, Contacts and Deals tables: search 250 ms after typing stops, sorting by heading, 25 rows a page, the contacts' status filter with counts, late deals in Raspberry with a "Late" badge, and the state kept in the URL through a refresh and Back.
  - The forms in dialogs, with errors under their fields, "Discard changes?", and the server's errors shown in the current language. The deal form fills in an empty organization from the contact and the probability from the stage, and offers **Set close date to today** after a move to Won or Lost.
  - The organization, contact and deal pages, with their linked records and buttons that add one already linked, and "Page not found" for an id that doesn't exist.
  - The delete confirmations with the counts of what goes and what stays.
  - Timelines with **Log activity**, follow-ups with Done, editing and deleting activities, and stage changes. A deal's entries show on its main contact's timeline, named with the deal.

- **Phase 8, the pipeline**:
  - Six columns with their badges, counts, **+** buttons, totals and expected revenue, and the board's totals in the header, leaving out Won and Lost. Each column scrolls on its own, and the board scrolls sideways when the window is narrow.
  - Cards with the value, initials, name, organization and close date, and "Late" in Raspberry.
  - Dragging with the mouse (dnd-kit), with a slot where the card will land and the card lifted and tilted. The cards and every total change at once, and a failed save puts the card back with a message.
  - With the keyboard: Space or Enter picks a card up, the arrows move it, Space or Enter drops it, Escape puts it back, and each step is read out. M or the card's **Move** button opens "Move to stage…", "Move up" and "Move down".
  - "Ana Ruiz is now a customer" after a move to Won, and **Set close date to today** after a move to Won or Lost when the date isn't today.
  - Fixed on the way: the message after deleting an activity sometimes didn't show, because the refresh removed the entry before its callback ran.

- **Phase 9, the dashboard**:
  - The greeting for the time of day, the title with today's date, the line that sums up the day with the overdue part in dark Raspberry, and **New deal**.
  - Four tiles: open pipeline, expected revenue, won this month and won in 12 months. Each figure is short, with the full amount in its tooltip and accessible name. Their small pictures are hidden from screen readers, and stay empty, with words saying so, when there's nothing to show.
  - Recharts charts in the brand's colors: revenue won month by month, with the best month in a Midnight pill and this month on a "so far" band; the funnel from New to Won, with each stage's figures beside it; and deals won above the line and lost below it, each with its number. Every tooltip can be reached with the arrow keys.
  - The open pipeline by stage, as one bar split by value, with each stage's figures under its part, or in four equal columns when a stage's words don't fit. Clicking a stage opens the pipeline scrolled to that column (`/pipeline?stage=negotiation`).
  - A **Table** button on every chart that swaps it for a table of the same figures.
  - Follow-ups, overdue first, then the next 7 days, with a calendar block, the record and its organization (or "Deal"), the distance in days, and Done, which removes one at once and moves the focus on.
  - Recent activity, drawn with the record timeline's own entries, each naming its contact or deal.
  - Compared with Mockup C at 1440 × 900, in English and in Spanish at 1280 px. Fixed on the way: amounts cut off on the revenue chart's axis in Spanish, the funnel's words running out of its panel, numbers missing from the won and lost bars, and cramped follow-ups in a narrow panel.

Tests at the end of Phase 9: 212 backend tests (`npm run test:api`), 158 Vitest tests in 26 files, and 115 Playwright tests (frame, records, timeline, pipeline, the pipeline's keyboard moves, the dashboard, language, accessibility in both languages, and smoke). `npm test` passes.

- **`npm test` checked and written down** (2026-11-27): it runs Vitest (158 tests in 26 files), pytest (212) and Playwright (115), and passed in full. A test made to fail in each of the three made it exit with code 1. `AGENTS.md` now has a Commands section.
- **Compared with Mockup C** (2026-11-27): the dashboard and the pipeline, screenshotted with Playwright at 1440 × 900 next to `docs/mockups/mockup-c-bold.html`. Fixed:
  - Timeline markers are white discs with a `line` ring, and a stage change is filled Midnight with a white arrow, as the spec's Timeline component says. They were tinted by type, with a grey two-way arrow for a stage change.
  - The dashboard's recent activity follows the mockup: the description first, then the type and the record, with the time at the right. A record's own timeline keeps its layout.
  - Record links in follow-ups and recent activity are in `cerulean-text`, weight 500, as in the mockup. They were bold Midnight.
  - Icons as in the mockup: `Kanban` for the pipeline (side menu and the open pipeline tile) and `Briefcase` for deals (side menu, the won-in-12-months tile, timelines and the empty Deals table).
  - Left as they are: the pipeline cards' **Move** button (the spec asks for it), and figures that differ because the data does.
  - Fixed on the way: `npm test` failed while `npm run dev` was running, because Vite 8 refuses a second dev server that shares its cache folder. The tests' web server now has its own (`ACCOUNTABLE_VITE_CACHE_DIR`, in the tests' temporary folder).

## Changes to the plan

- The test client uses `httpx2` rather than `httpx`: Starlette 1.x, which FastAPI now uses, deprecates `httpx` for its test client.
- `PageHeader` and `NotFound` live in `shared/ui/`, since the record pages need "Page not found" and features can't import from `app/`. `useCounts` lives in `features/crm/common/`. The shared CRM texts use a `crm` namespace.
- Creating a deal returns a `notice` too, as updating and moving one do.
- The plan's "Choices made in this plan" gains items 21 to 30: the `Stage` type in the API's schema, required fields in the generated types, no refetch of a deleted record, URL changes made close together, the side menu's spoken counts, the label id that `Field` passes on, the cards' short dates, callbacks that outlive a list entry, charts sized by their words, and the tiles' full amounts.
- The pipeline's keyboard moves work on the board data with `pipelineMath` rather than through dnd-kit's keyboard sensor. The plan had this as its fallback for the riskiest step. It was taken from the start so that the moves can be tested without a browser. dnd-kit still handles the mouse.
- `e2e/keyboard.spec.ts` has the pipeline's tests and, since the review, the skip link, a whole task with the keyboard, dialogs' focus and the focus ring.
- The open pipeline's words switch to equal columns when a stage's words, measured in the browser, don't fit under its part of the bar. The plan's 15% rule wasn't enough with the sample data, and stays as the fallback in jsdom (choice 15).
- The funnel draws its words with a custom band shape rather than a `LabelList`, and the won and lost numbers use a `LabelList` with its own content. Recharts 3.11's funnel answers the arrow keys too, so risk 11's fallback wasn't needed.
- The plan's "Choices made in this plan" gains items 31 to 36 after the review: reads and changes in different transactions, the `Host` check, pickers matching on the name only, websites as http or https, dialogs giving the focus back, and the picker setting its text in `onChange`.
- `npm run dev` serves the built frontend, the plan's fallback for risk 6, chosen by the owner; `npm run dev:hot` keeps Vite's dev server. The Playwright tests serve a build of their own too (`npm run serve --workspace frontend`, into the tests' temporary folder).
- A form dialog opens with the focus on its close button, Radix's default; the spec asks only that the focus stays inside and comes back, and the keyboard tests Tab to the first field.
- The dashboard's recent activity reuses the timeline's `TimelineEntries` with no owner, which shows each entry's contact or deal and leaves out the edit, delete and Done controls.

## Review findings (2026-11-27)

A review of the `mvp` branch against `main`, following `docs/REVIEW.md`, found these. `npm test` passed at the time (158 Vitest, 212 pytest and 115 Playwright tests).

1. **Important. Two writes at the same moment make one fail with a 500.** Transactions began with a plain `BEGIN`, and most writes read before they write. In WAL mode, if another transaction commits between the read and the write, SQLite refuses the write at once with `database is locked`; the busy timeout doesn't apply. It could happen when ticking two follow-ups quickly, moving cards quickly, or saving anything while `npm run seed` runs.
2. **Security. The API accepted any `Host` header**, so a malicious web page could read the CRM's data through DNS rebinding, even though the API only listens on `127.0.0.1`.
3. **Security. An organization's website accepted any URL scheme** (`javascript://`, `file://`, `data:`) and was used as a link.
4. **Bug. Editing an activity could mark it done with no follow-up date**, which creating one never allows.
5. **Missing from the plan: Phase 10.** `speed.spec`, `restart.spec` and `screens.spec`, the untranslated-text check in `language.spec`, the rest of `keyboard.spec` (skip link, a whole task by keyboard, dialogs' focus, the focus ring), the reduced-motion check in `a11y.spec`, and the Layout section of `AGENTS.md`.
6. **Nit.** This file gave 155 Vitest tests where there were 158.
7. **Nit.** The forms' pickers matched on a record's whole search text, so typing "tech" in the organization picker listed organizations whose industry, not name, held the word.

**What was done about them** (2026-11-27):

1. Fixed. A change opens `BEGIN IMMEDIATE` through `db.transaction()` and waits its turn; every `GET` opens a plain `BEGIN` through the new `db.reading()`, so reads never wait. `test_schema` makes two changes at the same moment (it failed with `database is locked` before the fix) and checks that a read doesn't wait for a change.
2. Fixed. `core/hosts.py` refuses any `Host` other than `localhost`, `127.0.0.1` or `::1` with a 400 and `invalid_host`; `ACCOUNTABLE_ALLOWED_HOSTS` can widen the list. `test_hosts` covers it.
3. Fixed. The API refuses a website that isn't http or https with `invalid_url`, the form checks the same after adding `https://`, and the record page shows a website as a link only when it is one.
4. Fixed. Editing an activity so it has no follow-up date leaves it not done, as creating one does.
5. Done: `speed.spec`, `restart.spec`, `screens.spec`, the untranslated-text check, the rest of `keyboard.spec`, the reduced-motion check and the Layout section of `AGENTS.md`.
6. Fixed: the counts are below.
7. Fixed. The pickers match on the name only, through `links.pick_options`.

The new tests found three more problems, all fixed:

- **Screens took more than a second after a refresh.** `speed.spec` measured 1.3 to 2.3 s on Vite's dev server, which sends about 227 modules one by one; the API answers in about 25 ms. This was the plan's risk 6. The owner chose its fallback: `npm run dev` now builds the frontend and serves the build, and the screens take 0.1 to 0.35 s after a refresh or a link. `npm run dev:hot` keeps the dev server for working on the code, and the spec's Commands section says so.

- **Closing a dialog lost the focus.** It fell to `body` instead of going back to the button that opened it, because Radix gives it back to its own `Trigger` and ours open from state. `useReturnFocus` fixes it for every dialog and confirmation.
- **Typing fast in a picker lost a letter.** "Alde" became "Ale": Downshift reports the text after the render, and React had put the old text back in between. `RecordPicker` now sets its text in the input's own `onChange`.

After the fixes, `npm test` passes in full (2026-11-27): 161 Vitest tests in 27 files, 242 pytest tests and 133 Playwright tests. In the built app, `speed.spec` measured 0.2 to 0.35 s after a refresh and 0.1 to 0.3 s after following a link. The full-page screenshots are in `test-results/screens/`.

Still open:

- **The walk-through by a person** (criterion 11), the screenshots looked at by eye, Ctrl+C in a real terminal and a run with the network off.

## Next

- Phase 10: `npm test` from a fresh clone and with the network off, looking at the screenshots in `test-results/screens/`, and the walk-through by a person.

## The harness

- **The docs, reorganized for future changes** (2026-11-28):
  - `docs/intent.md` and `docs/plan.md` moved to `docs/changes/mvp/`. Each later change gets its own folder, `docs/changes/<branch name>/`, with its `intent.md` and `plan.md`.
  - `docs/spec.md` now describes the whole product as it stands today. It opens with the problem from the MVP's intent, takes in its users, constraints and what isn't in the product yet, and no longer points to the intent as its authority. It also takes in what was settled while building: the plan's "Choices made" that change behavior (the `Host` check, http or https websites, pickers matching on the name, `status_counts`, the `notice`, the industries list, `ACCOUNTABLE_TIMEZONE`, focus in dialogs, the cards' Tab stops and short dates, and others), `npm run dev` serving the build, the translations in each area's folder, and the code's layout. The old table of success criteria is gone.
  - `AGENTS.md`: `docs/spec.md` is the first thing to read, and only the current change's folder in `docs/changes/` is read.
  - `docs/REVIEW.md`: a new pass flags code whose behavior `docs/spec.md` doesn't describe, and the plan checked is the change's own.
  - No code changed.
- **Coding standards** (2026-11-28): `docs/STANDARDS.md`, written by the owner, is listed in `AGENTS.md` as a rule for every change, not to be edited, and `docs/REVIEW.md` has a pass that checks each change against it.

- **`npm run check`** (2026-11-28): Prettier and ESLint (recommended TypeScript, React Hooks and jsx-a11y rules) for the frontend, `ruff format` and `ruff check` for the backend, a complexity of at most 15 per function, `tsc` and `ty`, gitleaks (history and files on disk, the git-ignored `.env` allowed; `scripts/gitleaks.mjs` downloads the pinned release and checks its SHA-256), and `npm test` with at least 80% unit test coverage. `npm run check:quick` leaves out the end-to-end tests, and `npm run format` fixes the formatting.
  - Fixed what the checks found, by fixing the code: complex functions split (`seed_crm` among them, with the seeded data unchanged), state no longer set inside effects, components no longer created during render, refs no longer read during render, FastAPI queries as `Annotated`, pydantic constraints as `Annotated` aliases, and typed exception handlers. The existing `eslint-disable` and `noqa` comments are gone too.
  - Three accessibility exceptions, agreed with the owner: the dashboard tile's figure is focusable for its tooltip (`no-noninteractive-tabindex`, on that line only), the pipeline card handles clicks and keys as the spec says (`no-noninteractive-element-interactions`, on that element only), and `no-autofocus` ignores components' own props (`ignoreNonDOM`), for the date field's calendar.
  - New Vitest tests for the record pages, the record lists and the pipeline board: 210 tests in 33 files, with coverage of 92.6% statements, 85.8% branches, 92.6% functions and 93.9% lines. Backend: 242 tests and 97.3% coverage. Playwright: 133 tests. Every check passed, and a function made too complex on purpose made the check fail.
- **Hooks** (2026-11-28):
  - lefthook's pre-commit hook (`lefthook.yml`). Tried with badly formatted staged TypeScript and Python files, which it formatted and staged again. A `git commit` with a lint error, a type error and a made-up token was stopped by ESLint, `tsc` and gitleaks, with no commit made. A Python file with an unused import and a wrong return type was stopped by `ruff check` and `ty`.
  - Claude Code's Stop hook runs `npm run check:quick` and blocks once with what failed. Tried by piping it the hook's input: with `stop_hook_active` it lets the agent stop at once, with a lint error it blocks and sends only the ESLint output, with clean code it passes, and a second run with nothing changed returns in 0.2 s. Tried in the session too: a turn ended with a lint error left on purpose was sent back with the ESLint output, and the next stop was let through.
  - Claude Code's PreToolUse hook blocks changes to `.env`. Tried with 17 inputs (file tools and shell commands, Windows and POSIX paths, `.env.example`, `.envrc`, `process.env`, `$env:`) and in the session itself, where a Write and a shell append to `.env` were both blocked and no file was made.
- **CI** (2026-11-28): `.github/workflows/ci.yml`, and Playwright now also writes its HTML report to `playwright-report/` (with traces of failed tests) for CI to upload. Tried before any push: the YAML parses with the one `check` job and its steps in order, and nothing in it reads a secret. The gitleaks steps' own commands downloaded the Linux release, passed its SHA-256 check (a wrong sum stopped them) and found no leaks. A Playwright test made to fail wrote the report. Still to see: the first run on GitHub.
- **`docs/IMPROVE.md`** (2026-11-28): the steps for improving the harness, which `AGENTS.md` says to follow at Deploy, after the review fixes and before the merge.
- **Dark mode, intent and spec** (2026-11-28, branch `dark-mode`): `docs/changes/dark-mode/intent.md`, with the owner's answers on where the switch goes, the side menu staying Midnight and axe in dark mode in English. `docs/spec.md` now describes the product with dark mode: the switch, the stored choice, the dark token set with its contrast figures (checked with a script), and decisions 16 to 18 (Midnight on black becomes Sea Mist, a Sea Green focus ring, the bright colors as text). The plan and the code are next. No code changed.
- **Dark mode, plan** (2026-11-28, branch `dark-mode`): `docs/changes/dark-mode/plan.md`, in five phases after a Phase 0 that keeps today's light screenshots for comparison. The spec's Components table now also gives the date picker's picked day, tooltips (Midnight in both modes, as today) and the checkbox. No code changed.
- **Subagents** (2026-11-29, branch `subagents`): two project subagents in `.claude/agents/`, both on Sonnet, listed in `AGENTS.md`.
  - `reviewer.md` reviews a branch, commit or range against `docs/REVIEW.md` and reports by severity, with Read, Grep, Glob and Bash only. Its own PreToolUse hook, `.claude/hooks/reviewer-read-only.mjs`, lets its shell run only commands that read: every part of a command must start with a program on its list (`git` only with subcommands that read, `git branch` only to list), with no option that writes or runs another program (`find -exec`, `sort -o`, `git diff --output`, `git -c`), no output to a file other than `/dev/null`, and no command or process substitution. Tried by piping it 50 commands: the 20 that read (`git diff main...HEAD`, `git show`, `git grep`, `grep "a|b"` with pipes and `2>/dev/null`) pass, and the 30 that write or run something else are blocked. Input it can't read is blocked with exit code 2.
  - `ui-check.md` checks every page in light and dark mode in English, and in light mode in Spanish, with the Playwright MCP server, loads the brand skill, saves its screenshots in `.playwright-mcp/` and reports what's broken, off-brand or different from the spec. It has no shell, no file tools that write, and no browser tools that type, fill forms, drag or upload, and its prompt rules out saving, deleting and changing a stage.
  - Still to do: try both in a new session (Claude Code loads new subagents when it starts).
- **CI without the end-to-end tests** (2026-11-29, branch `subagents`): `.github/workflows/ci.yml` runs `npm run check:quick` instead of `npm run check`, and no longer uploads the Playwright report, which only the end-to-end tests write. Playwright still writes the report locally.
- **The spec, split by area** (2026-12-01, branch `multi-user`): `docs/spec.md` is now a short summary of the whole product (the problem, what Accountable is, its users, constraints, what isn't in it yet and the words the spec uses) with an index of 19 area files in `docs/specs/`: decisions, data and API, the frame, records, organizations, contacts, deals, activities, pipeline, dashboard, language, dark mode, accessibility, speed, commands, sample data, tests, design and architecture. What the spec says didn't change, only where it lives: every line of the old spec is in the new files, apart from headings and five references to where things were ("above", "below", `#colors`, `#design`).
  - `AGENTS.md`: read `docs/spec.md` first, then only the area files the current change touches, and keep the files a change affects up to date in the same change.
  - `docs/REVIEW.md`: the spec passes cover the area files, and a new pass checks that the affected area files, and the summary and index, were kept up to date.
  - The reviewer and ui-check subagents read the area files, and `docs/traceability.md` points to them.
  - No code changed.
- **Multi-user, spec** (2026-12-01, branch `multi-user`): the spec now describes the product as it will be once `docs/changes/multi-user/intent.md` is built: a small team signing in with Supabase Auth, the data in Postgres on Supabase, who added each record, the top bar's search, the user menu with Light, Dark and System, local sign-in for the tests and `npm run dev:local`, and the deployment to Render. Three new area files, `account.md`, `search.md` and `deployment.md`, and decisions 19 to 23 (people's names, signing in without Supabase, checking the session, one change at a time on Postgres, the theme starting at Light). Still to do: the owner's answers on the choices the intent left open (local sign-in, the theme's starting choice, showing who changed a record or moved a deal, other people's changes without a refresh), then the plan. No code changed.
- **Multi-user, plan** (2026-12-01, branch `multi-user`): `docs/changes/multi-user/plan.md`, in three phases (sign-in and the database, search, the user menu), with each phase's files split into parts that don't share a file, so each can go to a different agent. Before Phase 1 the owner needs to answer: two backend dependencies (`psycopg[binary]` and `PyJWT[crypto]`), the time zone for Render, and the choices under the plan's Risks. No code changed.
- **Multi-user, Phase 1: sign-in and the database** (2026-12-01, branch `multi-user`): built from `docs/changes/multi-user/plan.md`, parts 1A to 1G, after the owner's answers: `psycopg[binary]` and `PyJWT[crypto]` approved, no frontend dependency, `ACCOUNTABLE_TIMEZONE` `America/Bogota` on Render, and the spec's choices kept as they are.
  - **Backend.** `DATABASE_URL` selects Postgres on Supabase (with the `psycopg` driver), or the SQLite file without it. Every CRM route needs a session: `backend/core/auth.py` checks Supabase's tokens against the project's public keys (JWKS), or, with `ACCOUNTABLE_AUTH=local`, a token it signed itself, and local mode ignores `DATABASE_URL` and the Supabase settings even when they're set. `GET /api/config`, `GET /api/health` and `POST /api/auth/local` (local mode and a local `Host` only) answer without one, and `GET /api/me` gives the signed-in person. On Postgres, each write takes one advisory lock first, and text sorts with `COLLATE "C"`. Migration `0002_people.py` adds the `users` table with its "Sample data" row, `created_by` and `updated_by` on organizations, contacts, deals and activities, and `name_search`. Every write records who made it, and record pages, timelines and the dashboard's recent activity carry the names. With `ACCOUNTABLE_SERVE_FRONTEND=1` the API also serves the built frontend.
  - **Frontend.** The sign-in screen and the session (kept in local storage, renewed before it runs out, shared between tabs, ended on a 401 with "Your session ended. Sign in again."), with Supabase Auth's calls made with `fetch`. "Added by …" on the record pages, and the author on timelines and the dashboard's recent activity.
  - **Commands and deployment.** `scripts/env.mjs` loads `.env` for `npm run dev`, `npm start` and `npm run seed` only; `npm run dev` stops naming each missing setting. `npm run dev:local` (local sign-in, `data/accountable.db`, never `.env`), `npm start` (one server on port 8000, as on Render, no seeding), the seed's confirmation before replacing Supabase's data, `render.yaml` and `.env.example`. `scripts/dev.mjs --setup-only`, which runs before `npm test` and `npm run seed` and as `npm run check`'s Set-up stage, now only installs packages: it no longer migrates or seeds `data/accountable.db`. The app counts as started once `/api/health` answers.
  - **Tests.** The end-to-end tests sign in once as Sam Taylor through the screen, run with local sign-in and Supabase's settings set empty, and still fail on any request outside `localhost`, so none reaches Supabase. New: `e2e/auth.spec.ts` and `e2e/added-by.spec.ts`, the sign-in screen in `a11y`, `language` and `screens`, and the unit tests the plan's Proof lists (among them `test_auth.py`, `test_account.py`, `test_unauthenticated.py`, `test_users.py`, `test_people.py`, `test_db.py`, `test_listing_collation.py`, `test_frontend.py`, `test_seed_confirm.py`, `session.test.ts`, `supabase.test.ts`, `client.test.ts`, `SignInScreen.test.tsx`, `SessionGate.test.tsx` and `AddedBy.test.tsx`). Each unit test must now take under a second: Vitest's `testTimeout` is 1000 ms, and a hook in `backend/tests/conftest.py` fails a slower pytest test, with session and module fixtures not counted. Vitest runs on half the CPU's threads (`maxWorkers: "50%"`), since with every thread busy the first files' tests went over the second. Slower existing tests were sped up without changing what they check. `npm run check` passes, with nothing else running: Vitest 306 tests, pytest 371 (98% coverage), Playwright 170.
  - **Docs and harness.** `AGENTS.md` and `docs/TECH_STACK.md` describe `.env`, `npm run dev:local`, `npm start` and the seed's question. ui-check starts from `npm run dev:local`, checks the sign-in screen, signs in as Sam Taylor (it can now fill a form, for those two fields only), and stops if `/api/config` isn't in local mode. `.github/workflows/ci.yml` is unchanged: `npm run check:quick` needs no secrets.
  - **An incident while building.** Early on, a `npm run check:quick` run (the Stop hook's) migrated `data/accountable.db` with the first version of migration 0002. On SQLite, batch mode rebuilds a table by dropping it, and with foreign keys on that deleted the file's activities and stage changes and unlinked its deals from their contacts. Fixed: `backend/core/migrate.py` runs migrations through `db.schema_change`, which turns SQLite's foreign keys off while the schema changes and checks them all before committing, and `--setup-only` no longer touches that file. `npm run seed -- --local` puts the sample data back in `data/accountable.db`. The file held only the sample data, and it has been seeded again.
  - **Still open, step 7 with the owner, against Supabase:**
    1. Make the Supabase project and check that it signs with asymmetric keys: `<SUPABASE_URL>/auth/v1/.well-known/jwks.json` must list a key, or every sign-in gets a 401 (the fix is in Supabase's dashboard). Add two people, one with a full name (`full_name` in the user metadata) and one without, and fill `.env` from `.env.example`, with the session pooler's address as `DATABASE_URL`.
    2. `npm run seed`, which asks first, then `npm run dev`: sign in as each person, add a record, and see both names.
    3. `npm start`, the way Render runs it.
    4. Deploy to Render with `render.yaml`, enter the three settings in Render's dashboard (the session pooler's address, since the direct one is IPv6 only), and sign in at the `onrender.com` address.

## Dark mode (branch `dark-mode`)

Built from `docs/changes/dark-mode/plan.md`, phases 0 to 5 (2026-11-28).

- **Tokens.** `tokens.css` has a `[data-theme="dark"]` block with the spec's dark value of every color and shadow token, and `color-scheme` follows the mode. Four tokens were split or renamed because they served two uses: `--marker-stage-bg` and `--marker-stage-icon` (a stage change's marker), `--checkbox-on-bg` and `--checkbox-on-tick`, and `--badge-midnight-*` became `--badge-strong-*` (with the badge tone `strong`). The `:root` diff against `main` holds only new and renamed names and `color-scheme: light`.
- **The switch.** `shared/theme/` keeps the mode on `html` and in local storage (`accountable.theme`), and an inline script in `index.html` sets it before the first paint. `ThemeSwitch` sits in the side menu's foot, between the language switcher and the shrink button, full and shrunk.
- **Charts.** `useTokens` reads the values again when the mode changes. The funnel takes its colors from the tokens rather than its data, so a switch recolors it without replaying its animation.
- **Changed on the way:**
  - The three controls didn't fit in the full menu's foot (118 + 40 + 40 px and two gaps, in 192 px), which gave the menu a sideways scrollbar. The switch and the shrink button are now the small icon buttons (28 px). This is the one change to light mode's frame besides the switch itself.
  - **A light mode bug, fixed:** Recharts hands its own default `fill` to custom shapes, so the revenue chart's "so far" band was `#ccc` rather than `bg`, and the best month's pill was white with white text, so it couldn't be seen. Both shapes now take their colors through props of their own (`tint`). Light mode's dashboard now shows the Midnight pill and the pale band the spec and Mockup C have.
  - `screens.spec.ts` now takes its screenshots with reduced motion, so the charts are whole rather than caught mid-animation.
  - The spec gained the dark values it didn't give: the shadows of cards, menus and lifted cards, the drop slot's fill, the buttons' hover shade, and the size of the foot's buttons.
- **Tests.** Vitest: `shared/theme/index.test.ts` (the store and the inline script), `ThemeSwitch.test.tsx`, two more `SideMenu` tests, `tokens.test.ts` (`useTokens` after a switch), `contrast.test.ts` (the spec's pairs in both modes), two more checks in `colors.test.ts`, and dark values in `stages.test.ts`. The tests that read `tokens.css` read each mode's block on its own (`shared/test/tokenSheet.ts`). Playwright: `theme.spec.ts` (7 tests, including no flash of light with the app's code held back), a dark mode pass in English in `a11y.spec.ts` (14 more tests, about 35 s), and a dark screenshot set in `screens.spec.ts`. Each new check was seen to fail: the contrast test and axe with a dark token made too faint, the flash test with the inline script removed.
- **Compared with Phase 0.** Every light screenshot, in both languages at both widths, differs from the Phase 0 set only in the side menu's foot, apart from the dashboard's charts: Phase 0 caught them mid-animation, and the band and pill are fixed.
- **By eye**, in a real browser, in dark mode, in English and Spanish: the dashboard while switching, the pipeline while dragging and with the Move menu open, the tables with an empty search, the record pages and timelines, a form with errors, the date picker and its picked day, a searchable picker, the delete confirmation, a message, "Page not found" and the shrunk menu. No console errors.
- **For the owner:** in dark mode, menus, pickers and the date picker are black on black dialogs and cards, and dialogs black on black panels, so their edges barely show (the plan's risk on surfaces close together). Everything stays readable and axe passes. The brand rules out outlines, so this is left as the spec has it.
- The screenshots for criterion 4 are in `docs/changes/dark-mode/`.
- **`npm run check` passes** (2026-11-28): Vitest 253 tests in 37 files (coverage 93.0% statements, 86.8% branches, 92.7% functions, 94.3% lines), pytest 242 tests (97%), Playwright 155 tests in 6.5 minutes.
- **Test stage** (2026-11-28): `npm run check` passes again, with nothing to fix (Playwright 155 tests in 6.9 minutes, the same coverage), and so does `npm run check:quick` on its own. The four screenshots of criterion 4 were taken again from that run's `screens.spec.ts` and copied into `docs/changes/dark-mode/`.
- Still to do: the walk-through by the owner, in a real browser, in both modes.

### Review findings (2026-11-28)

A review of `dark-mode` against `main`, following `docs/REVIEW.md`, reported these and changed no code:

1. **Important. `frontend/tsconfig.app.json` drops `baseUrl`**, in the commit "Plan: intent.md agreed". It has nothing to do with dark mode (the plan says it is left alone), so it breaks STANDARDS.md's "changes to files the current change doesn't need". It's harmless with TypeScript 5.9.
2. **Light mode changed beyond the switch.** The shrink button became a small icon button (28 px) in both modes, against the intent's "light mode looks exactly as it does today". It is in the spec and under Changed on the way, but the intent wasn't changed and the owner hasn't said yes.
3. **The funnel's recoloring has no test**, and a comment in `e2e/theme.spec.ts` says the funnel's Negotiation band is checked when it isn't.
4. **Nit.** The dark block gives values to tokens no code uses (`--card-bg`, the four `--date-block-*`, `--surface-sunken`, `--text-coral`, `--text-marigold`), which were already unused on `main`.

Still to do: the fixes, or the owner's answer on 1 and 2.

### Improving the harness (2026-11-28)

Following `docs/IMPROVE.md`, before the review fixes:

- **The mistake that happened twice:** a Recharts shape or cursor drawing with Recharts' own default color instead of a token. It happened on the revenue chart's band and its best month's pill (found while building), and the new check below found a third: the won and lost chart's hover band had a `#ccc` outline in both modes. `colors.test.ts` can't see these, since they aren't in our source.
- **Now a check:** `e2e/dashboard.spec.ts` checks, in light and dark mode, that every fill and stroke drawn in the dashboard's pictures is a value of the current mode's tokens, before and with each chart's tooltip open. A fill on a shape with no area (the line of a tooltip's cursor) is left out, since it doesn't show. With `main`'s `RevenuePanel.tsx` it fails on `<rect> fill="#ccc"`. `WonLostPanel.tsx`'s cursor now has no stroke, and the spec's Tests section lists the check.
- **Seen once, so not yet a rule:** a file outside the change on its branch, changing what the intent rules out without asking, a test comment that says more than the test checks, and dark values for unused tokens. They're under Review findings above, for the next round to compare with.
- **Out of date, fixed:** the top of this file still said the MVP was being built.
- `docs/IMPROVE.md` now asks for each round's findings to be written here, says where to look for what the person corrected, and asks for each new check to be seen to fail.
