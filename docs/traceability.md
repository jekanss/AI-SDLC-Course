# Traceability: the Accountable MVP

Every requirement in `docs/intent.md` and `docs/spec.md` has an ID here, and so does each part of the foundation that `docs/plan.md` adds (the FN rows). Each row also gives:

- the phase in `docs/plan.md` that builds the requirement
- the tests or checks that prove it
- its status

Test files are named as in the plan's Proof section:

- `test_*` files are pytest, in `backend/tests/`
- `*.test.ts(x)` files are Vitest, in `frontend/src/`
- `*.spec.ts` files are Playwright, in `e2e/`

**Status:**

- **Planned**: covered by the plan, not built yet
- **Proved**: built, and its tests pass
- **Checked**: built, and checked by a person, for rows whose proof is by eye or by review

The build sets each phase's rows to Proved or Checked at the end of that phase. The MVP is done when no row is still Planned.

Phases 1 to 9 are built: the backend, the app's frame, the tables, forms, record pages and timelines, the pipeline, and the dashboard. Phase 10's tests are written and pass (2026-11-27). The rows their tests prove are Proved. Rows that also need a check by eye, a run with the network off, or the walk-through by a person are still Planned.

**Sources:**

- **Intent**: a section of `docs/intent.md`
- **Spec**: a section of `docs/spec.md` or of its area files in `docs/specs/`
- **D1 to D14**: the decisions in `docs/specs/decisions.md`
- **Plan**: a section of `docs/plan.md`

## Success criteria (from the intent)

| ID | Requirement | Covered by | Proof | Status |
|---|---|---|---|---|
| SC-1 | Start with the one documented command, open it in a browser, and land on the dashboard with sample data on every screen | CM-1, SD-1 to SD-8, FR-9 | `start.spec`, `restart.spec`, the Phase 1 and 10 runs, the walk-through | Planned |
| SC-2 | Organizations, contacts and deals can be added, searched, sorted, edited and deleted. Changes are kept after a refresh and a restart, deleting asks first, and the reset brings back the sample data | TB-1 to TB-8, FM-1 to FM-8, IC-4, CM-3 | `records.spec`, `restart.spec`, pytest record tests | Planned |
| SC-3 | Contacts filtered by status, linked records on each page, the delete rules, 25 rows a page, and search and sort across all records | TB-9, RP-1 to RP-3, RU-12 to RU-16, TB-5 | `records.spec`, `test_listing`, `test_schema` | Planned |
| SC-4 | The pipeline: a drag changes stage and probability, cards stay where dropped, the totals change at once, a deal can be added in a column, late deals stand out, Won and Lost are left out of the totals, and winning makes the contact a customer | PL-1 to PL-14, RU-5 to RU-11 | `pipeline.spec`, `keyboard.spec`, `test_pipeline`, `test_stage_rules` | Planned |
| SC-5 | Activities and stage changes in timelines, newest first, a deal's entries on its main contact's timeline, and follow-ups on the dashboard until done | RU-17 to RU-20, RP-4 to RP-8, DB-14, DB-15 | `timeline.spec`, `test_timeline`, `test_activities` | Proved |
| SC-6 | The dashboard's figures match the data and reflect changes, over 12 months | DB-1 to DB-18 | `dashboard.spec`, `test_dashboard` | Proved |
| SC-7 | Sharp, modern, professional and on brand. A stunning dashboard with a line chart, a bar chart and a pipeline visual | DS-1 to DS-15, DB-10 to DB-13 | Mockup comparison and `screens.spec` by eye, `a11y.spec` | Planned |
| SC-8 | Every screen switches to Spanish and back with nothing left untranslated, the choice survives a refresh and a restart, and every screen is checked by eye in both languages | LG-1 to LG-9 | `language.spec`, `restart.spec`, `i18n.test`, screenshots by eye | Planned |
| SC-9 | WCAG 2.1 AA on every screen, and every action works with the keyboard alone | AX-1 to AX-9, PL-10 to PL-12 | `a11y.spec`, `keyboard.spec` | Planned |
| SC-10 | Every screen loads in under a second with the sample data | SP-1 to SP-5 | `speed.spec`, `test_speed` | Proved |
| SC-11 | Used end to end in a real browser, every screen checked by eye, with no console errors | All of the above | The walk-through in Phase 10, and the console check in every e2e test | Planned |

## Constraints and context (from the intent)

