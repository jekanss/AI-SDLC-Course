# Spec: Deployment

Part of the Accountable spec. Start with [`docs/spec.md`](../spec.md): it sums up the product, defines the words the spec uses and lists every area file. "Decision N" refers to [`decisions.md`](decisions.md).

Signing in is in [`account.md`](account.md), and the commands that run the app in [`commands.md`](commands.md).

## Supabase

The team's data lives in Postgres on Supabase, and sign-in uses Supabase Auth. Three settings, in `.env` on a computer and in Render's dashboard for the deployed app, connect Accountable to them:

| Setting | What it is |
|---|---|
| `DATABASE_URL` | The Postgres connection string. It is the session pooler's address, since Render's free plan can't reach Supabase's direct address |
| `SUPABASE_URL` | The project's address, such as `https://abcd.supabase.co` |
| `SUPABASE_PUBLISHABLE_KEY` | The publishable key, the only key the browser ever holds |

The backend reads all three, and sends the browser only `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, through `GET /api/config`, which answers without a session. No other key, and no service key, is used anywhere. `.env.example` lists the three settings, empty.

Supabase starts with the sample data, put there with `npm run seed`. Nothing moves the data in a local SQLite file to Supabase.

Accountable needs an internet connection to reach Supabase. The tests don't, and never touch Supabase (decision 20).

## Render

The app deploys to Render's free plan as one web service, described by `render.yaml` at the repo root:

- **Build**: installs the dependencies with `npm ci` and `uv sync`, and builds the frontend.
- **Start**: FastAPI, served by Uvicorn on Render's `PORT`, runs the migrations, then serves the API under `/api` and the built frontend for every other address, with `index.html` for the app's own addresses, such as `/deals/12`, so a refresh works on any page.
- **Settings**: `render.yaml` names `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` with `sync: false`, so their values are entered in Render's dashboard and never written in the file. It sets `ACCOUNTABLE_TIMEZONE`, which decides what "today" is for the whole team (see [the words the spec uses](../spec.md#words-used-in-this-spec)).
- **Address**: the app answers at its `onrender.com` address, over HTTPS. The `Host` check accepts that address, which Render passes as `RENDER_EXTERNAL_HOSTNAME` (decision 15).

On the free plan, the service sleeps after 15 minutes with no visits, and the first visit after that waits while it wakes, which can take about a minute. Decision 13's "under a second" doesn't cover that wait.

`npm start` runs the built app on a computer the way Render runs it: one FastAPI server on port 8000 serving the built frontend and the API, signed in against Supabase.

## Health check

`GET /api/health` answers `{ "status": "ok" }` without a session, once the migrations have run and the database answers. Render uses it to know the service is up.
