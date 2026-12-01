# Spec: Architecture

Part of the Accountable spec. Start with [`docs/spec.md`](../spec.md): it sums up the product, defines the words the spec uses and lists every area file. "Decision N" refers to [`decisions.md`](decisions.md).

The code is grouped by business area rather than by kind of file, so a later area, such as invoicing for the ERP, arrives as a new folder beside the CRM with its own tables, migrations, API, pages and texts.

- **The CRM** is the first area: `backend/crm/<part>/` (`router.py`, `service.py`, `schemas.py`) and `frontend/src/features/crm/<part>/`, one folder per part: organizations, contacts, deals, activities, pipeline, dashboard and search, with the side menu's counts in `backend/crm/counts/` and what the CRM's screens share in `frontend/src/features/crm/common/`. The stages, rules, search and links that every part uses sit directly in `backend/crm/`.
- **Code that knows nothing about the business** lives in `backend/core/` (database, configuration, errors, the `Host` check, the session check, local sign-in and the `users` table, listing, text folding, the clock, and serving the built frontend) and `frontend/src/shared/` (the API client and its generated types, the session, i18n, the theme, formatting, styles, the table and the UI parts). The API client adds the session's token to every request, and reports a 401 to the session. It never imports from an area, except in a test that tries it inside a real screen.
- **The app's frame**, routes and providers are in `frontend/src/app/`, with the top bar, the sign-in screen and the user menu. The top bar places the CRM's search box, as the frame already places the CRM's pages.
- **Deploying**: `render.yaml` at the repo root, and `.env.example` listing the settings.

## Libraries

Each of these is popular and keeps a lot of code out of the project, as `docs/TECH_STACK.md` asks:

- **Frontend**:
  - React Router for the pages
  - TanStack Query for the data
  - TanStack Table for the tables, with sorting and paging on the server
  - Recharts for the charts, including its funnel chart, and bars below the center line drawn as negative values
  - dnd-kit for dragging cards with the mouse; the keyboard moves work on the board's data directly, with their own announcements
  - Radix UI for the dialogs, menus, toggles and tooltips
  - Downshift for the searchable pickers, since Radix has no combobox
  - react-day-picker with date-fns for dates
  - react-hook-form with zod for the forms
  - react-i18next for the two languages
  - lucide-react for the icons
  - `@fontsource` for the fonts
  - CSS Modules for the styles, with no component kit
  - openapi-typescript, which generates the API's TypeScript types from FastAPI's OpenAPI schema
- **Backend**:
  - FastAPI with Pydantic, served by Uvicorn
  - SQLAlchemy Core with Postgres and SQLite, with no raw SQL beyond the connection settings and the Postgres advisory lock in `backend/core/db.py`
  - psycopg, the Postgres driver
  - Alembic for the database migrations
  - FastAPI's static files, to serve the built frontend when deployed
- **Signing in**: the browser calls Supabase Auth, and the backend checks Supabase's tokens against the project's public keys. `docs/changes/multi-user/plan.md` makes the case for any library this needs, and this list names it once the plan is agreed.
- **Tests**:
  - Vitest with Testing Library
  - pytest with FastAPI's test client
  - Playwright Test with `@axe-core/playwright`