| ID | Requirement | Source | Phase | Proof | Status |
|---|---|---|---|---|---|
| IC-1 | Built with the stack in `docs/TECH_STACK.md` | Intent: Constraints | 1–10 | By review at the Deploy stage | Planned |
| IC-2 | One documented command that works on Mac, Linux and Windows | Intent: Constraints | 1 | Phase 1 run on Windows, `restart.spec`. CI runs `npm run check:quick` on Linux, without the end-to-end tests, so `restart.spec` goes untried there. Mac goes untried (plan, risk 16) | Planned |
| IC-3 | Needs no internet connection to use | Intent: Constraints | 1, 6 | e2e fixture fails on any request outside localhost; network-off runs in Phases 1 and 10 | Planned |
| IC-4 | Every change is kept after a refresh and after a restart | Intent: Constraints | 3–8 | `records.spec`, `pipeline.spec`, `restart.spec` | Proved |
| IC-5 | One documented command resets the data to the sample data | Intent: Constraints | 2 | `test_seed`, `records.spec` | Planned |
| IC-6 | Every screen loads in under a second | Intent: Constraints | 5, 10 | `speed.spec`, `test_speed` | Proved |
| IC-7 | Nothing from the "Not in the MVP" list | Intent: Constraints | 1–10 | By review at the Deploy stage | Planned |
| IC-8 | Light mode, for a laptop or desktop screen | Intent: Look and feel | 6–9 | `screens.spec` at 1440 and 1280 px, by eye | Planned |
| IC-9 | Copes with the first year's volume: about 1,000 contacts and a few hundred deals | Intent: Affected users | 5 | `test_speed` on the large data set | Proved |
| IC-10 | The look follows the brand guidelines, which take priority | Intent: Look and feel | 6–9 | DS rows | Planned |

## Decisions (from the spec)

| ID | Requirement | Phase | Proof | Status |
|---|---|---|---|---|
| D1 | The fonts are served by the app from `@fontsource`, with nothing loaded from Google | 6 | e2e off-localhost check, `screens.spec` font check | Proved |
| D2 | `npm run dev` installs what's missing, creates and seeds the database, starts both servers and opens the browser. Later runs need no internet. The prerequisites are Node 24 or later and uv | 1 | Phase 1 runs, including one with the network off; `restart.spec` | Planned |
| D3 | Stage colors: New Cerulean, Qualified Marigold, Proposal Coral, Negotiation Midnight, Won Sea Green, Lost grey. Raspberry is kept for late, overdue and delete | 6, 8, 9 | `stages.test`, screenshots by eye | Planned |
| D4 | Contrast: text uses the dark shades, solid Cerulean and Raspberry fills carry only large bold text, chart marks in bright colors carry labels, and every chart has a table view | 6–9 | `a11y.spec`; `dashboard.spec` (labels, Table buttons); `ChartPanel.test` | Proved |
| D5 | Spanish is `es-419`. Money is in whole US dollars (`$12,500` / `USD 12,500`), shortened on tiles (`$1.3M` / `USD 1.3 M`), with the full amount in the tooltip and accessible name | 6, 9 | `format.test`, `Tile.test`, `language.spec` | Proved |
| D6 | Dates are picked with `react-day-picker`, translated with `date-fns`, and typed dates are read in the app's language | 7 | `dates.test`, `keyboard.spec` (calendar), `language.spec` (calendar) | Proved |
| D7 | Won and lost deals count by close date. After a move to Won or Lost with a close date that isn't today, **Set close date to today** is offered | 3, 7, 8 | `test_stage_rules`, `test_dashboard`, `DealForm.test`, `pipeline.spec` (Won and Lost) | Proved |
| D8 | The funnel: each deal reaches every stage up to the furthest open stage it has been in. Won reaches all of them, and only deals created in the last 12 months count | 2, 5 | `test_rules`, `test_dashboard` | Proved |
| D9 | A contact's timeline includes the entries of the deals where it's the main contact, labelled with the deal. They move when the main contact changes | 4 | `test_timeline`, `timeline.spec` | Proved |
| D10 | A stage change in the deal form follows the same rules as a drag. A deal created in Won makes its contact a customer, and leaving Won keeps the contact a customer | 3, 7 | `test_stage_rules`, `DealForm.test`, `pipeline.spec` (form) | Proved |
| D11 | Stage-change entries are stored as data and shown in the current language | 4, 7 | `Timeline.test`, `language.spec` | Proved |
| D12 | Search ignores case and accents, through a hidden `search_text` column | 2, 3 | `test_text`, `test_search`, `records.spec` | Proved |
| D13 | "Under a second" is measured on every screen by the e2e tests, and every API call answers in under 200 ms with 1,000 contacts and 300 deals | 5, 10 | `speed.spec`, `test_speed` | Proved |
| D14 | The side menu shrinks to icons and remembers that. Columns share the width and are at least 200 px wide, and narrower windows scroll sideways | 6, 8 | `SideMenu.test`, `pipeline.spec` (width) | Proved |

## Data model

