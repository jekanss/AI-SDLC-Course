# Spec: Data and API

Part of the Accountable spec. Start with [`docs/spec.md`](../spec.md): it sums up the product, defines the words the spec uses and lists every area file. "Decision N" refers to [`decisions.md`](decisions.md).

Each table's columns are in its area file: organizations, contacts and deals in theirs, `activities` in [`activities.md`](activities.md), and `stage_changes` in [`deals.md`](deals.md).

## Data model

The database is one SQLite file, `data/accountable.db`, which git ignores. Its tables are defined with SQLAlchemy Core in `backend/crm/tables.py`. Alembic migrations in `backend/migrations/` create them and carry every later change, so a new version of the app keeps the data already there. The migrations run when the API starts. Foreign keys are switched on for every connection. All the writes for one user action happen in a single transaction: a change takes the write lock up front (`BEGIN IMMEDIATE`) and waits its turn, so two changes at the same moment are both kept, and reads never wait for a change. Dates are stored as `YYYY-MM-DD`, and times as ISO 8601 with the local offset.

There are indexes on every foreign key, on `deals(stage, position)`, on `activities(follow_up_date, done)` and on each table's `search_text`.

**Search text** is refreshed when the record itself is saved, and when a linked name changes: renaming or deleting an organization refreshes its contacts and deals, and renaming or deleting a contact refreshes the deals where it's the main contact.

## API

The backend serves a JSON API under `/api`. It runs on port 8000, and the web server on port 5173 forwards `/api` to it. Errors come back as `{ "error": { "code": "...", "fields": { "name": "required" } } }`. The frontend turns the codes into messages in the current language. A request whose `Host` isn't `localhost`, `127.0.0.1` or `::1` gets a 400 with `invalid_host` (decision 15); `ACCOUNTABLE_ALLOWED_HOSTS` can widen the list.

| Method and path | What it does |
|---|---|
| `GET /api/organizations?q=&sort=&dir=&page=` | A page of 25, as `{ items, total, page, page_size }` |
| `GET /api/contacts?q=&status=&sort=&dir=&page=` | The same, with an optional status filter, plus `status_counts`, which follow the search but not the status filter |
| `GET /api/deals?q=&sort=&dir=&page=` | The same |
| `POST /api/{kind}` and `PATCH /api/{kind}/{id}` | Create and update. A deal's update follows the stage rules. A deal's create and update answer `{ deal, notice }` |
| `GET /api/{kind}/{id}` | One record, with its linked records and the counts the delete confirmation needs |
| `DELETE /api/{kind}/{id}` | Delete, following the delete rules in each area file |
| `GET /api/{kind}/options?q=` | Up to 20 `{ id, name }` pairs for the form's pickers, matching on the name only. A contact option also has its organization's id and name |
| `GET /api/organizations/industries` | The industries in use, for the form's suggestions |
| `GET /api/contacts/{id}/timeline` and `GET /api/deals/{id}/timeline` | The timeline entries |
| `POST /api/activities`, `PATCH /api/activities/{id}`, `DELETE /api/activities/{id}` | Activities, including marking a follow-up done |
| `GET /api/pipeline` | Every deal by column, in order, with the totals of each column and of the board |
| `POST /api/deals/{id}/move` with `{ stage, index }` | Moves a card. Returns `{ board, notice }` |
| `GET /api/dashboard` | Every figure on the dashboard, in one call |
| `GET /api/counts` | The side menu's counts, as `{ organizations, contacts, deals, open_deals }` |

`{kind}` is `organizations`, `contacts` or `deals`. Each table accepts only the sort keys of its own columns, and sorting always ends with the id so pages don't overlap. A page number past the last page returns the last page. An organization's website that isn't an `http` or `https` address is refused with `invalid_url`.

A **notice** is `{ became_customer: { id, name } | null, offer_close_today, today }`. It tells the frontend to say that a contact became a customer, and whether to offer **Set close date to today** (decision 7), which sends back that `today`.

The API's OpenAPI schema and the TypeScript types generated from it (`frontend/src/shared/api/openapi.json` and `schema.d.ts`) are kept in git, so the frontend builds and type-checks without the backend running.
