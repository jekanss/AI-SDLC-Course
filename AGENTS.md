# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work

## Commands

- `npm test` runs every test: Vitest (frontend unit tests, after a `tsc -b` type check), then pytest (backend unit tests), then Playwright (end-to-end tests in `e2e/`, in the installed Google Chrome). It stops at the first stage that fails and exits non-zero. Playwright starts its own servers on ports 8100 and 5273 with its own database, so nothing else needs to be running, it works while `npm run dev` is running, and your data is never touched. The whole run takes about 9 minutes.
- Run `npm test` before saying a piece of work is done, and fix any failure.
- One stage at a time: `npm run test:web`, `npm run test:api`, `npm run test:e2e` (add a file, e.g. `npm run test:e2e -- e2e/pipeline.spec.ts`, to run only that one).
- `npm run dev` builds the frontend and starts the app, `npm run dev:hot` starts it on Vite's dev server instead (it follows code changes, but is slower than a second per screen), `npm run seed` resets the data, `npm run api:types` regenerates the API types after an API change.

## Layout

- Business code goes in its area's folder: `backend/crm/<part>/` (`router.py`, `service.py`, `schemas.py`) and `frontend/src/features/crm/<part>/`, each with its own translations in `i18n/`.
- Shared code goes in `backend/core/` or `frontend/src/shared/`. Shared code never imports from an area, except in a test that tries it inside a real screen.
- The app's frame, routes and providers are in `frontend/src/app/`. End-to-end tests are in `e2e/`, with their helpers in `e2e/helpers/`.