| ID | Requirement | Phase | Proof | Status |
|---|---|---|---|---|
| DM-1 | One SQLite file, `data/accountable.db`, ignored by git. `ACCOUNTABLE_DB_PATH` replaces it | 1, 2 | `test_config`; `.gitignore` already has `*.db` | Proved |
| DM-2 | Tables defined with SQLAlchemy Core in `backend/crm/tables.py`, and created and changed by Alembic migrations, with no raw SQL beyond the SQLite connection's PRAGMAs and `BEGIN` | 2 | `test_migrations`, by review | Proved |
| DM-3 | Foreign keys switched on for every connection | 2 | `test_schema` | Proved |
| DM-4 | All the writes for one user action in a single transaction | 2–4 | `test_schema` (a failed transaction leaves nothing behind), `test_pipeline` | Proved |
| DM-5 | Dates stored as `YYYY-MM-DD`, and times as ISO 8601 with the local offset | 2 | `test_schema` | Proved |
| DM-6 | organizations: name required, 1 to 200 characters; website optional; industry free text; notes up to 5,000 characters | 2, 3 | `test_organizations` | Proved |
| DM-7 | The form adds `https://` to a website that lacks it | 7 | `OrganizationForm.test` | Proved |
| DM-8 | The form suggests industries already in use | 3, 7 | `test_organizations` (industries), `OrganizationForm.test` | Proved |
| DM-9 | contacts: name required; email must look like one; organization optional, set to null when it's deleted; status lead, qualified or customer, starting as lead | 2, 3, 7 | `test_contacts`, `test_schema`, `ContactForm.test` | Proved |
| DM-10 | deals: name required; organization and main contact optional, set to null when they're deleted; stage; value 0 to 1,000,000,000; probability 0 to 100; close date required; position | 2, 3 | `test_deals`, `test_schema` | Proved |
| DM-11 | activities: type note, call or email; description required, up to 5,000 characters; date required, today by default; follow-up date optional; done false by default | 2, 4 | `test_activities` | Proved |
| DM-12 | Done is shown only when there's a follow-up date | 7 | `Timeline.test` | Proved |
| DM-13 | Exactly one of `contact_id` and `deal_id` is set, and the activities go when their contact or deal is deleted | 2 | `test_schema`, `test_activities` | Proved |
| DM-14 | stage_changes: deal, from stage, to stage and time; deleted with their deal | 2 | `test_schema` | Proved |
| DM-15 | Indexes on every foreign key, on `deals(stage, position)`, on `activities(follow_up_date, done)` and on `search_text` | 2 | `test_schema` | Proved |
| DM-16 | `search_text`, `created_at` and `updated_at` set by the server | 2, 3 | `test_search`, record tests (updated_at) | Proved |

## Rules

| ID | Requirement | Phase | Proof | Status |
|---|---|---|---|---|
| RU-1 | Six stages in order, with English and Spanish names and usual probabilities of 10, 25, 50, 75, 100 and 0% | 2, 6 | `test_rules`, `stages.test`, `i18n.test` | Proved |
| RU-2 | Definitions of an open deal, a late deal and expected revenue | 2 | `test_rules` | Proved |
| RU-3 | "Today" is the backend's local date (see FN-5 for the time zone). The frontend never works it out | 1, 2, 4 | `test_clock`, plus `test_dashboard` and others with the clock fixed; by review | Proved |
| RU-4 | Definitions of overdue and upcoming follow-ups (up to 7 days ahead) | 2 | `test_rules`, `test_dashboard` | Proved |
| RU-5 | A stage change saves the new stage, with that stage's usual probability unless a different figure was sent | 3 | `test_stage_rules` | Proved |
| RU-6 | A stage change adds a stage-change row | 3 | `test_stage_rules` | Proved |
| RU-7 | Moving to Won makes the main contact a customer | 3 | `test_stage_rules`, `pipeline.spec` | Proved |
| RU-8 | The card goes where it was dropped, or to the top when the stage was changed in the form | 3, 4 | `test_stage_rules`, `test_pipeline`, `pipeline.spec` | Proved |
| RU-9 | Nothing else changes by itself, and a save without a stage change adds no entry | 3 | `test_stage_rules` | Proved |
| RU-10 | A probability set by hand is kept until the stage changes again | 3 | `test_stage_rules`, `pipeline.spec` | Proved |
| RU-11 | A move renumbers both columns, and a new deal goes to the top of its column | 3, 4 | `test_pipeline`, `test_deals` | Proved |
| RU-12 | Deleting an organization keeps its contacts and deals, with no organization, and the confirmation says so | 3, 7 | `test_organizations`, `deleteMessage.test`, `records.spec` | Proved |
| RU-13 | Deleting a contact deletes its activities and keeps its deals, with no main contact, and the confirmation says so | 3, 7 | `test_contacts`, `deleteMessage.test`, `records.spec` | Proved |
| RU-14 | Deleting a deal deletes its activities and stage changes, and the confirmation says so | 3, 7 | `test_deals`, `deleteMessage.test`, `records.spec` | Proved |
| RU-15 | Deleting an activity asks "Delete this call?" and touches nothing else | 4, 7 | `test_activities`, `deleteMessage.test`, `timeline.spec` | Proved |
| RU-16 | A count of zero leaves its sentence out of the confirmation | 7 | `deleteMessage.test` | Proved |
| RU-17 | Timelines are newest first, by date, then by creation time | 4 | `test_timeline`, `timeline.spec` | Proved |
| RU-18 | A deal's timeline shows its activities and stage changes | 4 | `test_timeline` | Proved |
| RU-19 | A contact's timeline shows its own activities, plus its deals' activities and stage changes | 4 | `test_timeline`, `timeline.spec` | Proved |
| RU-20 | Recent activity is the 10 newest entries of any kind, each linking to its record | 4, 9 | `test_timeline`, `dashboard.spec` | Proved |

