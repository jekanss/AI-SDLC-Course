# Spec: the Accountable MVP

This spec turns `docs/intent.md` into requirements and a design that can be built and tested. The intent says what we're building and why. This file says how it behaves and how it looks. The look follows the brand skill (`.claude/skills/brand/SKILL.md`), and the stack follows `docs/TECH_STACK.md`.

## Decisions

These were the gaps and conflicts found in `docs/intent.md` when this spec was written, each with the choice made for it. The owner accepted every one of them on 2026-11-26, so they are settled, and the rest of this spec follows them.

1. **Fonts and working offline.** The brand's fonts come from Google Fonts, but the app has to work with no internet connection. The app serves the same fonts itself, from the `@fontsource` npm packages, so nothing is loaded from Google at runtime.
2. **"One command" and the first run.** `npm run dev` normally needs `npm install` first, and uv needs to download Python 3.12 if it isn't installed. `npm run dev` therefore runs a small Node script with no dependencies of its own. It installs whatever is missing, creates and seeds the database if there isn't one, starts both servers and opens the browser. The first run needs an internet connection to download the dependencies, and later runs don't. The only prerequisites are Node 24 or later and uv. Google Chrome is needed only for the end-to-end tests.
3. **Six stages and five brand colors.** The brand gives five colors for things side by side, in order: Sea Green, Marigold, Coral, Cerulean and Raspberry. The pipeline has six stages, and Raspberry already means "needs attention". This spec colors the stages by meaning rather than by the brand's order:
   - New: Cerulean
   - Qualified: Marigold
   - Proposal: Coral
   - Negotiation: Midnight
   - Won: Sea Green
   - Lost: Sea Mist grey

   Raspberry is kept for late deals, overdue follow-ups and deleting.
