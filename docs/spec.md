# Spec: Accountable

This spec describes Accountable as it stands today: what it's for, how it behaves and how it looks. It is the source of truth for the whole product. When code and this spec disagree, one of them is wrong.

The spec is in two parts. This file sums up the whole product, defines the words the rest of the spec uses, and lists the area files. The detail lives in one file per area in `docs/specs/`, listed under [Areas](#areas). Read this file first, then the area files a change touches.

A change to the product is proposed in its own folder, `docs/changes/<branch name>/`, with an `intent.md` and a `plan.md`, and updates this spec on its branch, this file and every area file it affects, so that, once merged, the spec still describes everything the product does. The look follows the brand skill (`.claude/skills/brand/SKILL.md`), and the stack follows `docs/TECH_STACK.md`.

## The problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## What Accountable is

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for a small team, shared on the web: a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

Everyone on the team signs in and works on the same data, and each record shows who added it. It has five sections (Dashboard, Organizations, Contacts, Deals and Pipeline), four kinds of record (organizations, contacts, deals and activities), stage-change entries written by the app, a search box that finds any organization, contact or deal, a user menu with the theme and signing out, an English and Spanish interface, a light and a dark mode that can also follow the device, realistic sample data, and a command that resets the data to it. Every screen meets WCAG 2.1 AA, the pipeline included with the keyboard alone, and loads in under a second.

### Who uses it

- A small sales team, each person signed in with their own email and password, using Accountable in a browser every day, in English or Spanish. Everyone can do everything: there are no roles.
- People are added to the team in Supabase's dashboard, by whoever runs Accountable.
- In a first year of use they build up hundreds of records: up to about 1,000 contacts and a few hundred deals.
- The data and sign-in live in Supabase, and the app runs on Render. No other systems are involved.

### Constraints

- The technology in `docs/TECH_STACK.md`.
- It deploys to Render's free plan as one web service, and also runs on a computer with one documented command that works on Mac, Linux and Windows.
- It needs an internet connection, to reach Supabase. The tests don't, and never touch Supabase.
- Nobody sees or changes any data without signing in. The backend checks the session on every request and takes the person from it, never from the request.
- Every change is kept: it's still there after a browser refresh, and every time the app starts it shows every change made before, by anyone on the team.
- One documented command resets the data to the sample data, after asking first, since the whole team shares it.
- Every screen loads in under a second with the sample data.

### Not in Accountable yet

- roles and permissions: everyone who can sign in can do everything
- signing up in the app, signing in with Google or a magic link, and resetting a password
- a history of who did what, beyond who added each record and who changed it last
- seeing another person's changes without a refresh
- moving the data in a local SQLite file to Supabase
- a layout for phones
- AI features
- email, calendar or phone integrations
- currencies other than US dollars
- reports beyond the dashboard
- tags or custom fields
- changing the pipeline stages or their usual probabilities
- importing or exporting data
- languages other than English and Spanish, and translating the records themselves

## Words used in this spec

- **Open deal**: a deal in New, Qualified, Proposal or Negotiation.
- **Late deal**: an open deal whose close date is before today. Won and Lost deals are never late.
- **Expected revenue**: a deal's value times its probability of close. For a group of deals, it's the sum of their expected revenue. Each figure on screen is worked out from that sum and rounded once, with halves going up, so column figures can add up to $1 more or less than the board's total.
- **Today**: the local date on the computer running the backend, or in the zone set by `ACCOUNTABLE_TIMEZONE`, which the deployed app sets for the whole team. The backend works it out, sends it with the dashboard, pipeline, timeline and deal responses, and the frontend never sends its own.
- **Overdue follow-up**: an activity with a follow-up date before today that isn't done.
- **Upcoming follow-up**: one that isn't done, due between today and 7 days from now.
- **Person**: someone on the team who can sign in. Their **name** is the full name in their Supabase user metadata, or the part of their email before the @ (decision 19).
- **Added by**: the person who created a record or activity. The sample data is added by "Sample data".

## Areas

| File | What it covers |
|---|---|
| [`specs/decisions.md`](specs/decisions.md) | The 23 numbered decisions that settle questions the rest of the spec depends on ("decision 7" anywhere in the spec is one of these) |
| [`specs/data-and-api.md`](specs/data-and-api.md) | The database, the `users` table, who added and changed each record, indexes and search text, and the JSON API: the session check, every endpoint, errors, the `Host` check, the notice and the generated types |
| [`specs/account.md`](specs/account.md) | Signing in: who can, the sign-in screen, staying signed in, the user menu, signing out, and signing in without Supabase for the tests |
| [`specs/frame.md`](specs/frame.md) | The app's frame: the side menu, the top bar, the page header, the content, the URL's state and "Page not found" |
| [`specs/search.md`](specs/search.md) | The top bar's search box: what it finds, its results, the keyboard and its API |
| [`specs/records.md`](specs/records.md) | What organizations, contacts and deals share: tables, sorting, record pages, forms and dialogs, and deleting |
| [`specs/organizations.md`](specs/organizations.md) | Organizations: their database table, deleting, their list, record page and form |
| [`specs/contacts.md`](specs/contacts.md) | Contacts: their database table, statuses, deleting, their list and its status filter, record page and form |
| [`specs/deals.md`](specs/deals.md) | Deals: their database table, the `stage_changes` table, the stages, the stage rules, deleting, their list, record page and form |
| [`specs/activities.md`](specs/activities.md) | Activities and timelines: the `activities` database table, deleting, timelines, logging an activity and a timeline entry |
| [`specs/pipeline.md`](specs/pipeline.md) | The pipeline: card order, columns, cards, dragging, the keyboard and winning or losing |
| [`specs/dashboard.md`](specs/dashboard.md) | The dashboard: its header, tiles, charts and lists |
| [`specs/language.md`](specs/language.md) | English and Spanish: the switcher, the stored choice, what's translated and its checks |
| [`specs/dark-mode.md`](specs/dark-mode.md) | Light and dark mode: the theme choice in the user menu, System, the stored choice, what follows the mode and where the colors live |
| [`specs/accessibility.md`](specs/accessibility.md) | WCAG 2.1 AA: contrast, focus, keyboard, structure, forms, charts, motion and its checks |
| [`specs/speed.md`](specs/speed.md) | How every screen shows its data in under a second |
| [`specs/commands.md`](specs/commands.md) | The npm scripts: `dev`, `dev:hot`, `dev:local`, `start`, `seed`, `test` and `api:types` |
| [`specs/deployment.md`](specs/deployment.md) | Supabase and its settings, Render and `render.yaml`, and the health check |
| [`specs/sample-data.md`](specs/sample-data.md) | The sample data and the larger data set for the speed tests |
| [`specs/tests.md`](specs/tests.md) | What Vitest, pytest and Playwright check, and the check by eye before a change is done |
| [`specs/design.md`](specs/design.md) | The look: the mockup, feel, fonts, colors, shape and space, components and writing |
| [`specs/architecture.md`](specs/architecture.md) | How the code is laid out by business area, and the libraries it uses |
