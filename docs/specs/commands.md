# Spec: Commands

Part of the Accountable spec. Start with [`docs/spec.md`](../spec.md): it sums up the product, defines the words the spec uses and lists every area file. "Decision N" refers to [`decisions.md`](decisions.md).

All of these are npm scripts at the repo root:

- **`npm run dev`** runs `scripts/dev.mjs`, which:
  1. checks for Node 24 or later and uv
  2. checks that `.env` has `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, and stops if any is missing or empty, naming each one missing and pointing to `.env.example` and `npm run dev:local`
  3. runs `npm install` if `node_modules` is missing
  4. runs `uv sync`
  5. runs the migrations on Supabase, and seeds it if it has no records yet (the API runs the migrations too, but never seeds)
  6. builds the frontend, in about two seconds
  7. checks that ports 8000 and 5173 are free, naming the program holding one if not
  8. starts the FastAPI server on port 8000, and Vite on port 5173 serving the built frontend (`vite preview`), with `[api]` and `[web]` in front of their output
  9. opens `http://localhost:5173`

  Ctrl+C stops both servers, and when either one stops, the other is stopped too.
- **`npm run dev:hot`** does the same with Vite's dev server instead of the build, so the page follows changes to the code. It is for working on the app, and its screens can take more than a second.
- **`npm run dev:local`** does the same as `npm run dev`, but with `ACCOUNTABLE_AUTH=local`: it needs none of Supabase's settings and ignores them if they are there, uses the SQLite file `data/accountable.db`, creating and seeding it if it doesn't exist, and signs in only the local test user (decision 20). It never contacts Supabase. ui-check uses it, and so can anyone who wants to try the app without touching the team's data.
- **`npm start`** runs the built app on a computer the way Render runs it ([`deployment.md`](deployment.md)): it builds the frontend, then starts one FastAPI server on port 8000 that runs the migrations and serves the API and the built frontend, signed in against Supabase. It needs the same three settings as `npm run dev`, and opens nothing.
- **`npm run seed`** replaces all the data with the sample data. With Supabase's settings it seeds Supabase, after naming the project's address and asking "This replaces the data the whole team shares. Type yes to go on." Anything but `yes` stops it with nothing changed. With `--local`, or without the settings, it seeds the local SQLite file and asks nothing. It can run while the app is running, and the app shows the new data after a refresh. The language and theme choices are kept, and so is everyone's session. The `users` table is kept, apart from the sample data's author, which is added again.
- **`npm test`** runs Vitest (after a `tsc -b` type check), pytest and the Playwright tests in turn, and stops at the first stage that fails. The Playwright tests build the frontend and start their own servers on ports 8100 and 5273, with `ACCOUNTABLE_AUTH=local` and a SQLite database of their own in a temporary folder chosen through the `ACCOUNTABLE_DB_PATH` environment variable, so they work while `npm run dev` is running, never touch Supabase or the user's data, and pass with or without Supabase's settings in `.env`. `npm run test:web`, `npm run test:api` and `npm run test:e2e` run one stage each.
- **`npm run api:types`** writes the API's schema and the frontend's TypeScript types. It is run after any change to the API.

`docs/STATUS.md` says how to run the app.