## API

| ID | Requirement | Phase | Proof | Status |
|---|---|---|---|---|
| API-1 | JSON under `/api` on port 8000, with Vite on 5173 forwarding `/api` | 1 | `smoke.spec`, Phase 1 run | Planned |
| API-2 | Errors as `{ error: { code, fields } }`, which the frontend shows as messages in the current language | 3, 7 | `test_errors`, `i18n.test` (error codes), `DealForm.test` | Proved |
| API-3 | Lists of organizations, contacts (with a status filter) and deals, 25 a page, as `{ items, total, page, page_size }` | 3 | `test_listing` | Proved |
| API-4 | Create and update for each kind, with a deal's update following the stage rules | 3 | Record tests, `test_stage_rules` | Proved |
| API-5 | One record, with its linked records and the counts the delete confirmation needs | 3 | Record tests | Proved |
| API-6 | Delete, following the rules | 3 | Record tests | Proved |
| API-7 | Options: up to 20 `{ id, name }` pairs for the pickers | 3 | Record tests | Proved |
| API-8 | The timelines of contacts and deals | 4 | `test_timeline` | Proved |
| API-9 | Activities: create, update (including marking done) and delete | 4 | `test_activities` | Proved |
| API-10 | `GET /api/pipeline`: every deal by column, in order, with the column and board totals | 4 | `test_pipeline` | Proved |
| API-11 | `POST /api/deals/{id}/move` with `{ stage, index }`, returning the new board | 4 | `test_pipeline` | Proved |
| API-12 | `GET /api/dashboard`: every figure on the dashboard in one call | 5 | `test_dashboard`, `speed.spec` (one call) | Proved |
| API-13 | `GET /api/counts`: `{ organizations, contacts, deals, open_deals }` | 4 | `test_counts` | Proved |
| API-14 | Each table accepts only its own sort keys, the sort ends with the id, and a page past the last returns the last page | 3 | `test_listing` | Proved |

## The app's frame

