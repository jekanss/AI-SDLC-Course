This project will use the following high level technical stack:

1. Node.js 26, the current LTS (24 or later works) / TypeScript for the frontend, using React and Vite, in `frontend/`
2. Python 3.12 for the backend using uv, with FastAPI, in `backend/`, with `pyproject.toml` and `uv.lock` at the repo root

The frontend gets its data from the backend's JSON API. The backend keeps the data in Postgres on Supabase (through `psycopg`), using SQLAlchemy Core with no raw SQL and Alembic for the migrations, and fills it with the sample data when the database is new. The same code runs on a local SQLite file for the tests and `npm run dev:local`.

Prefer popular, well-supported libraries to custom code, such as for the data tables, the charts and the drag-and-drop pipeline. Don't hand-roll what a mature library does well.

Supabase provides sign-in (Supabase Auth, email and password) and the database. The frontend calls Supabase Auth with `fetch` and the publishable key, with no Supabase library, and sends the session's token to the API, which checks its signature against the project's public keys with `PyJWT`. Supabase's settings live in `.env` on a computer (see `.env.example`), loaded only by `scripts/env.mjs`, and in Render's dashboard for the deployed app.

The app is deployed to Render's free plan as one web service, described by `render.yaml`: FastAPI serves the API and the built frontend. The tests, ui-check and `npm run dev:local` sign in locally, as a test user, and never touch Supabase.

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` starts the backend and the frontend together, against Supabase
- `npm run dev:local` does the same on this computer only, with local sign-in and a SQLite file
- `npm start` runs the app the way Render does, as one server
- `npm test` runs all the tests and fails if any test fails
- `npm run seed` resets the database to the sample data, asking first when it's the team's database on Supabase

`docs/STATUS.md` says how to run the app. `README.md` is the course's own guide, so leave it as it is.

Testing will cover:

1. Unit tests for the frontend, using Vitest
2. Unit tests for the backend, using pytest
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome. They start the app themselves, so `npm test` needs nothing else running.

The tests use a database of their own, so running them never changes your data.
