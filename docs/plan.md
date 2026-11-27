# Plan: building the Accountable MVP

This plan says how to build what `docs/spec.md` describes, which delivers `docs/intent.md`. The spec is the source of truth for how the app behaves and looks. This plan adds the files, the order of work, the risks and the tests. Mockup C (`docs/mockups/mockup-c-bold.html` and its `.png`) is the visual reference for the dashboard and the pipeline.

Nothing has been built yet. Apart from the docs, every file below is new.

How to work through it:

- Follow the phases in order, since each one builds on the one before.
- Write each phase's tests during the phase, and run them as you go.
- After any change to the API, run `npm run api:types`. Until you do, `test_openapi` and `schema.test` fail.
- A change to the tables also needs a migration (`alembic revision --autogenerate`), checked by hand. Until it has one, `test_migrations` fails.
- A phase is done when its "Done when" list holds, `npm test` passes, and `docs/STATUS.md` says what now works. That's a natural point for the owner to commit. The agent leaves the commits to the owner.
- `docs/traceability.md` gives every requirement in the intent and the spec an ID, with the phase that builds it and the tests that prove it. At the end of each phase, set that phase's rows to **Proved** once their tests pass. Rows proved by eye become **Checked** after the person's checks in Phase 10.
- If something in this plan turns out to be wrong, fix the plan as well as the code, so the plan stays true.

## Files that change

These stay as they are:

- `README.md`, `docs/intent.md` and `docs/mockups/`
- `.gitignore`, which already ignores:
  - `*.db`, with its `-wal` and `-shm` files
  - `node_modules/` and `.venv/`
  - Playwright's output

`docs/spec.md` gains a line on migrations and three libraries: Alembic, Downshift and openapi-typescript.

**How the code is laid out.** The code is grouped by business area rather than by kind of file.

- **The CRM** is the first area. It sits in `backend/crm/` and in `frontend/src/features/crm/`, one folder for each part of it.
- **A later area**, such as invoicing for the ERP, arrives as a new folder beside the CRM, with its own tables, migrations, API, pages and texts. Nothing in the CRM has to move.
- **Code that knows nothing about the business** lives in `backend/core/` and `frontend/src/shared/`. It never imports from the business areas.

### Root

| File | What it holds |
|---|---|
| `package.json` | `"private": true`, `"workspaces": ["frontend"]` and `"engines": { "node": ">=24" }`. The scripts are listed below. Dev dependencies: `@playwright/test` and `@axe-core/playwright` |
| `package-lock.json` | npm's lock file |
| `pyproject.toml` | Python `>=3.12,<3.13`, with `[tool.uv] package = false`. Dependencies: `fastapi`, `uvicorn`, `sqlalchemy` 2.x, `alembic`, and `tzdata`, because Windows has no time-zone database of its own. Dev group: `pytest` and `httpx2`, which FastAPI's test client needs (Starlette 1.x deprecates `httpx` for it). pytest settings: `testpaths = ["backend/tests"]` and `pythonpath = ["."]` |
| `uv.lock` | uv's lock file |
| `.python-version` | `3.12` |
| `alembic.ini` | Alembic's settings: `script_location = backend/migrations`. The database URL comes from `backend/core/config.py`, not from this file |
| `scripts/dev.mjs` | The one command. It uses Node's built-in modules only (Phase 1) |
| `playwright.config.ts` | The end-to-end setup (Phase 1) |
| `AGENTS.md` | Adds two short sections. **Commands**: `npm run dev`, `npm run seed`, `npm test` and `npm run api:types`. **Layout**: business code goes in its area's folder, and shared code in `core/` or `shared/` |
| `docs/STATUS.md` | How to run the app and what works, updated at the end of each phase |
| `docs/traceability.md` | Each requirement's ID, the phase that builds it, its proof and its status, updated at the end of each phase |

The scripts in `package.json`:

| Script | Command |
|---|---|
| `dev` | `node scripts/dev.mjs` |
| `dev:hot` | `node scripts/dev.mjs --hot`, Vite's dev server instead of the build (risk 6) |
| `seed` | `uv run --frozen python -m backend.seed` |
| `test` | `npm run test:web && npm run test:api && npm run test:e2e` |
| `test:web` | `npm run test --workspace frontend` |
| `test:api` | `uv run --frozen pytest` |
| `test:e2e` | `playwright test` |
| `api:types` | `uv run --frozen python -m backend.openapi && npm run api:types --workspace frontend`. It writes the API's schema to `frontend/src/shared/api/openapi.json`, then generates the TypeScript types from it |
| `pretest`, `preseed` | `node scripts/dev.mjs --setup-only`, so `npm test` and `npm run seed` also work on a fresh clone |

`&&` works in the shells npm uses: `sh` on Mac and Linux, and `cmd` on Windows.

### Backend (`backend/`)

The backend is a plain Python package, run from the repo root as `uv run uvicorn backend.main:app`.

- Every folder has an `__init__.py`.
- Route handlers are plain functions, not `async`.
- `core/` knows nothing about the CRM. `crm/` uses `core/`, never the other way round.

