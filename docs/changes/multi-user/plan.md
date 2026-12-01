# Plan: sign-in, search and a user menu

Builds what `intent.md` asks for, as the spec now describes it: `docs/spec.md`, the new area files `account.md`, `search.md` and `deployment.md`, decisions 12, 13, 15 and 19 to 23, and the changes to `data-and-api.md`, `frame.md`, `dark-mode.md`, `commands.md`, `records.md`, `activities.md`, `tests.md` and `architecture.md`.

Three phases, in the order the intent asks for: sign-in and the database, then search, then the user menu. Each phase ends with `npm run check` passing and the app working, so the branch could stop after any of them.

## Files that change

The files are grouped into parts. Within a phase, no file belongs to two parts, so each part can go to a different agent. Some parts need another to be done first; the order is under [Order of work](#order-of-work). A file that changes in two phases belongs to one part in each, never to two parts in the same phase.

Two kinds of file belong to no part:

- **The generated API types** (`frontend/src/shared/api/openapi.json` and `schema.d.ts`) are written only by `npm run api:types`, run once by whoever joins the parts, after the backend parts of a phase are done and before the frontend parts finish.
- **The spec** (`docs/spec.md` and `docs/specs/`) is already updated on this branch. If a part finds something the spec doesn't describe or gets wrong, it stops and asks, and the spec is changed before the code.

### Phase 1: sign-in and the database

**1A. Backend core: Postgres, the session and the `users` table**

- `pyproject.toml` and `uv.lock`: `psycopg[binary]` (the Postgres driver) and `PyJWT[crypto]` (checking Supabase's tokens against its public keys, and signing local ones). Both need the owner's yes first (see [Risks](#risks)).
- `backend/core/config.py`: reads `DATABASE_URL` instead of `ACCOUNTABLE_DATABASE_URL`, and turns Supabase's `postgresql://` into `postgresql+psycopg://`. Adds `supabase_url()`, `supabase_publishable_key()`, `auth_mode()` (`local` when `ACCOUNTABLE_AUTH=local`, which then ignores `DATABASE_URL` and the Supabase settings, otherwise `supabase`), and adds `RENDER_EXTERNAL_HOSTNAME` to `allowed_hosts()`.
- `backend/core/db.py`: on Postgres, `transaction()` takes `pg_advisory_xact_lock` with one fixed key before anything else (decision 22), through `sa.func`, so there's still no raw SQL. Reads take no lock. Postgres connections use `pool_pre_ping`, since Supabase's pooler closes idle connections.
- `backend/core/listing.py`: on Postgres, text sorts with `COLLATE "C"`, so "Álvaro" still sorts after Z.
- `backend/core/errors.py`: the `unauthenticated` and `invalid_credentials` codes, and a 401 handler.
- `backend/core/auth.py` (new): `current_person`, a FastAPI dependency that reads `Authorization: Bearer`, checks the token and returns `{ id, email, name }`. In `supabase` mode it checks the signature against the project's public keys from `<SUPABASE_URL>/auth/v1/.well-known/jwks.json`, kept for an hour and fetched again for an unknown key id, then checks `exp`, `iss` (`<SUPABASE_URL>/auth/v1`) and `aud` (`authenticated`). In `local` mode it checks the HS256 signature with a key made when the process starts. The name comes from `user_metadata.full_name`, or the email before the @.
- `backend/core/users.py` (new): the `users` table, `SAMPLE_DATA_USER` (`sample-data`, "Sample data"), and `remember(conn, person)`, which adds or updates the person's row only when the name or email differs, so most requests don't write.
- `backend/core/account.py` (new): the router for `GET /api/config`, `GET /api/health`, `POST /api/auth/local` (local mode and a local `Host` only, otherwise 404) and `GET /api/me`.
- `backend/core/frontend.py` (new): serves `frontend/dist` with FastAPI's static files, and `index.html` for any address that isn't under `/api` and isn't a file, when `ACCOUNTABLE_SERVE_FRONTEND=1` (set by `npm start` and `render.yaml`).
- `backend/main.py`: mounts the account router without the session check, the CRM router with `dependencies=[Depends(current_person)]`, and the built frontend last.
- `backend/crm/tables.py`: `created_by` and `updated_by` on `organizations`, `contacts`, `deals` and `activities`, and `name_search` on the first three, with their indexes.
- `backend/migrations/versions/0002_people.py` (new): creates `users` with the `sample-data` row, adds the columns with `sample-data` as the value for existing rows, fills `name_search` from the names, then makes the columns required. It uses batch mode, so it runs on SQLite and on Postgres.
- `backend/migrations/env.py`: imports `backend.core.users`, so Alembic sees the table.
- Tests: `backend/tests/conftest.py` (removes `DATABASE_URL` and the Supabase settings, sets `ACCOUNTABLE_AUTH=local`, gives `client` a signed-in person's header and adds an `anonymous_client`, the builders fill `created_by` and `updated_by`, and any test that takes over a second fails), `backend/tests/core/test_config.py`, `test_hosts.py`, and the new `test_auth.py`, `test_users.py`, `test_account.py`, `test_frontend.py`, `test_db.py` and `test_listing_collation.py`, plus `backend/tests/test_migrations.py` and `test_errors.py`.

**1B. Backend CRM: who added and changed each record**

Every write takes the signed-in person and sets `created_by` and `updated_by`. Reads add `{ id, name }` for each.

- `backend/crm/organizations/router.py`, `service.py`, `schemas.py`
- `backend/crm/contacts/router.py`, `service.py`, `schemas.py`
- `backend/crm/deals/router.py`, `service.py`, `schemas.py`
- `backend/crm/activities/router.py`, `service.py`, `schemas.py`, `timeline.py`: an activity's timeline entry carries `created_by`.
- `backend/crm/pipeline/router.py`, `service.py`: a move sets `updated_by` on the moved deal and on renumbered cards.
- `backend/crm/rules.py`: a won deal's contact gets the mover as `updated_by`.
- `backend/crm/links.py`: joins `users` for the names.
- `backend/crm/search.py`: `refresh` also writes `name_search`.
- `backend/crm/dashboard/service.py`, `schemas.py`: recent activity carries each activity's author.
- Tests: `backend/tests/crm/test_organizations.py`, `test_contacts.py`, `test_deals.py`, `test_activities.py`, `test_pipeline.py`, `test_stage_rules.py`, `test_timeline.py`, `test_dashboard.py`, `test_search.py`, `test_schema.py`, `test_listing.py`, and the new `test_people.py`.

**1C. Seed, scripts and deployment**

- `backend/seed/crm.py`: every record and activity is added by `sample-data`. `delete_all` keeps the `users` table and adds the `sample-data` row again if it's missing.
- `backend/seed/__main__.py`: with Supabase's settings, names the project and asks "This replaces the data the whole team shares. Type yes to go on."; anything else stops it. `--local` seeds the SQLite file and asks nothing. `--if-missing` stays for `npm run dev`.
- `scripts/env.mjs` (new): loads `.env` with Node's own `process.loadEnvFile`, so there's no new dependency, and says which of `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` are missing.
- `scripts/dev.mjs`: `--local` (sets `ACCOUNTABLE_AUTH=local` and uses `data/accountable.db`), and `--serve` for `npm start` (one FastAPI server on port 8000 with `ACCOUNTABLE_SERVE_FRONTEND=1`). Without `--local`, it stops when a setting is missing and names each one. `--setup-only` doesn't need the settings, since `pretest` uses it.
- `package.json`: `dev:local`, `start`, and `seed` run through `scripts/env.mjs`, so the seed sees `.env`.
- `render.yaml` (new): one free web service on Python with Node: builds with `uv sync --frozen`, `npm ci` and the frontend's build, starts Uvicorn on `$PORT` with `--proxy-headers`, health check `/api/health`, `ACCOUNTABLE_SERVE_FRONTEND=1`, `ACCOUNTABLE_TIMEZONE`, and the three Supabase settings with `sync: false`.
- `.env.example` (new): the three settings, empty, with a line each on where to find them in Supabase.
- Tests: `backend/tests/crm/test_seed.py`, and the new `backend/tests/test_seed_confirm.py`.

**1D. Frontend: the session and the sign-in screen**

- `frontend/src/shared/auth/session.ts` (new): the session store (`useSession`, `signIn`, `signOut`, `accessToken`), kept in local storage under `accountable.session`, renewed a minute before it runs out, and shared between tabs through the `storage` event.
- `frontend/src/shared/auth/supabase.ts` (new): Supabase Auth's three calls, `token?grant_type=password`, `token?grant_type=refresh_token` and `logout`, with `fetch` and the publishable key. No new dependency (see [Risks](#risks)).
- `frontend/src/shared/auth/local.ts` (new): `POST /api/auth/local`.
- `frontend/src/shared/auth/index.ts` (new): picks Supabase or local from `GET /api/config`.
- `frontend/src/shared/api/client.ts`: adds the token to every request, and on a 401 ends the session with the "session ended" message.
- `frontend/src/shared/api/queryClient.ts`: `clearOnSignOut`, which empties the cache.
- `frontend/src/app/account/SignInScreen.tsx`, `SignInScreen.module.css` (new): the screen as `account.md` describes it.
- `frontend/src/app/account/SessionGate.tsx` (new): shows the sign-in screen, or the app, at the same address.
- `frontend/src/app/App.tsx`: wraps the routes in `SessionGate`.
- `frontend/src/app/frame/LanguageSwitcher.tsx`, `LanguageSwitcher.module.css`: a look for the page background, for under the sign-in panel.
- `frontend/src/shared/i18n/en/common.json`, `es/common.json`: the sign-in screen's texts and the new error codes.
- `frontend/src/shared/test/render.tsx`, `mockApi.ts`: tests render signed in unless they ask otherwise, and the mock answers `config` and `me`.
- `frontend/vite.config.ts`: `testTimeout: 1000`, so a unit test that takes over a second fails.
- Tests (new): `shared/auth/session.test.ts`, `shared/auth/supabase.test.ts`, `shared/api/client.test.ts`, `app/account/SignInScreen.test.tsx`, `app/account/SessionGate.test.tsx`, plus `app/frame/LanguageSwitcher.test.tsx`.

**1E. Frontend: who added each record**

- `frontend/src/features/crm/common/AddedBy.tsx` (new): "Added by Ana Ruiz on Nov 3, 2026", with the name marked `translate="no"`.
- `frontend/src/features/crm/organizations/OrganizationPage.tsx`, `contacts/ContactPage.tsx`, `deals/DealPage.tsx`: the line in the page header's context.
- `frontend/src/features/crm/activities/Timeline.tsx`, `Timeline.module.css`: the author before the date.
- `frontend/src/features/crm/dashboard/RecentActivity.tsx`: the same.
- `frontend/src/features/crm/common/i18n/en.json`, `es.json`, and `activities/i18n/en.json`, `es.json`.
- Tests: `common/AddedBy.test.tsx` (new), `OrganizationPage.test.tsx`, `ContactPage.test.tsx`, `DealPage.test.tsx`, `Timeline.test.tsx`, and the test data in `dashboard/testDashboard.ts` and `pipeline/testBoard.ts`.

**1F. End-to-end tests**

- `playwright.config.ts`: the API runs with `ACCOUNTABLE_AUTH=local`, and with `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` set empty, so nothing from the owner's shell reaches it. A `globalSetup` signs in once.
- `e2e/global-setup.ts` (new): signs in as Sam Taylor through the screen and saves the browser's storage for every test.
- `e2e/fixtures.ts`: uses the saved storage, and `reseed()` passes `--local`. It keeps refusing any request outside `localhost`, which also proves nothing reaches Supabase.
- `e2e/helpers/auth.ts` (new): `signIn(page)`, and a signed-in API request context.
- `e2e/helpers/api.ts`: reads the API with the token.
- `e2e/helpers/app.ts`: starts the restart test's app with `npm run dev:local`.
- `e2e/restart.spec.ts`: signs in again after the restart, since local tokens don't outlive the server.
- `e2e/records.spec.ts`: its own `reseed` call passes `--local`.
- `e2e/auth.spec.ts` (new), `e2e/added-by.spec.ts` (new).
- `e2e/a11y.spec.ts`, `e2e/screens.spec.ts`, `e2e/language.spec.ts`: the sign-in screen in both languages and both modes.

**1G. Docs and the harness**

- `AGENTS.md`: `npm run dev` needs `.env`, and `npm run dev:local`, `npm start` and the seed's confirmation. The ui-check line says it uses `npm run dev:local`.
- `.claude/agents/ui-check.md`: start with `npm run dev:local`, sign in as Sam Taylor, and check the sign-in screen.
- `docs/TECH_STACK.md`: its "for now it runs locally" paragraph becomes Supabase and Render, as the intent says.
- `docs/STATUS.md`: how to run the app, and what this phase did.
- `.github/workflows/ci.yml`: checked and left alone. `npm run check:quick` needs no secrets.

### Phase 2: search

**2A. Backend search**

- `backend/crm/search.py` becomes `backend/crm/search_text.py`, so the new part can be the `search` folder. Its imports change in `backend/crm/organizations/service.py`, `contacts/service.py`, `deals/service.py`, `backend/seed/crm.py` and `backend/tests/conftest.py`. No other part edits these files in this phase.
- `backend/crm/search/__init__.py`, `router.py`, `service.py`, `schemas.py` (new): `GET /api/search?q=`, up to 5 of each kind matching `name_search`, names that start with the text first, with each result's `detail`.
- `backend/crm/router.py`: includes it.
- Tests: `backend/tests/crm/test_search.py` becomes `test_search_text.py`, and the new `backend/tests/crm/test_find.py`, plus a search case in `backend/tests/test_speed.py`.

**2B. Frontend search box**

- `frontend/src/features/crm/search/SearchBox.tsx`, `SearchBox.module.css`, `queries.ts`, `highlight.ts`, `index.ts`, `i18n/en.json`, `i18n/es.json` (new): the combobox with Downshift, grouped results, the matched part in 600, the 250 ms wait, and the two Escapes.
- `frontend/src/app/i18n.ts`: the `search` namespace.
- Tests (new): `SearchBox.test.tsx`, `highlight.test.ts`.

**2C. Frontend top bar**

- `frontend/src/app/frame/TopBar.tsx`, `TopBar.module.css` (new): the `header` landmark, 64 px, with the search box. The initials come in Phase 3.
- `frontend/src/app/frame/AppShell.tsx`, `AppShell.module.css`: the top bar above `main`'s content, staying in place while the page scrolls.
- Tests: `TopBar.test.tsx` (new).

**2D. End-to-end tests**

- `e2e/search.spec.ts` (new).
- `e2e/a11y.spec.ts`, `e2e/screens.spec.ts`: the open results.
- `e2e/start.spec.ts`: the top bar is part of the frame.

### Phase 3: the user menu

**3A. The theme**

- `frontend/src/shared/theme/index.ts`: the choice (`light`, `dark` or `system`) is apart from the mode shown. `system` follows `matchMedia("(prefers-color-scheme: dark)")` and its changes. A stored `dark` from before counts as Dark, and anything else as Light (decision 23).
- `frontend/index.html`: the inline script also works out System before the first paint.
- Tests: `frontend/src/shared/theme/index.test.ts`.

**3B. The user menu and the frame**

- `frontend/src/app/frame/UserMenu.tsx`, `UserMenu.module.css` (new): the initials button and the Radix dropdown menu, with the name and email, the theme radio group and **Sign out**.
- `frontend/src/app/frame/TopBar.tsx`: the user menu at the right.
- `frontend/src/app/frame/SideMenu.tsx`, `SideMenu.module.css`: the dark mode switch leaves the foot.
- `frontend/src/app/frame/ThemeSwitch.tsx` and `ThemeSwitch.test.tsx`: deleted.
- `frontend/src/features/crm/common/initials.ts` moves to `frontend/src/shared/lib/initials.ts`, with its test, since the frame and the pipeline card both use it. Its one import in `features/crm/pipeline/Card.tsx` changes.
- `frontend/src/shared/i18n/en/common.json`, `es/common.json`: the menu's texts. `theme.dark` goes.
- Tests: `UserMenu.test.tsx` (new), `TopBar.test.tsx`, `SideMenu.test.tsx`.

**3C. End-to-end tests**

- `e2e/fixtures.ts`: `setTheme` goes through the user menu, and takes `system`.
- `e2e/theme.spec.ts`: the three choices, and System following an emulated setting.
- `e2e/auth.spec.ts`: signing out from the menu.
- `e2e/a11y.spec.ts`, `e2e/screens.spec.ts`: the open menu.

## Order of work

Each phase ends with `npm run check` passing, a walk-through by eye in both languages and both modes, and a line in `docs/STATUS.md`.

**Phase 1: sign-in and the database**

1. Get the owner's yes on the two backend dependencies and on the questions under [Risks](#risks).
2. **1A**, alone, since every other part needs its tables and the session check. It ends with the migration run on a copy of today's SQLite file and on an empty one.
3. Then, side by side: **1B**, **1C** and **1D**. 1D can start against `mockApi` before 1B is done.
4. Run `npm run api:types`.
5. **1E**, once the types have `created_by`, and **1F**, once 1C's `--local` and 1D's screen exist.
6. **1G**.
7. With the owner, against Supabase:
   1. The owner makes the Supabase project, checks that it signs with asymmetric keys (its JWKS endpoint lists a key), adds two people, one with a full name and one without, and fills `.env`.
   2. `npm run seed`, which asks first, then `npm run dev`: sign in as each person, add a record, and see both names.
   3. `npm start`, the way Render runs it.
   4. Deploy to Render with `render.yaml`, enter the three settings there, and sign in at the `onrender.com` address.

**Phase 2: search**

1. **2A**, then `npm run api:types`.
2. **2B** and **2C** side by side. 2C places a stand-in until 2B's box is ready.
3. **2D**.
4. Search on Supabase by hand, with accented and capitalized names.

**Phase 3: the user menu**

1. **3A** and **3B** side by side. 3B uses 3A's `useThemeChoice`, written against the shape agreed here: `{ choice, mode, setChoice }`.
2. **3C**.
3. By eye: each theme, System while the device's setting changes, and signing out and in as another person on the same browser.

Then Deploy, as `AGENTS.md` says: the reviewer, the fixes, `docs/IMPROVE.md`, and the merge.

## Risks

**Questions for the owner before Phase 1.**

- **Dependencies.** `docs/STANDARDS.md` asks first. The case for each:
  - `psycopg[binary]`: SQLAlchemy can't reach Postgres without a driver.
  - `PyJWT[crypto]`: checking a signature against public keys (ES256 or RS256) is cryptography the project shouldn't write itself. The other way, asking Supabase about every token, adds a call to Supabase to every request, and the spec says the backend checks the signature (decision 21).
  - No frontend dependency. `@supabase/supabase-js` would handle the session, but the app uses only three Auth calls, local sign-in needs the same session store anyway, and the tests must never load or call Supabase. A small store with `fetch` keeps both ways of signing in on one path. If the owner would rather have the library, 1D changes and nothing else does.
- **The time zone for "today".** `render.yaml` sets `ACCOUNTABLE_TIMEZONE` for the whole team. Which zone?
- **The theme's starting choice** (decision 23), **"last changed by"** not shown, and **stage changes not saying who moved the deal**: the spec chose these where the intent was silent.

**Risks in the build.**

- **Supabase's signing keys.** A project still on the old shared JWT secret publishes no public key, and every sign-in would get a 401. Step 7.1 checks for it, and the fix is in Supabase's dashboard, not in the code.
- **The tests reaching Supabase.** The owner's `.env` has real settings. Three guards: nothing in the backend reads `.env` (only `scripts/env.mjs` does, for `dev`, `start` and `seed`), the tests' servers get the settings set empty, and the end-to-end fixture fails a test on any request outside `localhost`. `test_config.py` checks that local mode ignores the settings even when they're set.
- **Postgres isn't tested automatically.** The tests use SQLite, as the intent says, so a fault only Postgres shows (the advisory lock, the `C` collation, `timestamptz`, migration 0002) would show only in step 7. To narrow it: the Postgres-only parts sit in `db.py` and `listing.py`, the unit tests compile their SQL for the Postgres dialect and check it, and step 7 runs the migration on an empty Supabase database before seeding.
- **Supabase's address from Render.** The direct database address is IPv6 only, and Render's free plan can't reach it. `.env.example` and `deployment.md` say to use the session pooler's address.
- **Render's `Host` and health check.** Render's health check might not send the `onrender.com` host and get a 400. If that happens in step 7.4, the owner decides whether `/api/health` skips the `Host` check, and the spec changes first.
- **Render's runtime.** The build needs Python with uv and Node in one service. If Render's Python runtime lacks either, `render.yaml` installs uv with pip, or moves to a Dockerfile, which would be a new file to agree.
- **Sleeping services.** Render's free plan sleeps after 15 minutes with no visits, and Supabase's free plan pauses a project after a week with no use. The first only slows the first visit (decision 13). The second stops the app until someone resumes the project in Supabase's dashboard, so `docs/STATUS.md` says how.
- **Unit tests in under a second.** Some existing tests may already take longer, such as those building the larger data set. Phase 1 turns on the limit (`testTimeout` in Vitest, a hook in `conftest.py`) and fixes what fails, by sharing slow setup between tests, never by raising the limit. Fixtures shared by a whole session don't count towards a test's second.
- **Two people at once.** With the lock, two moves at the same moment are both kept and the positions stay in order. Another person's change still shows only after a refresh (`refetchOnWindowFocus` is off), and the later of two saves to the same record wins. Both are what the spec says.
- **The session in local storage.** Any script on the page could read the token. The app loads no third-party scripts, and this is how Supabase's own library stores it. Signing out removes it.
- **Shared files.** `common.json`, `fixtures.ts`, `a11y.spec.ts`, `screens.spec.ts` and `TopBar.tsx` change in more than one phase. Within a phase each has one owner, so agents in a phase never edit the same file.

## Proof

Each criterion in `intent.md`, and the tests that prove it.

**Unit tests (pytest)**

- `test_config.py`: `DATABASE_URL` is used, with the `+psycopg` driver; local mode ignores `DATABASE_URL` and the Supabase settings even when set; `RENDER_EXTERNAL_HOSTNAME` joins the allowed hosts. (Criterion 1)
- `test_auth.py`: a valid Supabase token, signed with a test key served as a fake JWKS, gives the person; a missing header, a wrong signature, an expired token, another project's issuer and another audience each get 401 `unauthenticated`; an unknown key id fetches the keys again, once; a person with no `full_name` gets the email before the @. (Criterion 2)
- `test_account.py`: `config` and `health` answer without a session; `POST /api/auth/local` signs in Sam Taylor with the right password, gives 401 `invalid_credentials` with a wrong one, and gives 404 outside local mode and to a non-local `Host`; `me` gives the signed-in person. (Criteria 1 and 2)
- `test_unauthenticated.py` (new): every route in the OpenAPI schema, other than `config`, `health` and `auth/local`, answers 401 without a token, so a new route can't be left open by mistake. (Criterion 2)
- `test_users.py`: the first request adds a `users` row; a changed name updates it; an unchanged one writes nothing. (Criterion 3)
- `test_people.py`: creating an organization, a contact, a deal and an activity sets `created_by` and `updated_by` to the signed-in person; a second person's edit changes only `updated_by`; `created_by` in the request body is ignored; a won deal's contact and renumbered cards take the mover as `updated_by`; record pages and timelines answer the names. (Criterion 3)
- `test_db.py`: on the Postgres dialect, `transaction()` sends `pg_advisory_xact_lock` first and `reading()` doesn't. (Criterion 1)
- `test_listing_collation.py`: on the Postgres dialect, text sorts with `COLLATE "C"`. On SQLite, the order is unchanged.
- `test_migrations.py`: 0002 runs on a database holding the MVP's data, gives every row `sample-data` as its author and fills `name_search`, and goes back down cleanly.
- `test_frontend.py`: with `ACCOUNTABLE_SERVE_FRONTEND=1`, `/` and `/deals/12` answer `index.html`, a file answers itself, and `/api/nothing` still answers the API's 404. (Criterion 6)
- `test_seed.py`, `test_seed_confirm.py`: every seeded record is added by "Sample data"; the seed keeps the `users` table; with Supabase's settings it asks and stops on anything but `yes`; with `--local` it asks nothing.
- `test_find.py`: an organization, a contact and a deal found by part of a name in upper, lower and mixed case, and without its accent; at most 5 of each; names starting with the text first; an empty `q` gives three empty lists; the same answers whether the record was saved through the API or the seed. (Criterion 4)
- `test_speed.py`: `GET /api/search` within 200 ms on the larger data set.
- The existing CRM tests keep passing, signed in, and every unit test takes under a second.

**Unit tests (Vitest)**

- `session.test.ts`: signing in stores the session; it's renewed before it runs out; a failed renewal ends it with the message; signing out clears it and the cache; another tab's sign-out reaches this one. (Criterion 2)
- `supabase.test.ts`: the three calls send the publishable key and nothing else, and a wrong password becomes `invalid_credentials`.
- `client.test.ts`: every request carries the token; a 401 ends the session. (Criterion 2)
- `SignInScreen.test.tsx`: the fields and button, an empty field's error, the wrong-password message with the password emptied and focused, the "can't reach" message, and the button disabled while signing in. (Criterion 2)
- `SessionGate.test.tsx`: signed out shows the sign-in screen at the same address, and signing in shows the page that was asked for. (Criterion 2)
- `AddedBy.test.tsx`, and the record page and timeline tests: "Added by Ana Ruiz on Nov 3, 2026" in both languages, and "Sample data". (Criterion 3)
- `SearchBox.test.tsx`, `highlight.test.ts`: the wait before searching, the groups in order with empty ones left out, the matched part in bold, the arrow keys across groups, Enter opening the record, the first and second Escape, "Nothing matches", and what a screen reader hears. (Criterion 4)
- `TopBar.test.tsx`: the `header` landmark, holding the search box and, from Phase 3, the initials.
- `theme/index.test.ts`: the three choices; System following the device and its changes; a stored `dark` from before counting as Dark; the inline script and the store agreeing. (Criterion 5)
- `UserMenu.test.tsx`: the initials (two words, one word), the name and email, the radio group with the chosen theme ticked, choosing keeps the menu open, Escape returns the focus, and **Sign out** ends the session. (Criterion 5)
- `SideMenu.test.tsx`: no dark mode switch any more; the language switcher and shrink button remain.
- `i18n.test.ts`, as today, catches a text in one language and not the other.

**End-to-end tests (Playwright, local sign-in, never Supabase)**

- `auth.spec.ts`: signed out, every screen shows the sign-in screen and the API answers 401; a wrong password shows the message; signing in lands on the page asked for, with its search and filter; a refresh stays signed in; signing out from the menu shows the sign-in screen and nothing of the last screens; after the restart test, the app asks to sign in again. (Criterion 2)
- `added-by.spec.ts`: a seeded record says "Added by Sample data"; a record and an activity added in the test say "Sam Taylor", on the record page, the timeline and the dashboard's recent activity. (Criterion 3)
- `search.spec.ts`: finds an organization, a contact and a deal by part of a name in another case, with the mouse and the keyboard, and opens each; Escape twice; nothing found. (Criterion 4)
- `theme.spec.ts`: each choice from the menu, the choice kept after a refresh and after signing out, System following an emulated dark and light setting, and no flash of light on a refresh in Dark. (Criterion 5)
- `a11y.spec.ts`: axe on the sign-in screen, the open search results and the open user menu, in both languages in light mode and in English in dark mode.
- `language.spec.ts`: no English left on the Spanish sign-in screen, search results or menu.
- `screens.spec.ts`: screenshots of the sign-in screen, the top bar, the open results and the open menu.
- Every existing spec keeps passing signed in, and the fixture's refusal of any request outside `localhost` shows that no test reached Supabase. (Criterion 1)

**By hand, with the owner** (criteria 1 and 6)

- `npm run check` passes with the real settings in `.env` and again with `.env` moved aside, and the Supabase project's logs show no request from the test run.
- `npm start` against Supabase, and the Render deployment at its `onrender.com` address: sign in as two people, add and change records, see both names, search, choose each theme, and sign out.
