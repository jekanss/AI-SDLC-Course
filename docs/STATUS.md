The project has not yet started: no code has been written.

## Done

- `docs/intent.md` refined after an interview with the owner (2026-11-26): delete rules, automatic changes on stage moves, default stage probabilities, the Won and Lost columns, contact timelines, table paging, the dashboard's 12-month range, an English/Spanish language switcher, accessibility (WCAG 2.1 AA), speed and the expected data volume.
- `docs/spec.md` written (2026-11-26): requirements and design for the MVP, following the brand skill. The owner accepted all 14 decisions at the top of the spec.
- Three mockups of the dashboard and pipeline in `docs/mockups/` (2026-11-26), each an HTML file with a Playwright screenshot beside it. They share the sample figures in `docs/mockups/data.js`, so the numbers match across all three:
  - **A, Calm** (`mockup-a-calm`): the spec as written. Full side menu, four separate tiles, plenty of space. At 1440 px the pipeline shows five columns and scrolls sideways to reach Lost.
  - **B, Compact** (`mockup-b-compact`): the side menu shrunk to icons, the four figures in one strip, tables beside the charts and denser lists. All six pipeline columns fit, and the screenshot shows a card's Move menu opened from the keyboard.
  - **C, Bold** (`mockup-c-bold`): big figures with a small chart in each tile, a funnel shaped like one, won and lost bars on either side of a line, and a timeline of recent activity. Pipeline cards lead with their value, and the screenshot shows a card mid-drag.

- The owner chose **Mockup C, Bold** (2026-11-26). The choice and the reasons are recorded in "The chosen mockup" in `docs/spec.md`, and the spec's Dashboard, Pipeline, side menu, API and Design sections now match it.
- `docs/plan.md` written (2026-11-26): the files that change, ten phases of work, the risks, and the unit and end-to-end tests that prove each success criterion. No code yet.
- `docs/traceability.md` written (2026-11-26): every requirement in the intent and the spec has an ID, with the phase that builds it, its proof and its status. Writing it showed requirements the plan didn't build or test yet, and `docs/plan.md` now covers them. Every row is Planned until the build proves it.
- The plan's foundation strengthened at the owner's request (2026-11-26), so the CRM can grow into the Business OS:
  - code grouped by business area (`backend/crm/`, `frontend/src/features/crm/`), with shared code in `backend/core/` and `frontend/src/shared/`
  - Alembic migrations from the start
  - frontend types generated from the API's OpenAPI schema
  - a database URL, and SQLite-only code kept in one file, ready for Postgres
  - a time-zone setting for "today"
  - every color written only in `tokens.css`, ready for dark mode

  `docs/spec.md` lists Alembic, Downshift and openapi-typescript among its libraries. `docs/traceability.md` adds six foundation rows, making 214 in all.

## Next

- The owner questions `docs/plan.md` until another engineer could build from it alone.
- Then a fresh session builds the MVP from `docs/plan.md`, phase by phase.