4. **Contrast.** Some of the brand's pairs fall short of WCAG 2.1 AA, which the intent requires. I measured them:
   - White text on Cerulean is 3.96:1 and on Raspberry 3.62:1, below the 4.5:1 needed for normal text.
   - Sea Green (1.89:1), Marigold (1.62:1) and Coral (2.35:1) on white are too faint for text, as the brand itself says, and too faint for chart marks, which need 3:1.

   The fix: text and badges use the darker shades listed under [Colors](#colors). Solid Cerulean and Raspberry fills only carry text that is bold and at least 18.7px, or no text at all. Chart marks in the bright colors always carry a text label with their value, and every chart can be shown as a table.
5. **Which Spanish, and how money looks.** The intent asks for Spanish, without saying which variant. This spec uses Latin American Spanish (`es-419`), because the Spain variant (`es-ES`) writes `1500 US$` with no thousands separator. Money is always in US dollars, with no cents:
   - English: `$12,500`, shortened to `$1.3M` on dashboard tiles
   - Spanish: `USD 12,500`, shortened to `USD 1.3 M`

   The full amount is always in the tile's tooltip and accessible name.
6. **Date pickers and the app's language.** Chrome's built-in date field follows the browser's language, not the page's. A Spanish screen on an English Chrome would ask for `mm/dd/yyyy`. Dates are therefore picked with `react-day-picker`, translated with the `date-fns` locales, and typed dates are read in the app's language.
7. **Which month a won deal counts in.** The intent says the close date is edited by hand, even when a deal is won. If the user forgets, a deal won today with an expected close date next month would count in next month's figures, outside the dashboard's range. This spec counts won and lost deals by their close date, as the intent calls it the actual close date. When a deal moves to Won or Lost and its close date isn't today, a message appears with a **Set close date to today** button. Nothing changes unless the user presses it.
8. **What the funnel counts.** "How much value reaches each stage" isn't defined. Here, each deal reaches every stage up to the furthest open stage it has ever been in, based on its stage changes and its current stage. A deal in Won reaches every stage, Won included. A Lost deal counts up to the furthest open stage it reached before it was lost. The funnel covers deals created in the last 12 months.
9. **Which timeline an activity belongs to.** Each activity is logged on exactly one contact or one deal. A contact's timeline also shows the activities and stage changes of every deal where they are now the main contact, each one labelled with the deal's name. If a deal's main contact changes, those entries move to the new contact's timeline.
10. **Stage changes outside the pipeline.** Changing the stage in the deal form follows the same rules as dragging a card: a stage-change entry, the stage's usual probability, and a won deal's contact becoming a customer. In the form, picking a new stage fills in that stage's usual probability, which the user can still change before saving. A deal created directly in Won also makes its main contact a customer. Moving a deal out of Won leaves the contact as a customer, since nothing else changes by itself.
11. **Stage-change entries in two languages.** The intent says records aren't translated, but stage-change entries are written by the app. They are stored as data (the old stage, the new stage and the time) and shown in the current language: "Moved from Proposal to Negotiation" or "Pasó de Propuesta a Negociación".
12. **Search and accents.** SQLite ignores case only for unaccented letters, so searching for "alvaro" wouldn't find "Álvaro". Each record keeps a hidden search column, lowercased and without accents, which is updated on every save. Search then ignores both case and accents.
13. **What "loads in under a second" means.** This spec measures it as the time from following a link, or refreshing, to the screen showing its data, on the user's computer with the sample data, with the app already running. The end-to-end tests check it on every screen. The backend tests also check that each API call answers within 200 ms with the expected volume of the first year: 1,000 contacts and 300 deals.
14. **Six columns on a laptop.** Six columns side by side, plus the side menu, are tight on a 1280-pixel-wide screen. The side menu can shrink to icons, and it remembers that choice. Columns share the width equally and are never narrower than 200 px. On narrower windows the board scrolls sideways.

## Scope

In scope is everything in `docs/intent.md`:

- the five sections and the four kinds of record
- activities with follow-ups, and stage-change entries
- the English and Spanish interface
- WCAG 2.1 AA, including keyboard-only use of the pipeline
- sample data, the reset command, and data that's kept between sessions

The intent's "Not in the MVP" list stands as written.

## Requirements

### Words used in this spec

- **Open deal**: a deal in New, Qualified, Proposal or Negotiation.
- **Late deal**: an open deal whose close date is before today. Won and Lost deals are never late.
- **Expected revenue**: a deal's value times its probability of close. For a group of deals, it's the sum of their expected revenue.
- **Today**: the local date on the computer running the app. The backend works it out, and the frontend never sends it.
- **Overdue follow-up**: an activity with a follow-up date before today that isn't done.
- **Upcoming follow-up**: one that isn't done, due between today and 7 days from now.

### Data model

The database is one SQLite file, `data/accountable.db`, which git ignores. Its tables are defined with SQLAlchemy Core in `backend/`. Alembic migrations create them and carry every later change, so a new version of the app keeps the data already there. Foreign keys are switched on for every connection. All the writes for one user action happen in a single transaction. Dates are stored as `YYYY-MM-DD`, and times as ISO 8601 with the local offset.

**organizations**

| Column | Type | Rules |
|---|---|---|
| id | integer | primary key |
| name | text | required, 1 to 200 characters |
| website | text | optional; the form adds `https://` if it's missing |
| industry | text | optional, free text; the form suggests industries already in use |
| notes | text | optional, up to 5,000 characters |
| search_text | text | set by the server (decision 12) |
| created_at, updated_at | datetime | set by the server |

**contacts**

| Column | Type | Rules |
|---|---|---|
| id | integer | primary key |
| name | text | required, 1 to 200 characters |
| email | text | optional, must look like an email address |
| phone | text | optional |
| job_title | text | optional |
| organization_id | integer, nullable | foreign key, `ON DELETE SET NULL` |
| status | text | `lead`, `qualified` or `customer`; defaults to `lead` |
| search_text, created_at, updated_at | | set by the server |

**deals**

| Column | Type | Rules |
|---|---|---|
| id | integer | primary key |
| name | text | required, 1 to 200 characters |
| organization_id | integer, nullable | foreign key, `ON DELETE SET NULL` |
| contact_id | integer, nullable | the main contact; foreign key, `ON DELETE SET NULL` |
| stage | text | `new`, `qualified`, `proposal`, `negotiation`, `won` or `lost` |
| value | integer | whole US dollars, 0 to 1,000,000,000 |
| probability | integer | 0 to 100 |
| close_date | date | required; the expected close date while open, the actual one once Won or Lost |
| position | integer | the card's place in its column, where 0 is the top |
| search_text, created_at, updated_at | | set by the server |

**activities**

| Column | Type | Rules |
|---|---|---|
| id | integer | primary key |
| type | text | `note`, `call` or `email` |
| contact_id | integer, nullable | foreign key, `ON DELETE CASCADE` |
| deal_id | integer, nullable | foreign key, `ON DELETE CASCADE` |
| description | text | required, up to 5,000 characters |
| occurred_on | date | required; defaults to today |
| follow_up_date | date, nullable | optional |
| done | boolean | defaults to false; only shown when there's a follow-up date |
| created_at, updated_at | datetime | set by the server; `created_at` orders entries within a day |

A check constraint makes sure exactly one of `contact_id` and `deal_id` is set.

**stage_changes**

| Column | Type | Rules |
|---|---|---|
| id | integer | primary key |
| deal_id | integer | foreign key, `ON DELETE CASCADE` |
| from_stage, to_stage | text | stage keys |
| changed_at | datetime | set by the server |

There are indexes on every foreign key, on `deals(stage, position)`, on `activities(follow_up_date, done)` and on each table's `search_text`.

### Rules

**Stages.** The stages, in order, with their usual probability of close:

| Key | English | Spanish | Probability |
|---|---|---|---|
| new | New | Nuevo | 10% |
| qualified | Qualified | Calificado | 25% |
| proposal | Proposal | Propuesta | 50% |
| negotiation | Negotiation | Negociación | 75% |
| won | Won | Ganado | 100% |
| lost | Lost | Perdido | 0% |

**Changing a deal's stage**, from the pipeline or the deal form, does all of this in one transaction:

1. It saves the new stage. The probability becomes the new stage's usual probability, unless the form sent a different figure in the same save.
2. It adds a `stage_changes` row.
3. If the new stage is Won and the deal has a main contact, the contact's status becomes `customer`.
4. It puts the card at the place it was dropped in the new column, or at the top when the stage was changed in the form.

Nothing else changes by itself. Saving a deal without changing its stage adds no entry.

**A probability set by hand** is kept until the stage changes again.

**Pipeline order.** Moving a card renumbers the positions of the columns it left and joined, in the same transaction, so positions stay 0, 1, 2 and so on. A new deal goes to the top of its column.

**Deleting:**

| Deleting | What happens to linked records | What the confirmation says |
|---|---|---|
| An organization | Its contacts and deals stay, with no organization | "Delete Northwind Labs? Its 4 contacts and 2 deals will be kept, with no organization." |
| A contact | Its activities are deleted. Deals where it's the main contact stay, with no main contact | "Delete Ana Ruiz? This contact's 6 activities will be deleted. Their 2 deals will be kept, with no main contact." |
| A deal | Its activities and stage changes are deleted | "Delete Q3 Renewal? Its 5 activities will be deleted." |
| An activity | Nothing else | "Delete this call?" |

When a count is zero, its sentence is left out.

**Timelines** list entries newest first, by `occurred_on` for activities and `changed_at` for stage changes, then by creation time.

- A **deal's timeline** shows its activities and its stage changes.
- A **contact's timeline** shows its own activities, plus the activities and stage changes of the deals where it is the main contact (decision 9).
- The dashboard's **recent activity** shows the 10 newest entries of any kind, each linking to its record.

### API

The backend serves a JSON API under `/api`. It runs on port 8000, and Vite on port 5173 forwards `/api` to it. Errors come back as `{ "error": { "code": "...", "fields": { "name": "required" } } }`. The frontend turns the codes into messages in the current language.

| Method and path | What it does |
|---|---|
| `GET /api/organizations?q=&sort=&dir=&page=` | A page of 25, as `{ items, total, page, page_size }` |
| `GET /api/contacts?q=&status=&sort=&dir=&page=` | The same, with an optional status filter |
| `GET /api/deals?q=&sort=&dir=&page=` | The same |
| `POST /api/{kind}` and `PATCH /api/{kind}/{id}` | Create and update. A deal's update follows the stage rules |
| `GET /api/{kind}/{id}` | One record, with its linked records and the counts the delete confirmation needs |
| `DELETE /api/{kind}/{id}` | Delete, following the rules above |
| `GET /api/{kind}/options?q=` | Up to 20 `{ id, name }` pairs for the form's pickers |
| `GET /api/contacts/{id}/timeline` and `GET /api/deals/{id}/timeline` | The timeline entries |
| `POST /api/activities`, `PATCH /api/activities/{id}`, `DELETE /api/activities/{id}` | Activities, including marking a follow-up done |
| `GET /api/pipeline` | Every deal by column, in order, with the totals of each column and of the board |
| `POST /api/deals/{id}/move` with `{ stage, index }` | Moves a card. Returns the new board |
| `GET /api/dashboard` | Every figure on the dashboard, in one call |
| `GET /api/counts` | The side menu's counts, as `{ organizations, contacts, deals, open_deals }` |

`{kind}` is `organizations`, `contacts` or `deals`. Each table accepts only the sort keys of its own columns, and sorting always ends with the id so pages don't overlap. A page number past the last page returns the last page.

### The app's frame

Every screen has the same frame:

- **The side menu**, 232 px wide, or 72 px when shrunk to icons. It shows the wordmark and its tagline, then the five sections in two groups: **Sales** (Dashboard and Pipeline) and **Records** (Organizations, Contacts and Deals). Beside Pipeline is the number of open deals, and beside each kind of record its total. At the bottom are the language switcher and the button that shrinks the menu. Shrunk to icons, the menu hides the tagline, the group names and the counts.
- **The page header**: the page's title, a short line of context (such as "148 contacts"), and the page's main button (such as **New contact**).
- **The content**, at most 1,440 px wide, with 32 px of space around it.

The URL holds the state of each screen, including the search, sort, page and filter. A refresh or the browser's Back button brings back exactly what was on screen. Unknown addresses show a "Page not found" screen with a link to the dashboard.

### Dashboard

**The header**, from the top:

- a greeting for the time of day: "Good morning" before noon, "Good afternoon" until 6 pm, then "Good evening" ("Buenos días", "Buenas tardes", "Buenas noches")
- the page title, **Dashboard**, with today's date beside it
- one line that sums up the day: "You have 44 open deals worth $2,033,500, and 4 follow-ups are overdue." The overdue part is in dark Raspberry. With nothing overdue, the line ends "and nothing is overdue". With no open deals, it starts "You have no open deals".
- the **New deal** button, on the right

Then a row of four tiles. Each has a label with a small round icon, a large figure, a second line and a small picture:

| Tile | Figure | Second line | Small picture |
|---|---|---|---|
| Open pipeline | Total value of open deals | Number of open deals | A thin bar split into the four open stages by value, labelled "New" at its start and "Negotiation" at its end |
| Expected revenue | Total expected revenue of open deals | "Weighted by probability" | A meter of expected revenue as a share of the open value, with the share in words: "41% of open value" |
| Won this month | Revenue won this month | Number of deals, and the change from last month | Two bars, last month's and this month's revenue won, each with its month and amount |
| Won in 12 months | Revenue won over the last 12 months | "30 deals won · 15 lost" | A ring showing the win rate, won ÷ (won + lost), with the percentage in its middle |

The small pictures are hidden from screen readers, because every figure they show is also in words, in the tile or in the **Open pipeline by stage** panel. When a picture has nothing to show, such as with no open deals or no deals closed yet, it is left empty and its words say so.

Then the charts and lists:

- **Revenue won, month by month** (line chart, two thirds of the width): a smooth line with one point per month for the last 12 months, the current month included. Two points are marked: the best month, with its amount in a Midnight label, and the current month, with its amount, on a pale band labelled "so far". The panel's second line gives the total for the 12 months and names the best month.
- **The funnel** (one third): drawn as a funnel, with one band per stage from New to Won, each as wide as the value reaching that stage and in the stage's color. Beside each band are its stage, value and number of deals (decision 8).
- **Deals won, month by month** (bar chart, half): one bar per month, with the deals won above a center line in Cerulean and the deals lost below it in grey, each labelled with its number.
- **Open pipeline by stage** (half): one tall bar split into the four open stages by value. Under each part, lined up with it, are the stage's name and number of deals, its value and its expected revenue. When a part is too narrow for its words, the words underneath are shown as four equal columns instead. Below them are the open totals and an **Open pipeline** link. Clicking a stage opens the pipeline.
- **Follow-ups** (half): first the overdue ones, under "Overdue · 4", then those due in the next 7 days, under "Coming up · 4". Each shows its date as a small calendar block (the month over the day), its description, its type, the record it belongs to with that record's organization (or "Deal"), how far off it is ("7 days overdue", "Today", "Tomorrow" or the day of the week), and a **Done** checkbox. Ticking it removes the follow-up from the list. An empty list says "Nothing due this week".
- **Recent activity** (half): the 10 newest timeline entries, drawn as a timeline like a record's.

Every chart has a **Table** button that swaps it for a table of the same figures, and the charts' hover tooltips are also reachable with the keyboard.

### Tables: Organizations, Contacts and Deals

The three tables share their behaviour:

- **Search**: one search box, which searches 250 ms after the user stops typing. It looks for the text anywhere in the columns below, ignoring case and accents, across every record.
- **Sorting**: clicking a column heading sorts by it, and clicking again reverses the order. The sorted column shows an arrow and sets `aria-sort`. The default order is by name, or by close date for deals.
- **Pages**: 25 rows a page. The footer says "1–25 of 148" and has Previous and Next buttons and the page number. A new search or sort goes back to page 1.
- **Rows**: clicking a row opens the record. Each row ends with Edit and Delete buttons, which have their own labels for screen readers.
- **Empty states**: "No organizations yet" with a **New organization** button, or "Nothing matches 'acme'" with a **Clear search** button.

| Table | Columns | Searched columns |
|---|---|---|
| Organizations | Name, Industry, Website, Contacts, Deals | name, website, industry |
| Contacts | Name, Job title, Organization, Email, Phone, Status | name, email, phone, job title, organization's name |
| Deals | Name, Organization, Main contact, Stage, Value, Probability, Close date | name, organization's name, main contact's name |

- **Contacts** has a status filter above the table: All, Lead, Qualified and Customer, each with its count.
- In **Deals**, a late deal's close date is shown in dark Raspberry with a "Late" badge.

### Record pages

- **Organization**: its name, industry, website (opens in a new tab) and notes, with Edit and Delete buttons. Below them, two panels: its contacts (name, job title and status) and its deals (name, stage, value and close date). Each panel has a button that adds a record already linked to this organization.
- **Contact**: its details, status badge and organization link, with Edit and Delete buttons. Below them, the deals where it's the main contact, then its timeline with the **Log activity** form above it.
- **Deal**: its stage badge, value, probability, expected revenue, close date (with the "Late" badge if it's late), organization and main contact, with Edit and Delete buttons. Below them, its timeline with the **Log activity** form above it.

**Logging an activity.** The form is inline, above the timeline. It has the type (three toggle buttons, Note, Call and Email, with Note chosen), a description, the date (today by default) and an optional follow-up date. **Log activity** saves it, and the entry appears at the top of the timeline.

**A timeline entry** shows:

- the type's icon and name
- the date, as relative time for the last 7 days ("2 days ago") and a full date before that
- the description
- the follow-up date with its Done checkbox, if there is one
- the deal's name, when it comes from a deal (on a contact's timeline)
- Edit and Delete buttons for activities

A stage change shows "Moved from Proposal to Negotiation", with the two stage badges.

### Forms

Adding and editing open a dialog. Required fields are marked "required" in words, as well as with an asterisk.

- **Organization**: name, website, industry and notes.
- **Contact**: name, email, phone, job title, organization (a searchable picker that can be left empty) and status.
- **Deal**: name, organization, main contact (both searchable and both optional), stage, value in USD, probability in % and close date. A deal added from a pipeline column starts with that column's stage. Choosing a main contact who belongs to an organization fills in the organization if it's empty.

Errors appear under their field when the user leaves it and when they save. The dialog keeps what was typed if the save fails. **Save** is disabled while saving. Escape and **Cancel** close the dialog without saving. If something was typed, the dialog asks "Discard changes?" first.

After a save or a delete, a short message confirms it at the bottom of the screen ("Deal saved") and is read out by screen readers.

### Pipeline

- **The header** has the title, the line "Drag a card to change its stage, or pick it up with Space", and the board's totals in large figures: Open value, Expected revenue and Open deals, beside the **New deal** button. Won and Lost deals don't count towards them.
- **The columns.** There are six columns, one per stage, in stage order. Each column's header shows the stage's badge, the number of deals and a **+** button that adds a deal at that stage. Under them are the column's total value, in large figures, and its expected revenue, or "Not in the open totals" in Won and Lost. Each column scrolls on its own.
- **A card** starts with the deal's value, in large figures, beside the main contact's initials. Then come the deal's name (up to two lines), the organization, and the close date with a calendar icon. A late deal's card has a "Late" badge and its date in dark Raspberry. Clicking a card opens the deal.
- **Dragging.** A card can be dragged to any place in any column, and the other cards make room for it. An empty slot shows where it will land. When it's dropped, the board and its figures update straight away and the move is saved. If the save fails, the card goes back to where it was and a message explains why.
- **With the keyboard.** Tab reaches each card. Space or Enter picks the card up, the arrow keys move it within its column and between columns, Space or Enter drops it, and Escape puts it back. Every step is announced, for example "Picked up Q3 Renewal. Column Proposal, position 2 of 5". Each card also has a **Move** menu, opened with its button or with the M key, which offers "Move to stage…", "Move up" and "Move down".
- **Winning.** When a card moves to Won, a message says "Ana Ruiz is now a customer". If the close date isn't today, the message also offers **Set close date to today** (decision 7).

### Language

- **The switcher** sits at the bottom of the side menu and shows "EN" and "ES". Its label says "Language" or "Idioma", and each option's name is in its own language ("English", "Español").
- **Remembering the choice.** The choice is kept in the browser's local storage, so it survives a refresh, a browser restart and an app restart. The frontend always runs on port 5173 (`strictPort`), so the stored choice is always found. The page's `lang` attribute follows the choice.
- **What's translated.** All the interface text is in `frontend/src/i18n/en.json` and `es.json`, through `react-i18next`. Numbers, money, dates and relative times are formatted with the browser's `Intl` in `en-US` or `es-419`. The date picker follows the language too (decision 6).
- **What isn't.** Records are never translated, and that includes the sample data, which is in English. Statuses, stages and activity types are translated, because they're part of the interface.
- **Checks.** A unit test fails if one language file has a key the other lacks, or an empty value. In tests, a missing key makes the app throw.

### Accessibility

Every screen meets WCAG 2.1 AA:

- **Contrast.** The colors under [Design](#design) meet the minimums: 4.5:1 for text, and 3:1 for large text, controls and chart marks.
- **Focus.** It's always visible: a 2 px ring in dark Cerulean (`#0B6E8F`), 2 px outside the element, or Sea Green on the dark side menu. Dialogs keep the focus inside them and give it back when they close.
- **Keyboard.** Everything works with the keyboard alone, the pipeline included. A "Skip to content" link is the first thing Tab reaches.
- **Structure.** Each page has one `h1`, landmarks (`nav`, `main`) and a document title such as "Deals · Accountable".
- **Forms.** Every field has a visible label. Errors are linked to their fields and announced.
- **Charts.** They have text labels and a table view (decision 4).
- **Motion.** It is kept short, and it is switched off when the system asks for reduced motion.
- **Checks.** The end-to-end tests run `@axe-core/playwright` on every screen, in both languages, and fail on any violation.

### Speed

Every screen shows its data in under a second (decision 13). To get there:

- the dashboard and the pipeline each take one API call
- the side menu's counts take one small call of their own, which is cached and refreshed after each change
- tables fetch one page at a time
- the frontend caches responses with TanStack Query and refreshes them after each change

### Commands

All of these are npm scripts at the repo root:

- **`npm run dev`** runs `scripts/dev.mjs`, which:
  1. runs `npm install` if `node_modules` is missing
  2. runs `uv sync`
  3. creates and seeds the database if it doesn't exist
  4. builds the frontend, in about two seconds
  5. starts the FastAPI server on port 8000, and Vite on port 5173 serving the built frontend (`vite preview`)
  6. opens `http://localhost:5173`

  Ctrl+C stops both servers. The built frontend is what makes every screen load in under a second (decision 13): Vite's dev server sends each module separately, which took more than a second on each refresh.
- **`npm run dev:hot`** does the same with Vite's dev server instead of the build, so the page follows changes to the code. It is for working on the app, and its screens can take more than a second.
- **`npm run seed`** replaces all the data with the sample data. It can run while the app is running, and the app shows the new data after a refresh. The language choice is kept.
- **`npm test`** runs Vitest, pytest and the Playwright tests in turn, and fails if any test fails. The Playwright tests start their own servers on ports 8100 and 5273, with a database of their own in a temporary folder chosen through the `ACCOUNTABLE_DB_PATH` environment variable.

`docs/STATUS.md` will explain how to run the app once it can be run.

### Sample data

The seed script lives in `backend/` and uses a fixed random seed, so it always produces the same records. Every date is set relative to the day it runs, so the charts are always full.

- **About 30 organizations** across technology, manufacturing, healthcare, retail, logistics and finance, with fictional names that don't match real companies.
- **About 150 contacts**: roughly half leads, a quarter qualified and a quarter customers. A few have no organization.
- **About 90 deals**, from $2,000 to $250,000:
  - about 30 won and 15 lost, spread over the last 12 months
  - about 45 open, across the four open stages
  - 4 to 6 of the open deals late
  - every deal has stage changes that make sense for its stage
- **About 400 activities**:
  - 5 to 8 overdue follow-ups
  - 8 to 12 upcoming follow-ups
  - a few follow-ups already done

A second, larger data set, 1,000 contacts and 300 deals, is used only by the speed tests.

### Tests

- **Vitest**:
  - the formatting helpers (money, dates and relative time in both languages)
  - the language files' keys
  - the table, pipeline and form components with a mocked API
- **pytest**, on a temporary database:
  - each endpoint
  - the stage rules (probability, stage-change entries, a won deal's contact becoming a customer)
  - the delete rules
  - the pipeline renumbering
  - search, sorting and paging across all records, including accents
  - the dashboard's figures against hand-counted data
  - the response time of each endpoint with the larger data set
- **Playwright**, on Chrome:
  - each success criterion in `docs/intent.md`, the first ten of them
  - dragging cards and moving them with the keyboard
  - keeping changes after a refresh and after a server restart
  - the language switch
  - axe on every screen in both languages
  - load times
  - no errors in the browser's console

## Design

### The chosen mockup

On 2026-11-26 the owner compared three mockups of the dashboard and the pipeline in `docs/mockups/` and chose **Mockup C, "Bold"**: `docs/mockups/mockup-c-bold.html`, with its screenshot `mockup-c-bold.png` beside it. The owner liked it best of the three. It is also the most visual of the three, which suits the intent's ask for a dashboard that is visually stunning. Mockups A ("Calm") and B ("Compact") stay in the folder for reference only.

Mockup C is the reference for the look of the dashboard and the pipeline, and this spec has been updated to match it. Compared with the spec before the choice, Mockup C:

- groups the side menu into Sales and Records, with a count beside each section
- opens the dashboard with a large greeting and a one-line summary of the day
- gives each tile a bigger figure and a small picture
- draws the funnel as a funnel, and the deals lost below the deals won
- lines up the open pipeline's figures under their part of the bar
- shows follow-ups with a small calendar date, and recent activity as a timeline
- leads each pipeline column with its stage badge and total, and each card with its value

Where the mockup and this text differ, this text wins. The mockup's figures come from `docs/mockups/data.js` and are only examples.

### Feel

The app should feel calm and precise:

- plenty of white space and few colors on any one screen
- numbers that line up
- color only where it means something: a stage, a status, something late

Panels are white with rounded corners and no outline, on the pale page background. There are no one-sided borders on panels or cards, no rule across the top of the page, and no gradients except one soft fill under the revenue line.

### Fonts

The fonts are served by the app from `@fontsource` (decision 1).

| Use | Font | Size and weight |
|---|---|---|
| Page title | Instrument Sans | 28 px, 600 |
| Panel title | Instrument Sans | 18 px, 600 |
| Body, forms and table cells | Instrument Sans | 15 px, 400; labels 500 |
| Small text, table headings and badges | Instrument Sans | 13 px, 500 |
| Side menu group names ("Sales", "Records") | Instrument Sans | 12 px, 600, capitals |
| Tile figures | JetBrains Mono | 36 px, 600 |
| The pipeline's board totals | JetBrains Mono | 28 px, 600 |
| A pipeline column's total value | JetBrains Mono | 20 px, 600 |
| A pipeline card's value | JetBrains Mono | 17 px, 600 |
| Money, percentages and dates in tables and cards | JetBrains Mono | 14 px, 500, tabular figures, right-aligned in tables |
| The dashboard's greeting ("Good morning" or "Buenos días") | Instrument Serif, italic | 40 px |
| The wordmark's tagline ("Sales, kept in order") | Instrument Serif, italic | 22 px |

### Colors

| Token | Value | Use |
|---|---|---|
| `bg` | `#F0F4F5` | Page background |
| `panel` | `#FFFFFF` | Panels, cards and dialogs |
| `ink` | `#073B4C` Midnight | Text, and the side menu's background |
| `ink-muted` | `#4A6670` | Secondary text (6.1:1 on white, 5.5:1 on `bg`) |
| `ink-on-dark` | `#CDD8DB` Sea Mist | Text on the side menu (8.3:1) |
| `line` | `#E6EDEF` | Dividers between table rows, and input backgrounds |
| `primary` | `#06D6A0` Sea Green | Main buttons and the active menu item, with Midnight text (6.4:1) |
| `sea-green-text` | `#05785A` | Sea Green as text and lines on white (5.5:1) |
| `marigold-text` | `#8A5A00` | Marigold as text on white (5.9:1) |
| `coral-text` | `#A33F22` | Coral as text on white (6.4:1) |
| `cerulean-text` | `#0B6E8F` | Links, the focus ring and Cerulean as text (5.8:1) |
| `raspberry-text` | `#B81D4A` | Late and overdue text, and the Delete button's fill with white text (6.3:1) |

**Badges** use a pale tint of the color with the dark shade as text:

| Badge | Background | Text | Contrast |
|---|---|---|---|
| Sea Green | `#D7F8EF` | `#05785A` | 4.8:1 |
| Marigold | `#FFF1D1` | `#8A5A00` | 5.3:1 |
| Coral | `#FDE3DA` | `#A33F22` | 5.2:1 |
| Cerulean | `#D6ECF4` | `#0B6E8F` | 4.7:1 |
| Raspberry | `#FCDCE4` | `#B81D4A` | 5.0:1 |
| Grey | `#E6EDEF` | `#4A6670` | 5.2:1 |
| Midnight (Negotiation only) | `#073B4C` | `#FFFFFF` | 12.1:1 |

The grey badge would vanish on the grey pipeline column, so in the Lost column's header it sits on white instead (6.1:1).

**Where each color goes:**

- **Stages** (decision 3): New is Cerulean, Qualified Marigold, Proposal Coral, Negotiation Midnight, Won Sea Green and Lost grey. Each stage uses the same color in its badge, its column's header and its part of every chart.
- **Contact statuses**: Lead is Cerulean, Qualified Marigold and Customer Sea Green.
- **Charts**: the revenue line is `#05785A`, 2.5 px wide, with a flat 12% Sea Green fill under it. The best month's label is a Midnight pill with white text, and the current month sits on a `bg` band. The won bars are Cerulean `#118AB2` (4.0:1 on white), and the lost bars grey `#9AAEB4`, labelled. The funnel's bands and the open pipeline's bar use the stage colors, with their figures in words beside or under them (decision 4). Gridlines use `line`, and axis text uses `ink-muted`.
- **The tiles' small pictures**: the stage colors for the open pipeline's bar, and `sea-green-text` on a `line` track for the meter, this month's bar and the win-rate ring. Last month's bar is grey `#9AAEB4`.
- **Follow-ups**: an overdue one's calendar block is pale Raspberry `#FCDCE4` with `raspberry-text`, and an upcoming one's is `bg` with `ink`.

### Shape and space

- **Spacing**: on a 4 px grid, with 24 px inside panels and 24 px between them.
- **Corners**: 16 px on panels and dialogs, 12 px on cards, 10 px on buttons and inputs, and fully round on badges.
- **Shadows**: panels have `0 1px 2px rgba(7,59,76,.06), 0 8px 24px rgba(7,59,76,.05)`. A card being dragged lifts to a deeper shadow and tilts by 2°.
- **Size**: the screens are designed for 1440 px wide, and work down to 1280 px.

### Components

| Component | How it looks |
|---|---|
| Side menu | A Midnight panel the full height of the window. The wordmark is "Accountable" in Instrument Sans 700 with a small Sea Green mark, with the tagline under it. The items sit in two groups, each under its name. Each item has an icon from `lucide-react`, and its count, if it has one, at its right in JetBrains Mono 12 px. The active item has a Sea Green pill with Midnight text. At the bottom, the language switcher (a globe icon, then EN and ES side by side, with the chosen one on a Sea Mist pill) sits beside the shrink button |
| Main button | Sea Green, Midnight text, 40 px high |
| Second button | `line` background, Midnight text |
| Delete button | `raspberry-text` background, white text |
| Icon button | Transparent, with a `line` background on hover. Its label shows as a tooltip and is its accessible name |
| Inputs | 40 px high, `line` background, no border, `ink` text. On focus, the background turns white and the ring appears |
| Table | Inside a panel. The headings are in `ink-muted` small text and stay in place while scrolling. Rows are 52 px high, divided by `line`, with a pale `bg` on hover |
| Tile | A panel with its label in small text and a 30 px round icon in `bg` at the top right, its figure in JetBrains Mono, its second line in `ink-muted`, and its small picture at the bottom |
| Follow-up date | A 48 × 52 px block with 12 px corners: the month in small capitals over the day in JetBrains Mono |
| Pipeline column | A `#E6EDEF`-tinted area with 16 px corners. The header holds the stage's badge, its count in a white pill, the **+** button, the total value and the expected revenue |
| Pipeline card | A white card with 12 px of space inside: the value and the initials on the first line, then the name in 15 px 600, the organization in `ink-muted`, and the date. A stage is never shown with a colored edge |
| Drop slot | While a card is dragged, an empty slot the size of a card shows where it will land, with a 2 px `#9AAEB4` outline, 12 px corners and a pale white fill |
| Timeline | A thin `line` rail down the left, with a round icon for each entry, and the newest entry at the top. A stage change's icon is filled Midnight with a white arrow |
| Dialog | A 560 px panel on a Midnight backdrop at 40%, with the title at the top and **Cancel** and **Save** at the bottom right |
| Message | A Midnight pill at the bottom center with Sea Mist text and an optional action, lasting 5 seconds, or until the user moves on when there's an action |

### Libraries

Each of these is popular and keeps a lot of code out of the project, as `docs/TECH_STACK.md` asks:

- **Frontend**:
  - React Router for the pages
  - TanStack Query for the data
  - TanStack Table for the tables, with sorting and paging on the server
  - Recharts for the charts, including its funnel chart, and bars below the center line drawn as negative values
  - dnd-kit for the pipeline, with its keyboard support and announcements
  - Radix UI for the dialogs, menus, pickers, toggles and tooltips
  - Downshift for the searchable pickers, since Radix has no combobox
  - react-day-picker with date-fns for dates
  - react-hook-form with zod for the forms
  - react-i18next for the two languages
  - lucide-react for the icons
  - `@fontsource` for the fonts
  - openapi-typescript, which generates the API's TypeScript types from FastAPI's OpenAPI schema
- **Backend**:
  - FastAPI with Pydantic, served by Uvicorn
  - SQLAlchemy Core with SQLite
  - Alembic for the database migrations
- **Tests**:
  - Vitest with Testing Library
  - pytest with FastAPI's test client
  - Playwright Test with `@axe-core/playwright`

### Writing

Labels are short and plain, with no exclamation marks and no jargon. Buttons say what they do: **New deal**, **Log activity**, **Save**, **Delete**. Money is always shown with its currency. Some examples of the two languages side by side:

| English | Spanish |
|---|---|
| Open pipeline | Pipeline abierto |
| Expected revenue | Ingresos esperados |
| Follow-ups | Seguimientos |
| Log activity | Registrar actividad |
| Late | Atrasado |
| Nothing due this week | Nada pendiente esta semana |
| Sales · Records | Ventas · Registros |
| Overdue · Coming up | Atrasados · Próximos |
| You have 44 open deals worth $2,033,500, and 4 follow-ups are overdue. | Tienes 44 negocios abiertos por USD 2,033,500 y 4 seguimientos atrasados. |
| Delete Q3 Renewal? Its 5 activities will be deleted. | ¿Eliminar Q3 Renewal? Se eliminarán sus 5 actividades. |

## How the spec meets the success criteria

| Criterion in `docs/intent.md` | Where this spec covers it |
|---|---|
| 1. Start with one command and land on the dashboard | Commands, Sample data, decision 2 |
| 2. Add, find, sort, edit and delete, and keep every change | Tables, Forms, Data model, Commands |
| 3. Filters, linked records, delete rules and paging | Tables, Record pages, Rules |
| 4. The pipeline | Pipeline, Rules, decision 10 |
| 5. Timelines and follow-ups | Record pages, Rules, Dashboard, decision 9 |
| 6. The dashboard's figures | Dashboard, decisions 7 and 8 |
| 7. Sharp, modern and on brand | Design |
| 8. The language switcher | Language, decisions 5, 6 and 11 |
| 9. WCAG 2.1 AA and the keyboard | Accessibility, decision 4 |
| 10. Under a second | Speed, decision 13 |
| 11. Used end to end in a real browser | Checked by a person before the MVP is called done. The Playwright tests cover the same paths but don't replace it |
