# Spec: Architecture

Part of the Accountable spec. Start with [`docs/spec.md`](../spec.md): it sums up the product, defines the words the spec uses and lists every area file. "Decision N" refers to [`decisions.md`](decisions.md).

The code is grouped by business area rather than by kind of file, so a later area, such as invoicing for the ERP, arrives as a new folder beside the CRM with its own tables, migrations, API, pages and texts.

- **The CRM** is the first area: `backend/crm/<part>/` (`router.py`, `service.py`, `schemas.py`) and `frontend/src/features/crm/<part>/`, one folder per part: organizations, contacts, deals, activities, pipeline and dashboard, with the side menu's counts in `backend/crm/counts/` and what the CRM's screens share in `frontend/src/features/crm/common/`. The stages, rules, search and links that every part uses sit directly in `backend/crm/`.
- **Code that knows nothing about the business** lives in `backend/core/` (database, configuration, errors, the `Host` check, listing, text folding, the clock) and `frontend/src/shared/` (the API client and its generated types, i18n, formatting, styles, the table and the UI parts). It never imports from an area, except in a test that tries it inside a real screen.
- **The app's frame**, routes and providers are in `frontend/src/app/`.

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
  - SQLAlchemy Core with SQLite, with no raw SQL beyond the SQLite connection settings in `backend/core/db.py`
  - Alembic for the database migrations
- **Tests**:
  - Vitest with Testing Library
  - pytest with FastAPI's test client
  - Playwright Test with `@axe-core/playwright`