| File | What it holds |
|---|---|
| `backend/main.py` | Creates the app. On startup, it brings the database up to date with the migrations. It mounts `crm.router` under `/api` and adds the error handlers. It never seeds |
| `backend/openapi.py` | `python -m backend.openapi` writes the app's OpenAPI schema to `frontend/src/shared/api/openapi.json`, without starting a server |
| **`backend/core/`** | |
| `core/config.py` | The database URL comes from `ACCOUNTABLE_DATABASE_URL` when it's set, which is how Postgres will be used later. Otherwise it's SQLite at `ACCOUNTABLE_DB_PATH`. That defaults to `<repo>/data/accountable.db`, worked out from this file's location rather than the current folder, and the folder is created if it's missing. It also reads `ACCOUNTABLE_TIMEZONE` |
| `core/clock.py` | `today()` and `now()`, in `ACCOUNTABLE_TIMEZONE`, an IANA name such as `America/Bogota`. When that isn't set, they use the computer's own zone. This is the only code that reads the clock. Other code calls `clock.today()` through the module, so tests can patch it |
| `core/db.py` | `metadata`, shared by every area, `engine()` and `transaction()`, which wraps `engine.begin()`. It also holds: <ul><li>the SQLite connection settings (Phase 2), applied only when the URL is SQLite</li><li>`AwareDateTime`, a column type that stores ISO 8601 text with the offset on SQLite and `timestamptz` on Postgres</li></ul> |
| `core/migrate.py` | `upgrade(engine)` runs the migrations up to the latest one, through Alembic's Python API |
| `core/errors.py` | `ApiError`, plus the handlers that turn every error into `{ "error": { "code", "fields" } }` |
| `core/text.py` | `fold()` lowercases text and strips accents, using NFKD with the combining marks removed and then `casefold()`. `contains_pattern()` escapes `%`, `_` and `\` for `LIKE` |
| `core/listing.py` | Search, sorting and paging, for any table |
| `core/schemas.py` | The response models every area shares: a page of results, and the error body |
| **`backend/crm/`** | |
| `crm/tables.py` | The CRM's five tables, with their indexes and the check constraint on activities, defined on `core.db.metadata`. They're in one file so their foreign keys, and the migrations that create them, are easy to follow |
| `crm/stages.py` | The stage keys in order, each stage's usual probability, and the set of open stages |
| `crm/rules.py` | Pure functions that never touch the database: expected revenue and its rounding, whether a deal is late, the probability after a stage change, reordering a column, how far a deal reached in the funnel, and whether a follow-up is overdue or upcoming |
| `crm/search.py` | `refresh(conn, organization_ids=, contact_ids=, deal_ids=)` recomputes `search_text` from the joined records |
| `crm/router.py` | Gathers the routers of the CRM's parts into one, which `main.py` mounts |
| `crm/organizations/`, `contacts/`, `deals/`, `activities/`, `pipeline/`, `dashboard/`, `counts/` | Each folder has three files: <ul><li>`router.py`: thin handlers. Each one declares its response model, opens one transaction, calls the service and returns its result. A read opens it with `with db.reading() as conn:` and a change with `with db.transaction() as conn:` (choice 31)</li><li>`service.py`: the reads and writes, with SQLAlchemy Core only</li><li>`schemas.py`: its Pydantic models</li></ul>`deals/service.py` holds `change_stage()`, which both the deal form and the pipeline use. `activities/` also holds `timeline.py` |
| **Migrations and seed** | |
| `backend/migrations/env.py`, `script.py.mako` | Alembic's setup. `env.py` takes the URL from `core/config.py` and imports every area's `tables.py`, so autogenerate sees every table. It uses `render_as_batch=True`, which SQLite needs to change a table |
| `backend/migrations/versions/0001_mvp_schema.py` | The first migration: the MVP's five tables, their indexes and the check constraint |
| `backend/seed/__main__.py` | `python -m backend.seed` brings the database up to date, then replaces all the data. With `--if-missing`, it seeds only a database with no records yet |
| `backend/seed/crm.py` | `seed_crm(conn, today, size="sample" or "large")` |
| **Tests** | |
| `backend/tests/conftest.py` | A new database file in `tmp_path` for each test, brought up to date by the migrations as in the app. Also a `client` fixture, "today" fixed to Thursday 2026-11-26, and small builders: `make_org`, `make_contact`, `make_deal` and `make_activity` |
| `backend/tests/core/`, `backend/tests/crm/`, `test_migrations.py`, `test_openapi.py` | See [Proof](#proof). The test folders follow the code's |

### Frontend (`frontend/`)

React, Vite and TypeScript, styled with CSS Modules and the brand's tokens as CSS variables. Each component has its own `*.module.css` file, and its tests sit beside it as `*.test.ts(x)`. `src/` has three folders:

- **`app/`**: start-up, the routes and the frame around every screen.
- **`shared/`**: code that knows nothing about the business: the UI parts, the table, formatting, the API client, i18n, the styles and the test helpers.
- **`features/crm/`**: the CRM, one folder for each part, matching `backend/crm/`. Each folder holds its pages, components, queries and texts. `features/crm/common/` holds what several parts of the CRM use.

`shared/` never imports from `features/`. One feature uses another only through that feature's `index.ts`. The checks added on Day 4 can enforce both rules.

| File | What it holds |
|---|---|
| `frontend/package.json` | The libraries listed under "Libraries" in the spec. Dev dependencies: `vite`, `@vitejs/plugin-react`, `typescript`, `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`, `@types/react`, `@types/react-dom` and `openapi-typescript`. Scripts: <ul><li>`dev`: `vite`</li><li>`build`: `tsc -b && vite build`</li><li>`test`: `tsc -b && vitest run`, so type errors fail the tests</li><li>`api:types`: `openapi-typescript src/shared/api/openapi.json -o src/shared/api/schema.d.ts`</li></ul> |
| `index.html` | `<html lang="en">` and the root element |
| `vite.config.ts` | The ports and proxy (Phase 1), plus `optimizeDeps.include` and `server.warmup` (see Risks). The `@/` alias points to `src/`. Vitest runs in `jsdom` with `src/shared/test/setup.ts` and `TZ=America/New_York` |
| `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json` | Strict TypeScript, with the `@/` alias |
| `src/main.tsx` | Loads the styles and i18n, then renders `app/App.tsx` |
| `src/app/App.tsx`, `providers.tsx` | The routes: `/`, `/pipeline`, `/organizations`, `/organizations/:id`, `/contacts`, `/contacts/:id`, `/deals`, `/deals/:id`, and `*` for "Page not found". The providers are the TanStack Query client, the router and the message area |
| `src/app/frame/` | `AppShell`, `SideMenu`, `LanguageSwitcher` and `SkipLink` |
| `src/app/i18n.ts` | Loads every feature's namespace at start-up. Vitest's `setupFiles` loads it too |
| `src/app/NotFound.tsx` | Re-exports `shared/ui/NotFound`, "Page not found" with a link to the dashboard. The view lives in `shared/ui` because the record pages show it for an id that doesn't exist, and features can't import from `app/` |
| `src/shared/styles/tokens.css` | Every color, badge pair, radius, shadow, space and font from the spec's Design section, as CSS variables named by their use, such as `--surface-page`, `--text-muted`, `--stage-proposal` and `--chart-won`. It's the only place in the app where a color value is written, so dark mode will be a second set of values for the same names |
| `src/shared/styles/global.css` | `@fontsource` imports for the weights in use, base text, the focus ring, tabular figures and `prefers-reduced-motion` |
| `src/shared/styles/tokens.ts` | `useTokens()` reads the variables from the page, so Recharts and the SVG pictures take their colors from `tokens.css` too |
| `src/shared/ui/` | `Button`, `IconButton`, `Tooltip`, `Badge`, `Panel`, `Dialog`, `ConfirmDialog`, `FormDialog` (a form in a dialog that asks "Discard changes?"), `Messages` (Radix Toast), `Field`, `TextInput`, `Select`, `DateField`, `RecordPicker`, `ToggleGroup`, `Checkbox`, `PageHeader` and `NotFound` |
| `src/shared/table/` | `DataTable` (TanStack Table, with sorting and paging done by the server), `SearchBox`, `Pagination` and `EmptyState` |
| `src/shared/lib/` | `format.ts` (money in full and in short, numbers, percentages, dates, relative days and follow-up distances, in `en-US` or `es-419`), `dates.ts` (reads `YYYY-MM-DD` as a local date, never with `new Date(text)`, and reads typed dates in the current language), `useUrlState.ts`, `useDocumentTitle.ts`, `pageReady.ts` (the `data-ready` mark on `main` that the e2e tests wait for) and `forms.ts` (zod helpers for dates and whole numbers, and the server's field errors shown under their fields) |
| `src/shared/api/client.ts`, `queryClient.ts` | `client.ts` is a `fetch` wrapper that turns the error JSON into an `ApiError` with its code and fields. `queryClient.ts` sets up TanStack Query so that every query is refreshed after any change |
| `src/shared/api/openapi.json`, `schema.d.ts` | The API's schema, written by `npm run api:types`, and the TypeScript types generated from it. Both are generated rather than edited by hand, and both are kept in git |
| `src/shared/i18n/index.ts`, `en/common.json`, `es/common.json` | `react-i18next`, with a `common` namespace for the frame plus one namespace for each feature folder, all loaded at start-up. It also handles the stored choice, the `lang` attribute (`en` or `es-419`), and a strict mode that throws on a missing key |
| `src/shared/test/setup.ts`, `mockApi.ts`, `render.tsx`, `Closable.tsx` | jest-dom, stubs for `ResizeObserver` and `matchMedia`, strict i18n, a small `fetch` stub that answers by method and path, a `render` with every provider, and a wrapper that closes a dialog the way a page does |
| `src/features/crm/common/` | Used by several parts of the CRM: <ul><li>`stages.ts`: stage keys, their token names and their usual probabilities, matching `backend/crm/stages.py`</li><li>`StageBadge`, `StatusBadge` and `LateBadge`</li><li>`ConfirmDelete` and `deleteMessage.ts`</li><li>`initials.ts`</li><li>`records.ts` (query keys, paths and the pickers' options), `RecordTable` and `useListState` (the search box, table, pages and empty states the three tables share), `cells.tsx`, `Details`, `DealsTable`</li><li>`useCounts` (the side menu's counts, which the page headers use too) and `useDealNotice` (the messages after a deal is saved or moved)</li></ul> Its namespace is `crm` |
| `src/features/crm/dashboard/` | `DashboardPage`, `DashboardHeader`, `greeting.ts` and `summary.ts`; `Tile` and `DashboardTiles`, with the four pictures; `ChartPanel` (with the **Table** button, `ChartTable` and `Legend`), `RevenuePanel`, `FunnelPanel`, `WonLostPanel` and `OpenPipelinePanel`, with their sums in `chartMath.ts`; `FollowUps` and `RecentActivity`; `queries.ts`, and `testDashboard.ts` for the component tests |
| `src/features/crm/pipeline/` | `PipelinePage`, `Board`, `Column`, `Card`, `CardOverlay`, `MoveMenu`, `announcements.ts`, `pipelineMath.ts` (moving a card in the board data and working out the totals again, for the optimistic update) and `useMoveDeal.ts` |
| `src/features/crm/organizations/`, `contacts/`, `deals/` | Each has its table page, its record page and its form, with the form's zod schema |
| `src/features/crm/activities/` | `ActivityForm` (the inline **Log activity** form and the edit dialog) and `Timeline` (the panel, with its entries), which the contact and deal pages and the dashboard use |

Every feature folder also has:

- `queries.ts`, its query and mutation hooks, typed from `schema.d.ts`
- `i18n/en.json` and `i18n/es.json`, its namespace
- `index.ts`, which says what other features may use

### End-to-end tests (`e2e/`)

| File | What it holds |
|---|---|
| `playwright.config.ts` (root) | `testDir: "e2e"`, one worker, no retries. `use` sets `channel: "chrome"`, `baseURL: "http://localhost:5273"`, a 1440 × 900 viewport, and `trace: "retain-on-failure"`. Two `webServer` entries are listed below. `reuseExistingServer` is false |
| `e2e/paths.ts` | The test database's fixed path, `<OS temp folder>/accountable-e2e/accountable.db`, so the config, the workers and the seeding all use the same file |
| `e2e/fixtures.ts` | Extends `test` (see "Shared by every test" under Proof) |
| `e2e/helpers/app.ts` | Starts `scripts/dev.mjs --no-open` on ports of its own (8101 and 5274) with a database of its own, waits until it answers, and stops its whole process tree. Used by the restart test |
| `e2e/helpers/drag.ts` | Drags a card with `page.mouse` in small steps, which dnd-kit needs |
| `e2e/helpers/untranslated.ts` | Collects the visible interface text on a screen, leaving out record data (see Proof) |
| `e2e/helpers/axe.ts`, `routes.ts`, `api.ts` | The axe check and the page structure check; every screen with its titles and the `data-ready` mark; reading the API from a test, and numbers and dates written the app's way |
| `e2e/tsconfig.json` | TypeScript settings for the e2e folder |
| `e2e/*.spec.ts` | See [Proof](#proof) |

The two `webServer` entries:

- **The API**, on port 8100: `uv run --frozen python -m backend.seed && uv run --frozen uvicorn backend.main:app --host 127.0.0.1 --port 8100`. `ACCOUNTABLE_DB_PATH` is set from `e2e/paths.ts`, and it waits on `/api/counts`.
- **The web server**, on port 5273: `npm run serve --workspace frontend`, which builds the frontend and serves it with `vite preview`, as `npm run dev` does (risk 6). It gets `ACCOUNTABLE_WEB_PORT=5273`, `ACCOUNTABLE_API_PORT=8100`, `VITE_STRICT_I18N=1`, and a cache and build folder of its own in the tests' temporary folder.

## Order of work

Ten phases: first the skeleton, then the backend, then the frontend screen by screen, and finally the checks that cover every screen.

### Phase 1: The skeleton and the one command

1. Write the root `package.json`, `pyproject.toml`, `alembic.ini` and `.python-version` by hand, then run `uv lock`.
2. Write the frontend's Vite, React and TypeScript files by hand, rather than with the interactive `npm create`. Set up the `app/`, `shared/` and `features/crm/` folders from the start. In `vite.config.ts`:
   - the port comes from `ACCOUNTABLE_WEB_PORT` (default 5173), with `strictPort: true`
   - `/api` is forwarded to `http://127.0.0.1:${ACCOUNTABLE_API_PORT || 8000}`. The address is `127.0.0.1`, not `localhost` (see Risks)
3. Write the backend's skeleton:
   - `core/config.py`, `core/clock.py`, `core/errors.py` and `core/migrate.py`
   - `core/db.py`, with its connection settings
   - `migrations/env.py`, which has no migrations yet
   - `main.py`, and `crm/counts/` with `GET /api/counts`, which answers zeros until Phase 2 adds the tables
   - `seed/__main__.py`, which only brings the database up to date for now and already accepts `--if-missing`
4. Set up the generated types:
   - `backend/openapi.py` and `npm run api:types`, which produce the first `openapi.json` and `schema.d.ts`
   - `test_openapi.py` and `schema.test.ts`, so a change to the API that isn't followed by `npm run api:types` fails the tests from the first day
5. Write `scripts/dev.mjs`, which:
   - checks that Node is version 24 or later and that `uv` is on the PATH, and says in plain words how to install whichever is missing
   - runs `npm install` if `node_modules` is missing, with `shell: true` on Windows, where `npm` is `npm.cmd`
   - runs `uv sync --frozen`, then `uv run --frozen python -m backend.seed --if-missing`
   - stops at this point when given `--setup-only`
   - checks that both ports are free, and names the program to close if one isn't
   - builds the frontend with `vite build`, unless given `--hot` (risk 6)
   - starts the API with `uv run --frozen uvicorn backend.main:app --host 127.0.0.1 --port 8000`, and Vite as `node <path to vite>/bin/vite.js preview`, or without `preview` when given `--hot`, with `frontend/` as its folder. The path comes from `createRequire`. Running Vite without `npm run` means no `cmd` asks "Terminate batch job (Y/N)?" on Ctrl+C
   - puts `[api]` or `[web]` in front of each server's output
   - waits until `/api/counts` answers through Vite, then opens `http://localhost:5173` (`start` on Windows, `open` on Mac, `xdg-open` on Linux), unless given `--no-open`
   - stops both servers on Ctrl+C, on SIGTERM, or when either server stops. On Windows it runs `taskkill /pid <pid> /T /F`. Elsewhere it starts each server with `detached: true` and stops its process group
   - reads `ACCOUNTABLE_API_PORT`, `ACCOUNTABLE_WEB_PORT`, `ACCOUNTABLE_DB_PATH` and `ACCOUNTABLE_VITE_OUT_DIR`, so the restart test can run it on its own ports, database and build folder
6. Write `playwright.config.ts`, `e2e/paths.ts`, `e2e/fixtures.ts` and `e2e/smoke.spec.ts`.
7. Add one Vitest test and one pytest test, so `npm test` runs all three kinds.

**Done when:**

- With `node_modules`, `.venv` and `data/` deleted, `npm run dev` on this Windows machine:
  - installs everything
  - creates the database
  - opens the app in the browser
  - leaves no process behind after Ctrl+C, so ports 8000 and 5173 are free again
- Run again with the network off, `npm run dev` starts the same way.
- `npm test` passes.
- A test made to fail on purpose in Vitest, in pytest and in Playwright, one at a time, makes `npm test` stop with an error each time. The three are removed afterwards.
- `npm run api:types` writes both generated files. If the counts response changes and `npm run api:types` isn't run again, `npm test` fails.

### Phase 2: Database, rules and sample data

1. In `crm/tables.py`, define all five tables from the spec's Data model. Each table has its `ON DELETE` rules, and activities have their check constraint. Every index in the spec is there too. Dates use `Date` and times use `AwareDateTime`.
2. Write the first migration with `alembic revision --autogenerate -m "mvp schema"`, saved as `versions/0001_mvp_schema.py`. Check it by hand against the spec's Data model, since autogenerate can miss things.
3. In `core/db.py`, each new SQLite connection gets:
   - `PRAGMA foreign_keys = ON`, `PRAGMA journal_mode = WAL` and `PRAGMA busy_timeout = 5000`
   - SQLAlchemy's recipe for transactions with pysqlite. The `connect` event sets the connection's `isolation_level` to `None`, and the `begin` event sends `BEGIN IMMEDIATE`, or a plain `BEGIN` for a connection opened by `db.reading()`. With it, every action is all or nothing, including a migration that changes a table, and two changes at the same moment wait for each other instead of failing (choice 31).
4. Write `crm/stages.py`, `crm/rules.py` and `core/text.py`.
5. Write `crm/search.py`.
6. Write the seed in `seed/__main__.py` and `seed/crm.py`:
   - It uses `random.Random(42)`, so it always produces the same records, and every date is relative to `clock.today()`.
   - The sample set follows "Sample data" in the spec. The large set has 1,000 contacts, 300 deals and about 2,000 activities, and only the speed tests use it.
   - It brings the database up to date, deletes every row (children before parents) and inserts the data, all in one transaction. It never changes the schema, and it can run while the app is running.
   - Each deal's stage changes walk forward from its `created_at`, sometimes skipping a stage, and all of them are in the past. A won or lost deal's close date is the day of its last move.
   - Every one of the last 12 months has revenue won, and most have a deal lost.
   - Positions in each column run 0, 1, 2 and so on, by close date.
   - Every record gets its `search_text`.

**Done when:**

- `test_config`, `test_clock`, `test_schema`, `test_migrations`, `test_rules`, `test_text` and `test_seed` pass.
- `npm run seed` works while `npm run dev` is running, and `/api/counts` shows the new data straight away.

### Phase 3: The records API

1. Write `core/errors.py`, `core/schemas.py` and each part's `schemas.py`. Every route declares its response model, so the OpenAPI schema, and with it the frontend's types, covers every response. The error handlers work like this:
   - **Field codes**: `required`, `too_long`, `invalid_email`, `invalid_url` (a website that isn't an http or https address), `out_of_range`, `invalid_choice`, and `not_found` for a linked record that doesn't exist.
   - **A request for another host name** is a 400 with `invalid_host` (choice 32).
   - **Pydantic's own errors** become a 422 with `{ "error": { "code": "validation", "fields": { ... } } }`.
   - **A missing record** is a 404 with `not_found`.
   - **Anything unexpected** is a 500 with `server_error`. It is logged, with no details in the response.
2. Write `core/listing.py`:
   - search through `search_text LIKE`
   - only each table's own sort keys, then `id` to break ties
   - `lower()` for text, which works the same on SQLite and Postgres
   - empty values last in both directions
   - stage sorted in stage order, not alphabetically
   - a page number clamped between the first and last pages
3. Build list, create, get, update, delete and options for organizations, contacts and deals, plus `GET /api/organizations/industries`. The options match on the record's name only, not on the rest of its `search_text` (choice 33). Declare `/options` and `/industries` before `/{id}`, or FastAPI reads them as an id.
4. In `crm/deals/service.py`, write `change_stage(conn, deal, new_stage, probability_sent, index)` with the four steps under "Changing a deal's stage" in the spec. Creating and updating a deal both go through it.
5. Call `search.refresh()` on every save, and on the linked changes listed under [Choices made in this plan](#choices-made-in-this-plan).
6. Write the delete rules. Deleting a deal renumbers the column it was in.
7. Run `npm run api:types`, so the frontend's types include the new endpoints. Phases 4 and 5 do the same.

**Done when:** `test_organizations`, `test_contacts`, `test_deals`, `test_listing`, `test_search`, `test_stage_rules` and `test_errors` pass.

### Phase 4: Activities, timelines, the pipeline and the counts

1. Activities: create, update and delete.
   - Exactly one of `contact_id` and `deal_id` must be set, or the response is a field error.
   - The description is required, up to 5,000 characters.
   - Clearing the follow-up date also sets `done` to false.
2. Timelines for contacts and deals, following decision 9. Entries are sorted newest first:
   - by day: an activity's `occurred_on`, or the date of a stage change's `changed_at`
   - then by time: an activity's `created_at`, or a stage change's `changed_at`

   Each response includes `today`, so the frontend can show relative dates without reading its own clock.
3. `GET /api/pipeline`, and `POST /api/deals/{id}/move` with `{ stage, index }`:
   - Index is clamped to the column's length.
   - A move within a column only reorders, so it adds no entry and keeps the probability.
   - A move to another column goes through `change_stage()`.
   - The response is the new board plus a `notice`.
4. `GET /api/counts`.

**Done when:** `test_activities`, `test_timeline`, `test_pipeline` and `test_counts` pass.

### Phase 5: The dashboard API and speed

1. Write `crm/dashboard/service.py`, which builds everything the dashboard shows in one response:
   - `today`, and the summary line's figures
   - the open totals, overall and by stage
   - this month's and last month's revenue and deals won
   - the 12-month totals and the win rate
   - the 12 months: revenue won, deals won and deals lost
   - the funnel (decision 8)
   - the overdue and upcoming follow-ups, each with its record and that record's organization
   - the 10 newest timeline entries
2. Write `test_dashboard.py` against a small hand-built data set, with every expected figure worked out by hand in the test.
3. Build the large data set once per test session, and write `test_speed.py`.

**Done when:** `test_dashboard` and `test_speed` pass, and the dashboard response for the sample data has no empty month.

### Phase 6: The frontend's frame

1. Write the styles in `shared/styles/`:
   - `tokens.css`, with each token named by its use
   - `global.css`
   - `tokens.ts`, with `useTokens()`
   - the fonts from `@fontsource`: Instrument Sans 400, 500, 600 and 700, Instrument Serif 400 italic, and JetBrains Mono 500 and 600
2. Set up i18n with the `common` namespace for the frame, in both languages, and write the language files' test. Each feature adds its own namespace in its phase.
3. Write `shared/lib/format.ts` and `dates.ts`, with their tests.
4. Write `shared/api/client.ts` and `queryClient.ts`, typed from `schema.d.ts`.
5. Build the frame in `app/`:
   - the routes and pages, which hold only their headers for now
   - `AppShell` and `SideMenu`: the two groups, the counts, and shrinking to icons, with the choice kept in `localStorage` under `accountable.menu`
   - `LanguageSwitcher`, with the choice kept under `accountable.lang`
   - `PageHeader`, `SkipLink`, the document titles and `NotFound`
6. Build the UI parts in `shared/ui/`:
   - Radix for the dialogs, menus, Select, toggles, tooltips and messages
   - the focus ring on light panels and on the dark side menu
   - motion switched off when the system asks for reduced motion

**Done when:**

- The Vitest tests for formatting, dates, stages, colors, i18n, `SideMenu` and `LanguageSwitcher` pass.
- An end-to-end test finds the frame on every route, sees the language switch survive a refresh, and finds no axe violations on the frame in either language.

### Phase 7: Tables, forms, record pages and timelines

1. Build `DataTable`, `SearchBox` (250 ms after typing stops), `Pagination`, `EmptyState` and `useUrlState`. Previous data stays on screen while the next page loads, so rows don't flicker.
2. Build the Organizations, Contacts and Deals pages:
   - the columns from the spec
   - the status filter on Contacts, with its counts
   - "Late" badges in Deals
   - Edit and Delete on each row, with accessible names such as "Edit Ana Ruiz"
3. Build the forms:
   - `RecordPicker`: a Downshift combobox that reads `/api/{kind}/options`, with a "None" choice to clear it
   - `DateField`: a text input with a calendar button that opens `react-day-picker` in a Radix Popover, using the `date-fns` locale for the current language
   - zod rules that match the backend's
   - required fields marked "required" in words as well as with an asterisk
   - the organization form adds `https://` to a website that lacks it, and suggests the industries from `/api/organizations/industries`
   - server field errors shown under their fields
   - "Discard changes?" before closing a form that has changes
   - after a deal is saved, the messages from its `notice`, as on the pipeline (step 8 of Phase 8)
4. Build `ConfirmDelete`, with the sentences from `deleteMessage.ts` and the counts from the record's detail.
5. Build the three record pages, the timeline and the inline **Log activity** form. An id that doesn't exist shows "Page not found". Each page has:
   - editing and deleting activities
   - the Done checkbox on follow-ups
   - a short message after each save or delete
6. Put `translate="no"` on every element that shows record data: names, organizations, descriptions, emails, websites and notes.

**Done when:**

- The component tests for the tables, forms, timeline and delete confirmation pass.
- `e2e/records.spec.ts` and `e2e/timeline.spec.ts` pass, apart from their dashboard checks, which come in Phase 9.

### Phase 8: The pipeline

1. `Board` uses one `DndContext` with a pointer sensor that starts a drag only after 5 px, so a click still opens the deal. Collision detection follows dnd-kit's multiple-containers example: `pointerWithin`, then `rectIntersection`.

   The keyboard moves are handled on the board data with `pipelineMath`, which is the fallback in [Risks](#risks), item 1, taken from the start: Space or Enter picks the card up, the arrows move it in a preview of the board, Space or Enter drops it and Escape puts it back. That way the moves don't depend on the layout of six scrolling columns, and the Vitest tests can try them, since jsdom has no layout. dnd-kit's own live region is kept quiet, and the board announces each step in its own.
2. Each `Column` has its own `SortableContext`, and an empty column is a drop target too:
   - The board scrolls sideways, and each column's cards scroll on their own.
   - Columns share the width equally and are never narrower than 200 px (decision 14).
3. `Card` follows the spec. While a card is dragged:
   - its place shows as the drop slot
   - `CardOverlay` shows the card tilted 2°, with the deeper shadow
4. The card is the drag handle and is focusable. The deal's name inside it is a link, and the **Move** button comes after it. That gives three Tab stops per card (see [Choices made in this plan](#choices-made-in-this-plan)). The card is an `article` with `aria-roledescription` "deal card", named by its parts. dnd-kit's usual `role="button"` would put a link and a button inside a button, which axe forbids.
5. Write `useMoveDeal`:
   - **Before the request** (`onMutate`), it applies `pipelineMath` to the cached board, so the cards and every total change at once. TanStack Query hands the new board to the page a moment later, so `Board` keeps showing its preview until the cached board has changed, and the card never jumps back.
   - **When the response arrives**, the server's board replaces the cached one.
   - **If the request fails**, it puts the old board back and shows a message explaining why.
6. Write `announcements.ts`, in both languages: picking up, moving over, dropping and cancelling, for example "Picked up Q3 Renewal. Column Proposal, position 2 of 5".
7. Build `MoveMenu`, a Radix DropdownMenu opened by its button or by M:
   - "Move to stage…", a submenu with the five other stages, each moving the card to the top of that column
   - "Move up" and "Move down", disabled at the ends of the column
8. Add the **+** button on each column and the **New deal** button in the header. Show the messages from the move's `notice`:
   - "<contact> is now a customer" when a deal is won
   - **Set close date to today** when a deal moves to Won or Lost and its close date isn't today (decision 7)

**Done when:**

- `pipelineMath`, `Card`, `Column` and `MoveMenu` tests pass. The Move menu's tests are in `Card.test.tsx`, with the keyboard moves.
- `e2e/pipeline.spec.ts` passes, and so do the pipeline parts of `e2e/keyboard.spec.ts`.

### Phase 9: The dashboard

1. Build the header: the greeting, the title with today's date, the summary line with the overdue part in dark Raspberry (through `<Trans>`), and **New deal**.
2. Build the four tiles, with the full amount in each tooltip and accessible name. Their small pictures are plain HTML and SVG with `aria-hidden`, and stay empty when there's nothing to show.
3. Build the charts with Recharts 3:
   - **Revenue won**: an `AreaChart` with a `monotone` line and a flat 12% fill, both colored from the tokens through `useTokens()`, like every chart and picture. A `ReferenceArea` shows the current month's "so far" band, and a custom label shows the best month as a Midnight pill.
   - **The funnel**: a `FunnelChart` whose `Funnel` has a custom `shape` that draws each band with its stage, value and number of deals beside it. A `LabelList` can't line the words up beside bands of different widths. The funnel takes 46% of the width, as in the mockup, and narrows to as little as 30% when the words need the room, as in Spanish at 1280 px.
   - **Deals won and lost**: a `BarChart` with `stackOffset="sign"`, with lost deals as negative values. A `LabelList` with its own `content` writes the plain number above a won bar and below a lost one, since Recharts' own positions put a negative bar's number inside it. A `ReferenceLine` marks zero.
   - **Open pipeline by stage**: plain HTML. When a stage's words don't fit under its part of the bar, they switch to four equal columns (see [Choices made in this plan](#choices-made-in-this-plan), 15).
4. Give every chart a `ChartPanel` with a **Table** button, which has `aria-pressed`.
5. Build `FollowUps`, with the date blocks, the distance in days and the Done checkbox, and `RecentActivity`, which reuses the timeline's `TimelineEntries` with no owner: each entry names its contact or deal, without the edit and delete buttons or the follow-up checkbox. Ticking Done hides the follow-up at once and moves the focus to the next one. If the save fails, the follow-up comes back with a message, from the mutation's own `onError` (choice 28).
6. Clicking a stage in the open pipeline opens `/pipeline?stage=<key>`, which scrolls that column into view.
7. Take screenshots of the dashboard and the pipeline at 1440 × 900, and compare them with `docs/mockups/mockup-c-bold.png` by eye. Fix what differs, unless the spec's text says otherwise.

**Done when:**

- The tests for the greeting, summary line, tiles, `ChartPanel`, `FollowUps` and `OpenPipelinePanel` pass.
- `e2e/dashboard.spec.ts` passes.
- The screenshots match mockup C in layout, colors and type.

### Phase 10: Checks across every screen, and the walk-through

1. Write `e2e/a11y.spec.ts`, `language.spec.ts`, `speed.spec.ts`, `restart.spec.ts`, `start.spec.ts` and `screens.spec.ts`, and fix everything they find.
2. Run `npm test` from a fresh clone, and on a second run with the network off.
3. Look at every screenshot from `screens.spec.ts`, in both languages, at 1440 and 1280 px wide.
4. Update `docs/STATUS.md`:
   - how to install the prerequisites (Node 24 or later, uv, and Chrome for the tests)
   - the three commands
   - what's done
5. Add the Commands and Layout sections to `AGENTS.md`.
6. A person uses the app end to end, as described under "Checks by a person" in Proof. That's success criterion 11.

**Done when:**

- `npm test` passes in full.
- The walk-through finds nothing left to fix.
- `docs/STATUS.md` says how to run the app.
- Every row in `docs/traceability.md` is Proved or Checked.

## Risks

The riskiest step is Phase 8, drag and drop with the keyboard working as well as the mouse. The second riskiest is Phase 1, the one command on Windows. Both are done early in their part of the work, so problems show up while there's room to change course.

1. **Drag and drop across six scrolling columns.** dnd-kit's multiple-containers set-up has moving parts: collision detection, columns that scroll on their own, an empty column as a drop target, telling a click from a drag, and arrow keys between columns.
   - **Mitigation:**
     - Follow dnd-kit's multiple-containers example closely.
     - Keep the board data and its totals in `pipelineMath`, which has unit tests.
     - Test the real drags and keyboard moves end to end, since jsdom has no layout.
   - **Fallback:** if dnd-kit's keyboard sensor misbehaves in the scrolling columns, handle Space, the arrows and Escape directly on the board data with `pipelineMath`. Keep the same keys and announcements, and keep dnd-kit for the mouse.
2. **The one command on Windows.**
   - **Spawning npm:** `npm` is `npm.cmd`, which Node won't spawn without a shell.
   - **Stopping the servers:** stopping a parent process doesn't stop its children.
   - **Ctrl+C:** it makes `cmd` ask "Terminate batch job?".
   - **IPv6:** Node resolves `localhost` to `::1` first, while uvicorn listens on `127.0.0.1`.
   - **Mitigation:**
     - Spawn npm with a shell, and start Vite with `node` directly.
     - Stop the servers with `taskkill /T`.
     - Point the proxy at `127.0.0.1`.
     - Phase 1 isn't done until it's been tried on this Windows machine, and the restart test runs the command on every `npm test`.
3. **Dates and time zones.**
   - `new Date("2026-11-01")` is read as UTC. West of Greenwich, that shows as 31 October.
   - Months are bucketed by close date.
   - Daylight saving changes the offset during the year.
   - **Mitigation:**
     - `dates.ts` reads dates as local dates.
     - Vitest runs with `TZ=America/New_York`, so a date read as UTC fails a test.
     - The backend alone decides "today", and sends it to the frontend.
     - End-to-end tests read figures from the API instead of fixing dates in the tests.
4. **Search text going stale.** A contact's `search_text` holds its organization's name, and a deal's holds its organization's and main contact's names. Renaming or deleting one of those leaves the old name behind.
   - **Mitigation:** `search.refresh()` runs in the same transaction for each case listed under [Choices made in this plan](#choices-made-in-this-plan), and `test_search.py` checks each of them.
5. **SQLite transactions, and seeding while the app runs.**
   - By default, Python's `sqlite3` doesn't open a transaction before `CREATE` or `DROP`, so a failed migration could leave a table half changed.
   - The seed also writes while the server reads.
   - **Mitigation:**
     - The `BEGIN` recipe in `core/db.py`.
     - Only migrations change the schema. The seed deletes and inserts rows, and never drops a table.
     - WAL mode and a 5-second busy timeout.
     - A test that runs the seed while another connection is open.
     - The seed never deletes the file, because Windows won't delete a file that's open.
6. **Speed on Vite's development server.** The app runs on Vite's dev server, which sends each module separately.
   - **First load:** the first visit after a start can take more than a second.
   - **Reloads mid-session:** Vite reloads the page when it finds a new dependency, which would also break end-to-end tests at random.
   - **Mitigation:**
     - `optimizeDeps.include` lists every library up front.
     - `server.warmup` prepares the pages.
     - The speed test visits each screen once before it measures.
   - **Fallback:** if screens still take more than a second, `npm run dev` builds the frontend and serves the built files instead. That changes the spec's Commands section, so ask the owner first.
   - **Outcome:** they did, 1.3 to 2.3 s after a refresh with some 227 modules. The owner chose the fallback on 2026-11-27. `npm run dev` builds in about two seconds and serves the build with `vite preview`, and the screens take 0.1 to 0.35 s. `npm run dev:hot` keeps the dev server for working on the code. The Playwright tests serve a build too, in a folder of their own, so they measure what the owner gets.
7. **The move rules exist in two places.** `pipelineMath` copies the backend's rules for the optimistic update.
   - **Mitigation:** the server's board always replaces the copy, so a mismatch can only cause a flicker. Both sides are tested on the same cases: within a column, across columns, to an empty column, to the end, and into Won and Lost.
8. **Formatting differs between Node and Chrome.** `Intl` can put a non-breaking space in `USD 12,500` and `USD 1.3 M`, and ICU versions differ.
   - **Mitigation:**
     - Tests turn non-breaking spaces into plain ones before comparing.
     - The end-to-end tests check the money format in Chrome itself.
9. **Translations left out.** Spanish has a third plural form, `many`, which i18next asks for with large counts.
   - **Mitigation:**
     - In tests, a missing key throws, and in the end-to-end runs it shows as a console error.
     - `es.json` has `_many` wherever it has `_other`, and the key test allows that.
     - The untranslated-text check compares every screen in both languages.
10. **Contrast and library defaults.** Recharts, Radix and react-day-picker come with colors and focus styles of their own.
    - **Mitigation:**
      - Every color comes from `tokens.css`, and `colors.test` fails on a color written anywhere else.
      - axe runs on every screen, in both languages, from Phase 6 on.
      - Charts are checked early in Phase 9, before their styling is finished.
11. **Charts in tests and on the keyboard.**
    - In jsdom, Recharts draws nothing at zero width.
    - Its keyboard tooltips (`accessibilityLayer`) cover bar and line charts, but not the funnel. In Recharts 3.11 the funnel's tooltip follows the arrow keys too, as `dashboard.spec` checks.
    - **Mitigation:**
      - Component tests check the table views rather than the drawing.
      - The funnel's figures are written beside each band, and its table view gives the same figures to the keyboard.
12. **Flaky end-to-end tests.** Tests share one database, drags need small steps, and dates move with the real clock.
    - **Mitigation:**
      - One worker, and the sample data reseeded before every test.
      - The drag helper moves in steps.
      - Tests wait for content, never for a fixed time.
      - Figures come from the API.
13. **Working offline.** A font or a library could load something from the internet without anyone noticing.
    - **Mitigation:**
      - Fonts come from `@fontsource`.
      - The end-to-end fixture fails any test that makes a request outside `localhost`.
      - Phase 1 and Phase 10 each include a run with the network off.
14. **The owner's data.**
    - **Mitigation:**
      - Tests never touch `data/accountable.db`, because every test run sets `ACCOUNTABLE_DB_PATH`.
      - The servers listen on `127.0.0.1` only, so nothing is reachable from other computers.
15. **Scope creep.**
    - **Mitigation:** anything on the intent's "Not in the MVP" list stays out, however small it looks. That includes dark mode, a phone layout and exports.
16. **Mac and Linux go untried.** The intent asks for one command that works on Mac, Linux and Windows, but this plan is carried out on Windows.
    - **Mitigation:**
      - `scripts/dev.mjs` keeps everything that differs by system in one place, and builds paths with `path` and `os`.
      - Linux gets tried when the course adds CI on Day 4, on GitHub's Ubuntu runner.
      - Mac stays untried until someone runs it on one, and `docs/STATUS.md` says so.
17. **Migrations on SQLite.**
    - SQLite can change little of a table in place.
    - Autogenerate can miss things.
    - A careless migration can lose data.
    - **Mitigation:**
      - Alembic's batch mode, through `render_as_batch=True`.
      - Every migration is read by hand.
      - `test_migrations` checks that the migrated schema matches `tables.py`.
      - From the second migration on, each one also gets a test that runs it on a database full of sample data and checks that nothing is lost.
18. **Postgres goes untried.** The code is meant to move to Supabase, but nothing runs on Postgres until that intent.
    - **Mitigation:**
      - Everything specific to SQLite is in `core/db.py`.
      - The column types and sorting work on both databases.
      - The move to Supabase will have its own intent, with the tests run on Postgres.

### Choices made in this plan

The spec leaves these open. This plan settles them as follows, and the tests check them.

1. **Probability on a stage change in the deal form.**
   - The update keeps a probability that's sent with it and differs from the one the deal already has.
   - Otherwise, it uses the new stage's usual probability.
   - The form fills in the new stage's probability when a stage is picked, so a figure the user types afterwards is kept.
2. **"Move to stage…"** in the Move menu puts the card at the top of the column, as a stage change in the form does.
3. **The funnel and a Lost deal with no open stage in its history.** It counts as having reached New, since every deal starts there.
4. **Small additions to the API:**
   - `GET /api/organizations/industries`, a list of the industries in use, for the form's suggestions
   - `status_counts` in the contacts list. The counts follow the search box, but not the status filter
   - each contact option includes its organization's `id` and name, so the deal form can fill in the organization
   - creating a deal, updating one and moving one all return a `notice`: `{ became_customer: { id, name } | null, offer_close_today, today }`. Create and update answer `{ deal, notice }`. **Set close date to today** sends back that `today`
   - `today` is included in the dashboard, pipeline, timeline and deal responses
5. **When search text is refreshed:**
   - saving the record itself
   - renaming an organization, which refreshes its contacts and deals
   - renaming a contact, which refreshes the deals where it's the main contact
   - deleting an organization, which refreshes its former contacts and deals
   - deleting a contact, which refreshes its former deals
6. **Sorting text.** Text is sorted by `lower()`, which ignores case for unaccented letters only, on SQLite as on Postgres. A name that starts with an accented letter, such as "Álvaro", sorts after Z.
7. **Rounding expected revenue.** Each figure on screen is worked out from the sum of value × probability, then rounded once, with halves going up. The column figures can therefore add up to $1 more or less than the board's total.
8. **Record data is marked `translate="no"`.** It tells the untranslated-text check what to skip, and stops a browser's translator from changing records.
9. **Initials** are the first letters of the first and last words of the contact's name, or one letter for a single word.
10. **Three Tab stops per card:** the card, its name link and its **Move** button. Enter on the card itself picks it up, so the link is the way to open the deal from the keyboard.
11. **Follow-up lists aren't capped.** Every overdue follow-up is listed, and every one due in the next 7 days.
12. **Who seeds a new database.** `scripts/dev.mjs` seeds one, as the spec says. The API creates the tables if they're missing, but never seeds.
13. **Downshift for the searchable pickers,** now in the spec's list of libraries. Radix has no combobox, and Downshift follows the WAI-ARIA combobox pattern.
14. **A record id that doesn't exist**, such as `/deals/9999`, shows the same "Page not found" screen as an unknown address.
15. **When the open pipeline's words switch to four columns.** They switch when a stage's words, measured on one line, are wider than its part of the bar. A share alone wasn't enough: with the sample data, Negotiation's part is 19% of the bar, and "Negotiation · 10" still doesn't fit under it. The words are measured in an out-of-sight copy, so the measure doesn't depend on the layout it chooses. In jsdom nothing has a width, so the rule falls back to the shares there: four columns when any part is under 15% of the bar. In equal columns a long name may wrap, and the figures line up along the bottom.
16. **The only SQL written as text** is in `core/db.py`'s SQLite connection events: the three `PRAGMA`s, `BEGIN` and `BEGIN IMMEDIATE`. SQLAlchemy Core has nothing to build them with. Everything else uses Core, and the migrations use Alembic's own operations.
17. **Decision 7 applies to Lost as well as Won,** whether the deal is moved on the pipeline or in the deal form.
18. **Generated files are kept in git:** `openapi.json` and `schema.d.ts`. That way the frontend builds and type-checks without the backend running.
19. **Migrations run when the API starts.** That suits an app on one person's computer. On Render they can move to a release step, run before the new version starts, with no change to the code.
20. **"Today" in another time zone.** `ACCOUNTABLE_TIMEZONE` changes the zone that "today" and "now" use. With it unset, they use the computer's zone, as the spec says. Once deployed, the server runs in UTC, so the setting gives the business's own zone.
21. **Stages are a fixed list in the API's schema.** `backend/crm/stages.py` holds a `Stage` literal type that every stage field uses, so `schema.d.ts` gives the frontend the six keys rather than any string.
22. **Every field is marked required in the generated types.** The API's models use `json_schema_serialization_defaults_required`, so a field with a default, such as `done`, isn't typed as optional in what the API sends back.
23. **After a delete, the deleted record isn't fetched again.** A mutation can name a query key in `meta.keep`, and the refresh after it skips that key. Without this, the record page would ask for the record it had just deleted and get a 404 while it navigated away.
24. **Changes to the URL made close together build on each other.** React Router renders a new address in a transition, so a sort clicked straight after a search would otherwise be built on the address before the search and lose it. `useUrlState` keeps the addresses it has asked for and not yet seen rendered, and builds the next change on the last of them.
25. **The side menu's counts are read out in words.** A link's name is "Pipeline, 45 open deals", written as visually hidden text, with the visible label and the figure hidden from screen readers. Using `aria-label` instead fails axe's rule that a name must contain the visible label.
26. **`Field` hands its child the id of its label** as a second argument, for controls such as `ToggleGroup` and `RecordPicker` that are named by `aria-labelledby`, so the id never reaches a DOM element as an unknown prop.
27. **A card's date** is written short, "Dec 3", when it falls in the current year, and in full, "Dec 3, 2025", otherwise, so six columns fit at 200 px.
28. **Callbacks that must outlive a list entry go on the mutation itself.** The refresh after a change can remove the component that started it, and TanStack Query drops a callback given to `mutate` along with that component. Deleting an activity shows its message from `useDeleteActivity`'s own `onSuccess`.
29. **Charts take their sizes from their words.** The revenue chart's axis is as wide as its longest amount, so "USD 600 k" isn't cut off. The funnel narrows to leave room for the words beside it. In a narrow follow-ups panel, the distance sits above the Done checkbox, through a container query, so the description keeps its room.
30. **The dashboard's tiles name their full amounts.** A tile is a `section` named by its label. The short figure is hidden from screen readers, and the full amount is visually hidden text beside it. The figure can take the focus, so its tooltip with the full amount shows from the keyboard too.

31. **Reads and changes open different transactions.** In WAL mode, a plain `BEGIN` that reads and then writes fails at once with "database is locked" when another change got there first, without waiting out the busy timeout. So a change opens `BEGIN IMMEDIATE` through `db.transaction()`, which takes the write lock up front and waits its turn, and every `GET` opens a plain `BEGIN` through `db.reading()`, so reads never wait for a change. `test_schema` makes two changes at the same moment and checks both are kept.
32. **The API answers only requests addressed to this computer.** A middleware in `core/hosts.py` refuses any `Host` header other than `localhost`, `127.0.0.1` or `::1` with a 400 and `invalid_host`, so a web page elsewhere can't reach the API by DNS rebinding. `ACCOUNTABLE_ALLOWED_HOSTS` can widen the list.
33. **The pickers match on the record's name only.** `search_text` holds more than the name, such as an organization's industry, so typing "tech" in the organization picker listed organizations whose industry, not name, held the word. `links.pick_options` narrows with `search_text LIKE` in SQL, keeps the rows whose folded name contains the text, and stops at 20.
34. **A website is an http or https address.** Both sides check it, the form after adding `https://` when no scheme was typed, and the API with `invalid_url`. A record page shows a website as a link only when it is one, so an older value such as `javascript:` is shown as text.
35. **Dialogs give the focus back to what opened them.** Radix gives it back to its own `Trigger`, and our dialogs open from state, so the focus fell to `body`. `useReturnFocus` remembers the focused element in a layout effect, before Radix moves the focus in, and focuses it again on close, or `main` when it's gone.
36. **`RecordPicker` sets its text in the input's own `onChange`.** Downshift reports the new text after the render, and in between React put the old text back, so a fast second keystroke landed on the old text and the first was lost.

### Decided against

- **Tailwind, or a component kit such as MUI or shadcn.** The brand has few tokens, and CSS Modules over Radix keep the look exactly the brand's, with no library styles to override.
- **The SQLAlchemy ORM or SQLModel.** The stack asks for SQLAlchemy Core.
- **Working out search on the fly with a custom SQLite function.** Decision 12 chose a stored column.
- **A reset endpoint for tests.** Reseeding with the real seed command keeps test-only code out of the app.
- **Running the end-to-end tests in parallel.** It would need a database and servers for each worker. The course offers it as an optional step later.
- **MSW for the frontend tests.** A small `fetch` stub is enough, and it avoids MSW's quirks in jsdom.
- **Building the keyboard moves by hand from the start.** dnd-kit's own support comes first, with a fallback in risk 1.
- **Storing expected revenue.** It's worked out when read, so it can never disagree with the value and probability.
- **`create_all()` without migrations.** It can't change a table that already holds data.
- **Folders by kind of file** (all routers together, all services together, one `schemas.py`). That works for four kinds of record, but every new area would be spread across all of them.

These would make the foundation heavier for no gain yet. The layout above lets each one come later without starting again:

- **Separate services for each area.** One app with areas inside it is enough until an area needs to grow on its own.
- **API versions such as `/api/v1`.** The frontend is the only client, and it ships with the backend.
- **A repository layer over SQLAlchemy Core.** Core already is that layer.
- **Monorepo tools such as Nx or Turborepo.** npm workspaces and uv cover the two packages.
- **UUIDs, or owner and workspace columns.** They come with sign-in, in a later intent, through a migration.
- **Redux or another state library.** TanStack Query holds the server's data, and the URL holds each screen's state.
- **A generated API client.** The small `fetch` wrapper, with the generated types, is enough.

## Proof

Each success criterion in `docs/intent.md` is proved by the tests below, and the table at the end says which. `npm test` runs all of them, in this order:

1. Vitest, after the type check
2. pytest
3. Playwright

It fails if any test fails.

### Backend unit tests (pytest, `backend/tests/`)

Each test gets its own database file in a temporary folder, brought up to date by the migrations, with "today" fixed to 2026-11-26. The 12 months are therefore December 2025 to November 2026. The tests sit in `backend/tests/core/` and `backend/tests/crm/`, beside the code they test, apart from `test_migrations.py` and `test_openapi.py`, which cover the whole app.

- **`test_config.py`**
  - by default, the database is `<repo>/data/accountable.db`, whatever the current folder
  - `ACCOUNTABLE_DB_PATH` replaces that path
  - `ACCOUNTABLE_DATABASE_URL` takes precedence over both
- **`test_clock.py`**
  - at the same moment, `ACCOUNTABLE_TIMEZONE=Pacific/Auckland` and `America/Los_Angeles` give different dates for "today"
  - unset, the computer's own zone is used
  - `now()` always carries its offset
- **`test_migrations.py`**
  - an empty database brought up to date matches `tables.py` exactly, with no difference reported by Alembic's `compare_metadata`
  - running the migrations again on a database full of sample data changes nothing and keeps every record
  - SQLite's connection settings are applied only to a SQLite URL
- **`test_openapi.py`**
  - the app's OpenAPI schema is the same as the committed `openapi.json`
  - every route has a response model
- **`test_schema.py`**
  - foreign keys are on for every connection
  - an activity with both or neither of `contact_id` and `deal_id` is refused
  - deleting an organization sets its contacts' and deals' `organization_id` to null
  - deleting a contact or a deal deletes its activities, and deleting a deal deletes its stage changes
  - every index in the spec exists
  - dates are stored as `YYYY-MM-DD`, and times as ISO 8601 with the local offset
  - a failed transaction leaves nothing behind, schema changes included
- **`test_rules.py`**
  - each stage's usual probability
  - late or not: an open deal due yesterday is late, one due today isn't, and Won and Lost never are
  - expected revenue, rounded once
  - reordering: within a column, across columns, to an empty column, to the end, and with an index beyond the end
  - how far a deal reached in the funnel:
    - New → Qualified → Proposal → Lost reaches Proposal
    - New → Proposal → Won reaches every stage
    - created in Lost with no history reaches New
  - follow-ups: yesterday is overdue; today and today + 7 are upcoming; today + 8 isn't shown; a done follow-up is never shown
- **`test_text.py`**: `fold("Álvaro PEÑA")` is `"alvaro pena"`, and `%`, `_` and `\` are escaped.
- **`test_seed.py`**
  - **Repeatable:** the same records for the same "today", and the same records again a day later, with every date moved by one day.
  - **Counts:**
    - about 30 organizations, 150 contacts, 90 deals and 400 activities, within ±10%
    - about 30 deals won and 15 lost
    - 4 to 6 late deals, 5 to 8 overdue follow-ups and 8 to 12 upcoming ones
    - about half the contacts are leads, a quarter qualified and a quarter customers, and a few have no organization
    - every deal's value is between $2,000 and $250,000
    - a few follow-ups are already done
  - **Coverage:**
    - every stage, status and industry from the spec appears
    - each of the last 12 months has revenue won
  - **Consistency:**
    - positions run 0, 1, 2 and so on in every column
    - every stage-change history moves forward and is in the past
    - a won or lost deal's close date is the day of its last move
    - every record has its `search_text`
  - **Running alongside the app:**
    - an empty database is brought up to date before it's filled, and the seed never changes the schema
    - seeding while another connection is open works
    - `--if-missing` leaves an existing database alone
- **`test_listing.py`**
  - pages of 25 with the right `total`
  - a page past the last returns the last page
  - a sort key from another table is refused
  - the default order is by name, or by close date for deals
  - stage sorts in stage order, and text ignores case
  - empty values come last in both directions
  - ties are broken by id, so pages never overlap: going through every page sorted by industry gives every id exactly once
  - the contacts' status filter, and `status_counts` following the search
- **`test_search.py`**
  - "alvaro" finds "Álvaro", and "ACME" finds "Acme"
  - matches are found beyond the first page, across every searched column in the spec's table
  - "50%" is searched for as text
  - after each linked change in [Choices made in this plan](#choices-made-in-this-plan), the related records are found by the new name and not by the old one
- **`test_organizations.py`, `test_contacts.py` and `test_deals.py`**, for each kind:
  - **Create:**
    - with every field filled, and with only the required ones
    - each field's error code: a missing name, a name of 201 characters, notes of 5,001 characters, a bad email, a value or probability out of range, a deal with no close date, an unknown stage or status, and a linked record that doesn't exist
  - **Detail:**
    - the linked records
    - the delete counts
  - **Update:** the changes are saved, and so is `updated_at`.
  - **Delete:**
    - follows the spec's rules for each kind
    - deleting a deal renumbers its column
  - **Options:**
    - at most 20 results, filtered by `q`
    - a contact option includes its organization
  - **Unknown id:** a 404.
  - **Industries:** a list without repeats, for organizations.
  - **A new deal** goes to the top of its column.
- **`test_stage_rules.py`**
  - a stage change in an update sets the usual probability, adds one stage-change row, and puts the deal at the top of its new column
  - a probability that's sent and differs is kept
  - an update that doesn't change the stage adds no row
  - a probability set by hand is kept until the next stage change
  - moving to Won makes the main contact a customer, and the `notice` says so
  - creating a deal in Won does the same
  - leaving Won keeps the contact a customer
  - a won deal with no main contact changes no contact
  - the close date never changes by itself
  - `offer_close_today` is true only after a move to Won or Lost, and only when the close date isn't today
- **`test_activities.py`**
  - create on a contact and on a deal
  - the date defaults to today
  - the error for both targets, or neither
  - a missing description, or one of 5,001 characters, is refused
  - update, mark done, and delete
  - clearing the follow-up date clears `done`
- **`test_timeline.py`**
  - **A deal's timeline:** its activities and stage changes, newest first, with entries on the same day ordered by creation time.
  - **A contact's timeline:** its own activities, plus the activities and stage changes of the deals where it's the main contact, each with the deal's name.
  - **Changing a deal's main contact** moves those entries to the new contact.
  - **Dashboard:** recent activity is the 10 newest entries of any kind.
- **`test_pipeline.py`**
  - six columns, in stage order, with their cards in position order
  - the totals of each column and of the board, which leave out Won and Lost
  - **Within a column:** a move up and a move down renumber it, add no entry, and keep the probability.
  - **Across columns:** a move renumbers both columns and follows the stage rules.
  - **Index:** an index beyond the end puts the card last, and the same place changes nothing.
  - **Response:** the move returns the new board and the `notice`.
- **`test_dashboard.py`**: a hand-built data set, with every expected figure written out in the test.
  - **Open totals:** overall and by stage, with expected revenue.
  - **Won this month and last month.**
  - **Months:** the 12-month series, which:
    - includes a deal won on 2025-12-01
    - leaves out one won on 2025-11-30
    - counts one won on 2026-11-26 in November
    - leaves out one won with a close date of 2026-12-05 (decision 7)
  - **Win rate:** worked out over the 12 months, and `null` when nothing has closed.
  - **Funnel:** the three histories from `test_rules`, plus a deal created 13 months ago, which is left out.
  - **Follow-ups:** the overdue and upcoming lists at their edges, each with its record and organization.
  - **Summary line:** its figures.
  - **Changes:** after a deal is marked won and a follow-up is added, the figures change to match.
- **`test_counts.py`**: the four counts, which change after a create and a delete.
- **`test_errors.py`**
  - every error has the spec's shape
  - a 500 gives no details
  - unknown fields in a request are refused
- **`test_speed.py`**: on the large data set, with 1,000 contacts and 300 deals, the median of five calls is under 200 ms for every endpoint:
  - the lists, searched and sorted by each key
  - the details, timelines and options
  - the pipeline and a move
  - the dashboard and the counts

### Frontend unit tests (Vitest, beside the code in `frontend/src/`)

The tests run in `jsdom`, with the API stubbed by `src/shared/test/mockApi.ts` and i18n in strict mode. Paths are relative to `frontend/src/`.

- **`shared/api/schema.test.ts`**: generating the types again from `openapi.json`, with openapi-typescript's Node API, gives exactly the committed `schema.d.ts`.
- **`shared/styles/colors.test.ts`**
  - no `.ts`, `.tsx` or `.module.css` file outside `tokens.css` holds a color value: no hex, `rgb()` or `hsl()`
  - every token the code uses is defined in `tokens.css`

- **`shared/lib/format.test.ts`**, in both languages:
  - money: `$12,500` and `USD 12,500`, `$1.3M` and `USD 1.3 M`, and `$0`
  - percentages
  - dates
  - relative days: "Today", "Yesterday" and "2 days ago"; "Hoy", "Ayer" and "Hace 2 días"; and a full date beyond 7 days
  - follow-up distances: "7 days overdue", "Today", "Tomorrow" and a weekday name
- **`shared/lib/dates.test.ts`**
  - `2026-11-01` reads as 1 November under `TZ=America/New_York`
  - `11/26/2026` is read in English and `26/11/2026` in Spanish
  - a date that doesn't exist reads as nothing
- **`features/crm/dashboard/greeting.test.ts`**: 11:59 is morning, 12:00 and 17:59 are afternoon, and 18:00 is evening, in both languages.
- **`features/crm/dashboard/summary.test.ts`**: the summary line with things overdue, with nothing overdue, and with no open deals.
- **`features/crm/common/deleteMessage.test.ts`**: every sentence in the spec's delete table, including one and many, and with each count at zero, in both languages.
- **`features/crm/common/initials.test.ts`**
- **`features/crm/common/stages.test.ts`**
  - the stages are in order, with their usual probabilities
  - each stage and each contact status points to its token, and the token's value in `tokens.css` is the color from the spec, for badges as well
- **`features/crm/pipeline/pipelineMath.test.ts`**: the same cases as the backend's reordering and pipeline tests.
  - the totals after each move
  - the new stage's probability after a move across columns
  - Won and Lost left out of the open totals
- **`shared/i18n/i18n.test.ts`**
  - every namespace has an English and a Spanish file, and each pair has the same keys, allowing for Spanish's extra `_many` keys
  - no value is empty
  - every stage, status, activity type and error code has a key
  - no value has an exclamation mark, `!` or `¡`
  - the examples in the spec's Writing table are in the files, as pairs
- **`shared/table/DataTable.test.tsx`**, through the Contacts page:
  - **Rows and paging:** the first page and "1–25 of 148".
  - **Sorting:** clicking a heading sets `sort` and `dir` in the URL and `aria-sort` on the heading, and clicking again reverses it.
  - **Search:**
    - one request with `q`, 250 ms after typing stops, timed with fake timers
    - a new search goes back to page 1
  - **Status filter:** the counts.
  - **Empty states:** both, with their buttons.
  - **Row buttons:** Edit and Delete have accessible names that include the record's name.
- **`features/crm/deals/DealForm.test.tsx`**
  - **Errors:**
    - shown under their fields when the user leaves a field and when they save
    - say "required" in words, and required fields show an asterisk as well
    - are linked to their fields with `aria-describedby`, and the fields get `aria-invalid`
    - include field errors from the server
  - **Filling in:**
    - picking a stage fills in its probability, and a typed figure is kept
    - picking a contact fills in an empty organization, and leaves a chosen one alone
  - **Saving:** **Save** is disabled while saving.
  - **Closing:**
    - Escape or **Cancel** on a form with changes asks "Discard changes?"
    - on an unchanged form, Escape and **Cancel** just close it
  - **The messages after saving:** "<contact> is now a customer", and **Set close date to today** after a move to Won or Lost, from the `notice`.
- **`features/crm/organizations/OrganizationForm.test.tsx`**
  - `acme.com` is saved as `https://acme.com`, and a website that already has its `https://` is left alone
  - the industry field suggests the industries already in use
  - notes over 5,000 characters show their error
- **`features/crm/contacts/ContactForm.test.tsx`**
  - the status starts as Lead
  - a bad email shows its error when the user leaves the field
  - the organization can be left empty
- **`features/crm/activities/ActivityForm.test.tsx`**
  - Note is chosen to start with, and the date is today
  - the follow-up is optional
  - saving sends the activity and clears the form
- **`features/crm/activities/Timeline.test.tsx`**
  - an activity with a follow-up and its Done checkbox
  - no Done checkbox on an activity without a follow-up date
  - "Moved from Proposal to Negotiation" and "Pasó de Propuesta a Negociación", with both badges
  - the deal's name on a contact's timeline
- **`app/frame/SideMenu.test.tsx`**
  - the two groups and the counts
  - shrunk, it hides the tagline, the group names and the counts, but every item keeps its accessible name
  - the choice is kept
- **`app/frame/LanguageSwitcher.test.tsx`**
  - the app starts in English
  - the switcher's label is "Language" or "Idioma", and its options are "English" and "Español"
  - switching changes the text and `<html lang>`
  - the choice is stored, and comes back after a fresh render
- **`features/crm/pipeline/Card.test.tsx` and `MoveMenu.test.tsx`**
  - **A late card:** a "Late" badge and its date in Raspberry.
  - **Opening the menu:** the **Move** button and the M key both open it.
  - **Move to stage:** "Move to stage…" lists the five other stages and asks for index 0.
  - **Up and down:** "Move up" and "Move down" ask for one place up or down, and are disabled at the ends.
- **`features/crm/pipeline/Column.test.tsx`**
  - the totals
  - "Not in the open totals" in Won and Lost
  - **+** opens the form at that stage
- **`features/crm/dashboard/Tile.test.tsx`**
  - the figures, with the full amounts in their accessible names
  - pictures hidden from screen readers
  - the empty cases, with no open deals and nothing closed, say so in words
- **`features/crm/dashboard/ChartPanel.test.tsx`**: **Table** swaps the chart for a 12-row table and back, and `aria-pressed` follows.
- **`features/crm/dashboard/FollowUps.test.tsx`**
  - "Overdue · n" comes first, then "Coming up · n"
  - each follow-up shows its date block, its description and type, its record with that record's organization (or "Deal"), and its distance in days
  - ticking Done removes it from the list
  - with nothing due, the panel says "Nothing due this week"
- **`features/crm/dashboard/OpenPipelinePanel.test.tsx`**
  - each stage's part of the bar is as wide as its share of the open value, with its name, number of deals, value and expected revenue under it
  - when a part is under 15% of the bar, the words switch to four equal columns
  - the open totals, and the **Open pipeline** link

### End-to-end tests (Playwright Test on Chrome, `e2e/`)

**Shared by every test** (`e2e/fixtures.ts`):

- Before each test, the sample data is reseeded with `uv run --no-sync python -m backend.seed`, using the test database. The app keeps running.
- The test fails on any console error or page error. A test can allow a named error it causes on purpose, such as the 500 in a failed-save test.
- The test fails on any request outside `localhost`, which proves the app works offline.
- `setLanguage(page, "es")` switches the language through the switcher.

The test files:

- **`smoke.spec.ts`**: the app opens on the dashboard.
- **`start.spec.ts`** (criterion 1)
  - `/` shows the dashboard, with figures, charts, follow-ups and recent activity
  - every table shows 25 rows on page 1
  - the pipeline has cards in all six columns
  - an unknown address, and a record id that doesn't exist, both show "Page not found", with a link to the dashboard
  - each section's header has its title, its line of context (such as "148 contacts") and its main button
- **`records.spec.ts`** (criteria 2 and 3). For organizations, contacts and deals in turn:
  - **Columns:** the table has the columns listed in the spec.
  - **Add:** a record added through its dialog appears in the table and on its own page, and is still there after a refresh. A message such as "Organization saved" appears in a `status` region, and the side menu's count goes up by one.
  - **Opening:** clicking a row opens the record's page.
  - **Search:**
    - finds a record on a later page
    - ignores case and accents: "alvaro pena" finds "Álvaro Peña"
  - **Sort:** each column heading sorts both ways, with `aria-sort` following. Sorting on page 2 goes back to page 1.
  - **Paging:**
    - "1–25 of N", with Next and Previous
    - the search, sort, page and filter in the URL survive a refresh and the Back button
  - **Edit:** the change is still there after a refresh.
  - **Delete:**
    - the confirmation gives the right sentence and counts
    - Cancel keeps the record
    - Delete removes it, and it's still gone after a refresh
    - the side menu's count goes down by one

  Then:

  - **The contacts' status filter:** its counts are right, and its rows match the status.
  - **Record pages:**
    - each shows its linked records
    - the add buttons on an organization's page link the new record to it
    - an organization's website opens in a new tab
    - a deal's page shows its expected revenue
  - **Deleting an organization** leaves its contacts and deals with no organization.
  - **Deleting a contact** deletes its activities, and keeps its deals with no main contact.
  - **Late deals** in the Deals table show "Late" and a dark Raspberry date.
  - **A form:**
    - an empty name shows "required"
    - a failed save, forced with `page.route`, keeps what was typed
  - **`npm run seed`:** after an organization is deleted and the seed runs, a refresh brings it back, and the language choice is kept.
- **`pipeline.spec.ts`** (criterion 4)
  - **Dragging to another column:** a card dragged from Proposal to Negotiation lands where it was dropped.
    - The totals of the board and of both columns change before the save returns, which is held back with `page.route`.
    - The Deals table then shows Negotiation and 75%.
  - **Dragging within a column:** a card dragged higher, and another lower, stay in place after a refresh.
  - **A probability set by hand** is replaced by the new stage's probability when the card moves.
  - **Adding with a column's +:** the new deal starts at that stage, at the top.
  - **Late cards** show "Late".
  - **Won and Lost** are left out of the totals: the board's totals equal the sum of the four open columns.
  - **Moving a card to Won:**
    - shows "<contact> is now a customer"
    - the contact is a customer in the Contacts table
    - **Set close date to today** sets the date
  - **A failed save**, forced with `page.route`, puts the card back with a message.
  - **The moved deal's timeline** shows "Moved from Proposal to Negotiation".
  - **Changing the stage in the deal form** fills in the new stage's probability, adds the timeline entry, and puts the card at the top of its new column.
  - **Moving a card to Lost** with a close date in the past also offers **Set close date to today**.
  - **Clicking a card** opens its deal.
  - **Width:**
    - at 1280 px the board scrolls sideways, and no column is narrower than 200 px
    - at 1440 px with the side menu shrunk, all six columns fit
    - the Won column's cards scroll on their own, while the rest of the board stays still
- **`timeline.spec.ts`** (criterion 5)
  - a note logged on a contact appears at the top of its timeline
  - a call logged on a deal, with a follow-up tomorrow, appears:
    - in the deal's timeline
    - in its main contact's timeline, with the deal's name
    - on the dashboard under "Coming up", with "Tomorrow"
  - a follow-up dated yesterday is under "Overdue", with "1 day overdue"
  - ticking Done removes the follow-up from the dashboard and shows it as done in the timeline
  - an activity can be edited and deleted
  - entries are newest first, stage changes included
  - after a deal's main contact is changed, its entries are on the new contact's timeline
- **`dashboard.spec.ts`** (criteria 6 and 7)
  - **Figures:**
    - the tiles match the totals from `/api/pipeline`
    - the 12-month figures match the sums of the table views
  - **Months:** both month-by-month charts have 12 months, ending with the current one.
  - **Winning a deal** by dragging it to Won raises "Won this month" by its value and its deal count by one, and lowers the open pipeline.
  - **A new follow-up** for tomorrow shows under "Coming up".
  - **The summary line** matches the open deals and overdue follow-ups.
  - **The header** shows today's date in the current language, and **New deal** opens the deal form.
  - **The revenue chart:**
    - its best month is labelled with its amount, which is the highest in the table view
    - its second line gives the 12-month total
  - **Labels:** every funnel band and every won and lost bar shows its figure in words.
  - **Table buttons:** each chart's **Table** button swaps the chart for a table and back.
  - **Keyboard tooltips:** the line and bar charts' tooltips appear with the arrow keys.
  - **Links:**
    - clicking a stage in "Open pipeline by stage" opens the pipeline at that column
    - recent activity entries link to their records
- **`keyboard.spec.ts`** (criterion 9)
  - **Skip link:** "Skip to content" is the first Tab stop, and moves the focus to `main`.
  - **Moving a card:**
    - Space, ArrowDown, Space moves it one place down, and the order is kept after a refresh. Each step is announced in the live region.
    - Enter works in place of Space, to pick it up and to drop it.
    - Space, ArrowRight, Space moves it to the next column and changes its stage.
    - Escape puts it back where it was.
  - **The Move menu with M:**
    - "Move to stage…" → Won
    - "Move up" and "Move down"
  - **A whole task with the keyboard alone:**
    - open the new-contact dialog, fill it in, pick an organization in the picker, and save
    - log an activity, picking its follow-up date in the calendar
    - delete a record, with its confirmation
  - **Dialogs** keep the focus inside, and give it back when they close.
  - **The focus ring** shows on buttons, links, inputs, cards, menu items and the side menu.
- **`language.spec.ts`** (criterion 8)
  - **On every screen**, the switcher turns the app Spanish:
    - `lang="es-419"`
    - stage names, dates, `USD` amounts and relative days
  - **Nothing left untranslated:** each screen, and each dialog, menu, calendar, empty state and message, is opened in English and then in Spanish.
    - Any interface text that's the same in both fails the test.
    - "Interface text" leaves out `translate="no"`, and text made only of numbers, money and dates.
    - A short allow-list holds words that are the same in both languages, such as "Accountable", "EN", "ES" and "Pipeline", each with a reason.
  - **Records** are the same in both languages.
  - **The choice** survives a refresh, and switching back gives English everywhere.
- **`a11y.spec.ts`** (criterion 9): axe, with the tags `wcag2a`, `wcag2aa`, `wcag21a` and `wcag21aa`, finds no violations in either language. It checks:
  - the dashboard, as charts and as tables
  - the pipeline, with a Move menu open
  - the three tables, with results and with none
  - the three record pages
  - every form dialog, with its errors showing
  - a delete confirmation
  - "Page not found"
  - the side menu shrunk to icons

  Every page also has one `h1`, a `nav` and a `main`, and its own document title.

  With reduced motion turned on, through `page.emulateMedia({ reducedMotion: "reduce" })`, dialogs, messages and cards have no transitions or animations.
- **`speed.spec.ts`** (criterion 10)
  - after each screen has been visited once, each one shows its data in under a second
  - the time runs from the start of the navigation to `main[data-ready="true"]`, measured with `performance.now()`, both after following a link and after a refresh
  - on load, the dashboard makes two API calls, `/api/dashboard` and `/api/counts`, and so does the pipeline, with `/api/pipeline` and `/api/counts`
  - a table asks for one page of 25 at a time
- **`restart.spec.ts`** (criteria 1, 2 and 8)
  - **From an empty folder:** `scripts/dev.mjs --no-open` creates and seeds a new database, and the dashboard shows data.
  - **After a restart:** in a browser profile kept on disk, the test switches to Spanish and edits a deal, stops the app's whole process tree, and closes the browser. Started again, both show the edit, in Spanish.
- **`screens.spec.ts`** (support for criteria 7, 8 and 11): saves a full-page screenshot of every screen, in both languages, at 1440 and 1280 px wide, in `test-results/screens/`. These are for the checks by eye. The shared checks still run. It also checks the fonts:
  - every font has loaded, through `document.fonts`
  - the page title, a tile's figure, the greeting and a card's value have the font, size and weight given in the spec's Fonts table

### Checks by a person

Passing tests are necessary but not enough (criterion 11):

1. **Against the mockup.** Compare the dashboard and pipeline screenshots with `docs/mockups/mockup-c-bold.png`, and fix what differs, unless the spec's text says otherwise.
2. **Every screenshot from `screens.spec.ts`**, checked by eye in both languages (criteria 7 and 8).
3. **The walk-through.** In Chrome, with DevTools' console open, a person uses Accountable as a salesperson would. They:
   - start it with `npm run dev`
   - add an organization, a lead and a deal
   - find each one by searching, then sort and page through the tables
   - log a call with a follow-up, and see it on the dashboard
   - move the deal through the pipeline to Won, with the mouse and then with the keyboard
   - mark the follow-up done
   - delete a record
   - switch to Spanish and back
   - stop the app and start it again, and check that everything is still there
   - run `npm run seed`

   Every screen is looked at, and the console stays free of errors.

### Success criteria and their proof

| Criterion in `docs/intent.md` | Proved by |
|---|---|
| 1. Start with one command and land on the dashboard | `start.spec.ts` and `restart.spec.ts`; the Phase 1 and Phase 10 runs on a fresh clone; the walk-through |
| 2. Add, find, sort, edit and delete, and keep every change | `records.spec.ts` and `restart.spec.ts`; pytest's record, listing, search and seed tests |
| 3. Filters, linked records, delete rules and paging | `records.spec.ts`; `test_listing.py`, `test_schema.py` and the record tests |
| 4. The pipeline | `pipeline.spec.ts` and `keyboard.spec.ts`; `test_pipeline.py`, `test_stage_rules.py` and `pipelineMath.test.ts` |
| 5. Timelines and follow-ups | `timeline.spec.ts`; `test_timeline.py` and `test_activities.py`; `Timeline.test.tsx` |
| 6. The dashboard's figures | `dashboard.spec.ts`; `test_dashboard.py` |
| 7. Sharp, modern and on brand | the mockup comparison and `screens.spec.ts`, checked by eye; `a11y.spec.ts` for contrast |
| 8. The language switcher | `language.spec.ts` and `restart.spec.ts`; `i18n.test.ts`, `format.test.ts` and `LanguageSwitcher.test.tsx`; the screenshots checked by eye |
| 9. WCAG 2.1 AA and the keyboard | `a11y.spec.ts` and `keyboard.spec.ts`; the component tests' accessible names |
| 10. Under a second | `speed.spec.ts`; `test_speed.py` |
| 11. Used end to end in a real browser | the walk-through, with the console check in every end-to-end test as support |
