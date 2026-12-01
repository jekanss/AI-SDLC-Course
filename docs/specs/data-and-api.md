# Spec: Data and API

Part of the Accountable spec. Start with [`docs/spec.md`](../spec.md): it sums up the product, defines the words the spec uses and lists every area file. "Decision N" refers to [`decisions.md`](decisions.md).

Each table's columns are in its area file: organizations, contacts and deals in theirs, `activities` in [`activities.md`](activities.md), and `stage_changes` in [`deals.md`](deals.md). Where the database lives is in [`deployment.md`](deployment.md).

## Data model

The team's database is Postgres on Supabase, reached through `DATABASE_URL`. The tests, and `npm run dev:local`, use a SQLite file instead: `data/accountable.db` by default, which git ignores, or the one named by `ACCOUNTABLE_DB_PATH`. The same code runs on both. Its tables are defined with SQLAlchemy Core in `backend/crm/tables.py`, and the `users` table in `backend/core/`. Alembic migrations in `backend/migrations/` create them and carry every later change, so a new version of the app keeps the data already there. They run on both databases, and run when the API starts. Foreign keys are switched on for every SQLite connection, as Postgres always has them. All the writes for one user action happen in a single transaction, and changes run one at a time: on SQLite a change takes the write lock up front (`BEGIN IMMEDIATE`), and on Postgres it takes one advisory lock for the transaction (decision 22). A change waits its turn, so two changes at the same moment are both kept, and reads never wait for a change. Dates are stored as `YYYY-MM-DD`, and times as ISO 8601 with the local offset, or as `timestamptz` on Postgres.

**users**

| Column | Type | Rules |
|---|---|---|
| id | text | primary key; the Supabase user's id, or `sample-data` for the sample data's author |
| email | text | from the token; empty for the sample data's author |
| name | text | from the token: `full_name` in the user metadata, or the email before the @ (decision 19) |
| created_at, updated_at | datetime | set by the server |

A `users` row is added the first time someone uses the API, and updated when the name or email in their token changes. It is never deleted, so a record keeps its author's name after they leave the team.

**Who added and changed a record.** `organizations`, `contacts`, `deals` and `activities` each have:

| Column | Type | Rules |
|---|---|---|
| created_by | text | foreign key to `users`, required; set by the server to the signed-in person when the record is created, and never changed |
| updated_by | text | foreign key to `users`, required; set by the server to the signed-in person on every save, and to the creator when the record is created |

A save that changes something else, such as a deal's contact becoming a customer when the deal is won, or positions renumbered by a move, sets `updated_by` on those records too, to the person who made the change. Deleting a record that something links to doesn't change `updated_by` on the records that lose the link.

There are indexes on every foreign key, on `deals(stage, position)`, on `activities(follow_up_date, done)`, and on each table's `search_text` and `name_search`.

**Search text** is refreshed when the record itself is saved, and when a linked name changes: renaming or deleting an organization refreshes its contacts and deals, and renaming or deleting a contact refreshes the deals where it's the main contact. **Name search** (`name_search`) is the record's name folded the same way, refreshed when the record is saved (decision 12).

## API

The backend serves a JSON API under `/api`. On a computer it runs on port 8000, and the web server on port 5173 forwards `/api` to it. Deployed, the same server serves the API and the built frontend ([`deployment.md`](deployment.md)). Errors come back as `{ "error": { "code": "...", "fields": { "name": "required" } } }`. The frontend turns the codes into messages in the current language. A request whose `Host` isn't `localhost`, `127.0.0.1`, `::1` or the deployed address gets a 400 with `invalid_host` (decision 15); `ACCOUNTABLE_ALLOWED_HOSTS` can widen the list.

**The session.** Every route except `GET /api/config` and `GET /api/health` needs the signed-in person's token in an `Authorization: Bearer` header, and answers 401 with `unauthenticated` without a valid one (decision 21). The frontend, on any 401, shows the sign-in screen ([`account.md`](account.md)). The person who makes a change is always the one in the token.

| Method and path | What it does |
|---|---|
| `GET /api/config` | Without a session: `{ supabase_url, supabase_publishable_key, auth }`, where `auth` is `supabase` or `local` |
| `GET /api/health` | Without a session: `{ "status": "ok" }` once the database answers |
| `POST /api/auth/local` with `{ email, password }` | Only with `ACCOUNTABLE_AUTH=local` and on `localhost`: signs in the local test user and answers `{ access_token, expires_at }`. A wrong email or password gets a 401 with `invalid_credentials` (decision 20). Otherwise it answers 404 |
| `GET /api/me` | The signed-in person, as `{ id, name, email }` |
| `GET /api/search?q=` | Up to 5 organizations, 5 contacts and 5 deals whose name contains `q` ([`search.md`](search.md)) |
| `GET /api/organizations?q=&sort=&dir=&page=` | A page of 25, as `{ items, total, page, page_size }` |
| `GET /api/contacts?q=&status=&sort=&dir=&page=` | The same, with an optional status filter, plus `status_counts`, which follow the search but not the status filter |
| `GET /api/deals?q=&sort=&dir=&page=` | The same |
| `POST /api/{kind}` and `PATCH /api/{kind}/{id}` | Create and update. A deal's update follows the stage rules. A deal's create and update answer `{ deal, notice }` |
| `GET /api/{kind}/{id}` | One record, with its linked records, the counts the delete confirmation needs, and `created_by` and `updated_by` as `{ id, name }` |
| `DELETE /api/{kind}/{id}` | Delete, following the delete rules in each area file |
| `GET /api/{kind}/options?q=` | Up to 20 `{ id, name }` pairs for the form's pickers, matching on the name only. A contact option also has its organization's id and name |
| `GET /api/organizations/industries` | The industries in use, for the form's suggestions |
| `GET /api/contacts/{id}/timeline` and `GET /api/deals/{id}/timeline` | The timeline entries. An activity's entry has `created_by` as `{ id, name }` |
| `POST /api/activities`, `PATCH /api/activities/{id}`, `DELETE /api/activities/{id}` | Activities, including marking a follow-up done |
| `GET /api/pipeline` | Every deal by column, in order, with the totals of each column and of the board |
| `POST /api/deals/{id}/move` with `{ stage, index }` | Moves a card. Returns `{ board, notice }` |
| `GET /api/dashboard` | Every figure on the dashboard, in one call |
| `GET /api/counts` | The side menu's counts, as `{ organizations, contacts, deals, open_deals }` |

`{kind}` is `organizations`, `contacts` or `deals`. Each table accepts only the sort keys of its own columns, and sorting always ends with the id so pages don't overlap. A page number past the last page returns the last page. An organization's website that isn't an `http` or `https` address is refused with `invalid_url`. A request body that names `created_by` or `updated_by` has them ignored.

A **notice** is `{ became_customer: { id, name } | null, offer_close_today, today }`. It tells the frontend to say that a contact became a customer, and whether to offer **Set close date to today** (decision 7), which sends back that `today`.

**Other people's changes.** The screens don't update live. Another person's change shows on a screen the next time it fetches its data: after a refresh, or after a change of the person's own, which refreshes the cached responses ([`speed.md`](speed.md)). A record someone else deleted shows "Page not found" when opened, and a save to it gets a 404.

The API's OpenAPI schema and the TypeScript types generated from it (`frontend/src/shared/api/openapi.json` and `schema.d.ts`) are kept in git, so the frontend builds and type-checks without the backend running.
