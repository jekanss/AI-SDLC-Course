# Spec: Commands

Part of the Accountable spec. Start with [`docs/spec.md`](../spec.md): it sums up the product, defines the words the spec uses and lists every area file. "Decision N" refers to [`decisions.md`](decisions.md).

All of these are npm scripts at the repo root:

- **`npm run dev`** runs `scripts/dev.mjs`, which:
  1. checks for Node 24 or later and uv
  2. runs `npm install` if `node_modules` is missing
  3. runs `uv sync`
  4. creates and seeds the database if it doesn't exist (the API creates missing tables, but never seeds)
  5. builds the frontend, in about two seconds
  6. checks that ports 8000 and 5173 are free, naming the program holding one if not
  7. starts the FastAPI server on port 8000, and Vite on port 5173 serving the built frontend (`vite preview`), with `[api]` and `[web]` in front of their output
  8. opens `http://localhost:5173`

  Ctrl+C stops both servers, and when either one stops, the other is stopped too.
- **`npm run dev:hot`** does the same with Vite's dev server instead of the build, so the page follows changes to the code. It is for working on the app, and its screens can take more than a second.
- **`npm run seed`** replaces all the data with the sample data. It can run while the app is running, and the app shows the new data after a refresh. The language and mode choices are kept.
- **`npm test`** runs Vitest (after a `tsc -b` type check), pytest and the Playwright tests in turn, and stops at the first stage that fails. The Playwright tests build the frontend and start their own servers on ports 8100 and 5273, with a database of their own in a temporary folder chosen through the `ACCOUNTABLE_DB_PATH` environment variable, so they work while `npm run dev` is running and never touch the user's data. `npm run test:web`, `npm run test:api` and `npm run test:e2e` run one stage each.
- **`npm run api:types`** writes the API's schema and the frontend's TypeScript types. It is run after any change to the API.

`docs/STATUS.md` says how to run the app.