| ID | Requirement | Phase | Proof | Status |
|---|---|---|---|---|
| FR-1 | Side menu 232 px wide, or 72 px shrunk, with the wordmark and tagline | 6 | `SideMenu.test`, screenshots by eye | Proved |
| FR-2 | The sections in two groups: Sales (Dashboard, Pipeline) and Records (Organizations, Contacts, Deals) | 6 | `SideMenu.test` | Proved |
| FR-3 | The number of open deals beside Pipeline, and each kind's total beside it, refreshed after each change | 6, 7 | `SideMenu.test`, `records.spec` (counts go up and down) | Proved |
| FR-4 | The language switcher and the shrink button at the bottom | 6 | `SideMenu.test`, `LanguageSwitcher.test` | Proved |
| FR-5 | Shrunk to icons, the menu hides the tagline, group names and counts, and the choice is remembered | 6 | `SideMenu.test` | Proved |
| FR-6 | A page header with the title, a line of context and the main button | 6–9 | `start.spec` | Planned |
| FR-7 | Content at most 1,440 px wide, with 32 px around it | 6 | Screenshots by eye | Planned |
| FR-8 | The URL holds the search, sort, page and filter, and a refresh or Back brings them back | 7 | `records.spec`, `DataTable.test` | Proved |
| FR-9 | An unknown address shows "Page not found", with a link to the dashboard | 6, 7 | `start.spec` (also an id that doesn't exist) | Proved |

## Dashboard

| ID | Requirement | Phase | Proof | Status |
|---|---|---|---|---|
| DB-1 | A greeting for the time of day, in both languages | 9 | `greeting.test` | Proved |
| DB-2 | The title, with today's date beside it | 9 | `dashboard.spec` | Proved |
| DB-3 | The summary line, with the overdue part in dark Raspberry, and its wording with nothing overdue or no open deals | 9 | `summary.test`, `dashboard.spec` | Proved |
| DB-4 | The **New deal** button | 9 | `dashboard.spec` | Proved |
| DB-5 | Open pipeline tile: total value, number of deals, and a bar split by stage | 5, 9 | `Tile.test`, `dashboard.spec`, `test_dashboard` | Proved |
| DB-6 | Expected revenue tile: total, "Weighted by probability", and a meter with its share in words | 5, 9 | `Tile.test`, `dashboard.spec`, `test_dashboard` | Proved |
| DB-7 | Won this month tile: revenue, number of deals, the change from last month, and two bars | 5, 9 | `Tile.test`, `dashboard.spec`, `test_dashboard` | Proved |
| DB-8 | Won in 12 months tile: revenue, deals won and lost, and a win-rate ring | 5, 9 | `Tile.test`, `test_dashboard` | Proved |
| DB-9 | The tiles' pictures are hidden from screen readers, and stay empty, with words saying so, when there's nothing to show | 9 | `Tile.test` | Proved |
| DB-10 | Revenue won line chart: 12 months including this one, the best month labelled, this month on a "so far" band, and a second line with the total and the best month | 5, 9 | `dashboard.spec`, `test_dashboard` | Proved |
| DB-11 | The funnel: a band per stage from New to Won, as wide as its value, in the stage's color, with the stage, value and number of deals beside it | 5, 9 | `test_dashboard`, `dashboard.spec` (labels) | Proved |
| DB-12 | Deals won month by month: won above the line in Cerulean, lost below in grey, each with its number | 5, 9 | `test_dashboard`, `dashboard.spec` (labels) | Proved |
| DB-13 | Open pipeline by stage: a bar with each stage's figures under its part, four equal columns when a part is too narrow, the totals, an **Open pipeline** link, and each stage opening the pipeline | 9 | `OpenPipelinePanel.test`, `dashboard.spec` | Proved |
| DB-14 | Follow-ups: overdue first, then the next 7 days, each with its date block, description, type, record, organization (or "Deal"), distance and Done | 5, 9 | `FollowUps.test`, `test_dashboard`, `timeline.spec` | Proved |
| DB-15 | Ticking Done removes a follow-up from the list, and an empty list says "Nothing due this week" | 9 | `FollowUps.test`, `timeline.spec` | Proved |
| DB-16 | Recent activity drawn as a timeline | 9 | `dashboard.spec` | Proved |
| DB-17 | Every chart has a **Table** button that swaps it for a table of the same figures | 9 | `ChartPanel.test`, `dashboard.spec` | Proved |
| DB-18 | The charts' tooltips can be reached with the keyboard | 9 | `dashboard.spec` (every chart, the funnel included, answers the arrow keys) | Proved |

## Tables

| ID | Requirement | Phase | Proof | Status |
|---|---|---|---|---|
| TB-1 | One search box that searches 250 ms after typing stops, ignoring case and accents, across every record | 3, 7 | `DataTable.test`, `test_search`, `records.spec` | Proved |
| TB-2 | The searched columns of each table, as in the spec | 3 | `test_search` | Planned |
| TB-3 | Clicking a heading sorts by it, clicking again reverses it, and the column shows an arrow and `aria-sort` | 7 | `DataTable.test`, `records.spec` | Proved |
| TB-4 | The default order is by name, or by close date for deals | 3 | `test_listing` | Planned |
| TB-5 | 25 rows a page, "1–25 of 148", Previous, Next and the page number. A new search or sort goes back to page 1 | 7 | `DataTable.test`, `records.spec` | Proved |
| TB-6 | Clicking a row opens the record, and Edit and Delete have labels for screen readers | 7 | `DataTable.test`, `records.spec` | Proved |
| TB-7 | Empty states: "No organizations yet" with **New organization**, and "Nothing matches" with **Clear search** | 7 | `DataTable.test`, `a11y.spec` | Proved |
| TB-8 | The columns of each table, as in the spec | 7 | `records.spec` | Proved |
| TB-9 | Contacts' status filter: All, Lead, Qualified and Customer, each with its count | 3, 7 | `test_listing`, `DataTable.test`, `records.spec` | Proved |
| TB-10 | In Deals, a late deal's close date is in dark Raspberry, with a "Late" badge | 7 | `records.spec` | Proved |

## Record pages and activities

| ID | Requirement | Phase | Proof | Status |
|---|---|---|---|---|
| RP-1 | Organization page: details, website opening in a new tab, Edit, Delete, and panels of its contacts and deals, each with a button that adds one already linked | 7 | `records.spec` | Proved |
| RP-2 | Contact page: details, status badge, organization link, Edit, Delete, its deals, and its timeline with **Log activity** | 7 | `records.spec`, `timeline.spec` | Proved |
| RP-3 | Deal page: stage badge, value, probability, expected revenue, close date with "Late", organization, main contact, Edit, Delete, and its timeline | 7 | `records.spec`, `timeline.spec` | Proved |
| RP-4 | Log activity, inline: Note, Call and Email toggles with Note chosen, the description, the date (today by default) and an optional follow-up. The entry appears at the top | 7 | `ActivityForm.test`, `timeline.spec` | Proved |
| RP-5 | A timeline entry: icon and type, relative date for 7 days and then a full date, the description, the follow-up with Done, the deal's name, Edit and Delete | 7 | `Timeline.test`, `format.test` | Proved |
| RP-6 | A stage change reads "Moved from Proposal to Negotiation", with both badges | 7 | `Timeline.test`, `pipeline.spec` | Proved |
| RP-7 | Activities can be edited and deleted | 4, 7 | `test_activities`, `timeline.spec` | Proved |
| RP-8 | A follow-up shows on the dashboard as a task until it's marked done | 5, 9 | `test_dashboard`, `timeline.spec` | Proved |

## Forms

| ID | Requirement | Phase | Proof | Status |
|---|---|---|---|---|
| FM-1 | Adding and editing open a dialog, and required fields say "required" in words as well as with an asterisk | 7 | `DealForm.test`, `OrganizationForm.test`, `ContactForm.test` | Proved |
| FM-2 | Organization form: name, website, industry and notes | 7 | `OrganizationForm.test`, `records.spec` | Proved |
| FM-3 | Contact form: name, email, phone, job title, a searchable organization picker that can be left empty, and status | 7 | `ContactForm.test`, `keyboard.spec` | Proved |
| FM-4 | Deal form: name, organization and main contact (searchable, optional), stage, value, probability and close date. From a column it starts at that stage, and a contact fills in an empty organization | 7, 8 | `DealForm.test`, `Column.test`, `pipeline.spec` | Proved |
| FM-5 | Errors appear under their field when the user leaves it and when they save | 7 | `DealForm.test` | Proved |
| FM-6 | A failed save keeps what was typed, and **Save** is disabled while saving | 7 | `DealForm.test`, `records.spec` | Proved |
| FM-7 | Escape and **Cancel** close without saving, asking "Discard changes?" first if something was typed | 7 | `DealForm.test` | Proved |
| FM-8 | After a save or delete, a short message confirms it and is read out by screen readers | 7 | `records.spec` (`status` region) | Proved |

## Pipeline

| ID | Requirement | Phase | Proof | Status |
|---|---|---|---|---|
| PL-1 | Header: title, the line about dragging and Space, the board's Open value, Expected revenue and Open deals, and **New deal**. Won and Lost are left out | 8 | `pipeline.spec`, `test_pipeline` | Proved |
| PL-2 | Six columns, one per stage, in stage order | 8 | `test_pipeline`, `start.spec` | Proved |
| PL-3 | A column's header: stage badge, number of deals, **+**, total value, and expected revenue, or "Not in the open totals" in Won and Lost | 8 | `Column.test` | Proved |
| PL-4 | Each column scrolls on its own | 8 | `pipeline.spec` (width) | Proved |
| PL-5 | A card: value, initials, name on up to two lines, organization, and close date with a calendar icon | 8 | `Card.test`, `initials.test`, screenshots by eye | Planned |
| PL-6 | A late card has a "Late" badge and its date in dark Raspberry | 8 | `Card.test`, `pipeline.spec` | Proved |
| PL-7 | Clicking a card opens the deal | 8 | `pipeline.spec` | Proved |
| PL-8 | A card can be dragged to any place in any column, the others make room, and a slot shows where it will land | 8 | `pipeline.spec` | Proved |
| PL-9 | The figures update as soon as the card is dropped, and the move is saved. If the save fails, the card goes back and a message says why | 8 | `pipeline.spec`, `pipelineMath.test` | Proved |
| PL-10 | Keyboard: Tab reaches each card, Space or Enter picks it up, the arrows move it within and between columns, Space or Enter drops it, and Escape puts it back | 8 | `keyboard.spec` | Proved |
| PL-11 | Every keyboard step is announced | 8 | `keyboard.spec` | Proved |
| PL-12 | A **Move** menu, opened by its button or M, with "Move to stage…", "Move up" and "Move down" | 8 | `MoveMenu.test`, `keyboard.spec` | Proved |
| PL-13 | Moving to Won shows "<contact> is now a customer" | 8 | `pipeline.spec` | Proved |
| PL-14 | After a move to Won or Lost, **Set close date to today** is offered when the close date isn't today | 8 | `pipeline.spec`, `test_stage_rules` | Proved |

## Language

| ID | Requirement | Phase | Proof | Status |
|---|---|---|---|---|
| LG-1 | The switcher at the bottom of the side menu, with EN and ES, labelled "Language" or "Idioma", and each option named in its own language | 6 | `LanguageSwitcher.test` | Proved |
| LG-2 | The choice is kept in local storage and survives a refresh, a browser restart and an app restart, with the frontend always on port 5173 | 6 | `LanguageSwitcher.test`, `language.spec`, `restart.spec` | Proved |
| LG-3 | The page's `lang` attribute follows the choice | 6 | `LanguageSwitcher.test`, `language.spec` | Proved |
| LG-4 | All interface text is in `en.json` and `es.json`, through `react-i18next` | 6–9 | `i18n.test`, `language.spec` (nothing left untranslated) | Proved |
| LG-5 | Numbers, money, dates and relative times are formatted with `Intl` in `en-US` or `es-419` | 6 | `format.test`, `language.spec` | Proved |
| LG-6 | The date picker follows the language | 7 | `dates.test`, `language.spec` | Proved |
| LG-7 | Records, the sample data included, are never translated. Statuses, stages and activity types are | 7 | `language.spec` | Proved |
| LG-8 | A unit test fails on a missing key or an empty value, and a missing key makes the app throw in tests | 6 | `i18n.test`, e2e console check | Proved |
| LG-9 | The app starts in English | 6 | `LanguageSwitcher.test`, `smoke.spec` | Proved |

## Accessibility

| ID | Requirement | Phase | Proof | Status |
|---|---|---|---|---|
| AX-1 | Contrast of 4.5:1 for text, and 3:1 for large text, controls and chart marks | 6–9 | `a11y.spec` | Planned |
| AX-2 | A visible focus ring: dark Cerulean, 2 px wide and 2 px outside, or Sea Green on the side menu | 6 | `keyboard.spec` (the ring shows, at least 2 px, on every kind of control); its color by eye in the walk-through | Planned |
| AX-3 | Dialogs keep the focus inside, and give it back when they close | 6 | `keyboard.spec` | Proved |
| AX-4 | Everything works with the keyboard alone, and "Skip to content" is the first Tab stop | 6–9 | `keyboard.spec` | Proved |
| AX-5 | One `h1` a page, `nav` and `main` landmarks, and document titles such as "Deals · Accountable" | 6 | `a11y.spec` | Proved |
| AX-6 | Every field has a visible label, and errors are linked to their fields and announced | 7 | `DealForm.test`, `a11y.spec` | Proved |
| AX-7 | Charts have text labels and a table view | 9 | `dashboard.spec`, `ChartPanel.test` | Planned |
| AX-8 | Motion is short, and off when the system asks for reduced motion | 6 | `a11y.spec` (reduced motion) | Proved |
| AX-9 | axe on every screen, in both languages, with no violations | 10 | `a11y.spec` | Proved |

## Speed

| ID | Requirement | Phase | Proof | Status |
|---|---|---|---|---|
| SP-1 | Every screen shows its data in under a second | 10 | `speed.spec` | Proved |
| SP-2 | Every API call answers within 200 ms with 1,000 contacts and 300 deals | 5 | `test_speed` | Proved |
| SP-3 | The dashboard and the pipeline each take one API call, and the counts one small call of their own | 6, 8, 9 | `speed.spec` (number of calls) | Proved |
| SP-4 | Tables fetch one page at a time | 7 | `speed.spec` | Proved |
| SP-5 | TanStack Query caches responses and refreshes them after each change | 6 | `records.spec` (counts refresh), by review | Proved |

## Commands

| ID | Requirement | Phase | Proof | Status |
|---|---|---|---|---|
| CM-1 | `npm run dev` runs `npm install` if needed and `uv sync`, creates and seeds a missing database, starts port 8000 and 5173, and opens `http://localhost:5173` | 1 | Phase 1 runs, `restart.spec` | Proved |
| CM-2 | Ctrl+C stops both servers | 1 | Phase 1 run, checked by hand on Windows | Planned |
| CM-3 | `npm run seed` replaces all the data with the sample data, works while the app is running, shows after a refresh, and keeps the language choice | 2 | `test_seed`, `records.spec` | Planned |
| CM-4 | `npm test` runs Vitest, pytest and Playwright in turn, and fails if any test fails | 1 | Phase 1 check with a test made to fail in each | Proved |
| CM-5 | The Playwright tests start their own servers on 8100 and 5273, with their own database through `ACCOUNTABLE_DB_PATH` | 1 | `test_config`; `playwright.config.ts` by review | Proved |
| CM-6 | The commands are npm scripts in the root `package.json`, with `frontend/` as a workspace | 1 | By review | Planned |
| CM-7 | `docs/STATUS.md` explains how to run the app | 10 | By review | Planned |

## Sample data

| ID | Requirement | Phase | Proof | Status |
|---|---|---|---|---|
| SD-1 | A fixed random seed, so the records are always the same, with every date relative to the day it runs | 2 | `test_seed` | Proved |
| SD-2 | About 30 organizations across technology, manufacturing, healthcare, retail, logistics and finance, with fictional names | 2 | `test_seed`; fictional names checked by eye | Planned |
| SD-3 | About 150 contacts: roughly half leads, a quarter qualified and a quarter customers, with a few without an organization | 2 | `test_seed` | Proved |
| SD-4 | About 90 deals of $2,000 to $250,000: about 30 won and 15 lost over 12 months, about 45 open across the four open stages, and 4 to 6 late | 2 | `test_seed` | Proved |
| SD-5 | Every deal has stage changes that make sense for its stage | 2 | `test_seed` | Proved |
| SD-6 | About 400 activities: 5 to 8 overdue follow-ups, 8 to 12 upcoming, and a few already done | 2 | `test_seed` | Proved |
| SD-7 | A larger set, 1,000 contacts and 300 deals, used only by the speed tests | 2, 5 | `test_speed` | Proved |
| SD-8 | The sample data covers 12 months, so the charts are full, and it is in English | 2 | `test_seed` (revenue in each month); English by eye | Planned |

## Design

| ID | Requirement | Phase | Proof | Status |
|---|---|---|---|---|
| DS-1 | Mockup C is the reference for the dashboard and the pipeline, and the spec's text wins where they differ | 9 | Mockup comparison by eye | Planned |
| DS-2 | White rounded panels with no outline, few colors, numbers that line up; no one-sided borders, no rule across the top, no gradients except the revenue fill | 6–9 | Screenshots by eye | Planned |
| DS-3 | Fonts served from `@fontsource` | 6 | e2e off-localhost check, `screens.spec` (fonts loaded) | Planned |
| DS-4 | The font sizes and weights in the spec's Fonts table | 6–9 | `screens.spec` (font check on key elements), by eye | Planned |
| DS-5 | The color tokens in the spec's Colors table | 6 | `stages.test`, `colors.test`, `a11y.spec`; `tokens.css` by review | Proved |
| DS-6 | Badge colors, Midnight for Negotiation only, and the Lost badge on white in its column header | 6, 8 | `a11y.spec`, by eye | Planned |
| DS-7 | Each stage uses the same color in its badge, its column header and every chart | 6–9 | `stages.test`, by eye | Planned |
| DS-8 | Contact status colors: Lead Cerulean, Qualified Marigold, Customer Sea Green | 6 | `stages.test` | Proved |
| DS-9 | Chart colors: the revenue line in `#05785A`, 2.5 px wide, with a 12% fill, the Midnight best-month pill, the `bg` band for this month, Cerulean won bars, grey lost bars, `line` gridlines and `ink-muted` axis text | 9 | By eye | Planned |
| DS-10 | The tiles' pictures and the follow-up date blocks in the spec's colors | 9 | By eye | Planned |
| DS-11 | A 4 px grid, 24 px inside and between panels, corners of 16, 12 and 10 px, the shadows, and a dragged card lifted and tilted by 2° | 6, 8 | By eye | Planned |
| DS-12 | Designed for 1440 px wide, and works down to 1280 px | 10 | `screens.spec` at both widths, `pipeline.spec` (width) | Planned |
| DS-13 | Each component as described in the spec's Components table | 6–9 | Screenshots by eye | Planned |
| DS-14 | The libraries in the spec's list, Alembic, Downshift and openapi-typescript included | 1–9 | By review | Planned |
| DS-15 | Short, plain labels with no exclamation marks, money always with its currency, and the Writing table's examples | 6–9 | `i18n.test`, `language.spec` | Planned |

## Foundation (from the plan)

These rows don't change what the MVP does. They make it a base that the Business OS can grow on.

| ID | Requirement | Source | Phase | Proof | Status |
|---|---|---|---|---|---|
| FN-1 | The code is grouped by business area. The CRM is in `backend/crm/` and `frontend/src/features/crm/`. `backend/core/` and `frontend/src/shared/` hold no business code and never import from an area | Plan: Files that change | 1–9 | By review. Day 4's checks can enforce the imports | Planned |
| FN-2 | Alembic migrations create and change the schema. The migrated schema matches `tables.py`, and running the migrations keeps every record | Plan: Phase 2, risk 17 | 1, 2 | `test_migrations`, `test_seed` | Proved |
| FN-3 | The frontend's API types are generated from FastAPI's OpenAPI schema, and stay in step with it | Plan: Phase 1 | 1, 3–6 | `test_openapi`, `schema.test` | Proved |
| FN-4 | The database is set by a URL. SQLite-only code lives only in `core/db.py`, and the column types and sorting work on SQLite and Postgres | Plan: Files that change, risk 18 | 1–3 | `test_config`, `test_migrations`, `test_schema` (stored formats); by review | Proved |
| FN-5 | `ACCOUNTABLE_TIMEZONE` sets the zone for "today" and "now", with the computer's zone when it's unset | Plan: choice 20 | 1 | `test_clock` | Proved |
| FN-6 | Every color is written only in `tokens.css`, with names by use, and charts and pictures read them through `useTokens()`. That leaves dark mode as a second set of values | Plan: Files that change | 6, 9 | `colors.test`, `stages.test` | Planned |

## Tests the spec asks for

| ID | Requirement | Phase | Proof | Status |
|---|---|---|---|---|
| TS-1 | Vitest: formatting helpers, the language files' keys, and the table, pipeline and form components with a mocked API | 6–9 | The Vitest files in the plan's Proof | Planned |
| TS-2 | pytest: each endpoint, the stage rules, the delete rules, renumbering, search, sort and paging with accents, the dashboard against hand-counted data, and response times | 2–5 | The pytest files in the plan's Proof | Proved |
| TS-3 | Playwright on Chrome: success criteria 1 to 10, drags and keyboard moves, persistence after a refresh and a restart, the language switch, axe on every screen in both languages, load times, and no console errors | 1–10 | The Playwright files in the plan's Proof | Planned |
