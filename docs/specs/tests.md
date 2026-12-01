# Spec: Tests

Part of the Accountable spec. Start with [`docs/spec.md`](../spec.md): it sums up the product, defines the words the spec uses and lists every area file. "Decision N" refers to [`decisions.md`](decisions.md).

Every unit test, in Vitest and pytest, runs in under a second on the owner's computer, since CI runs on a much slower machine. No test touches Supabase or needs an internet connection, and CI needs no secrets: the tests sign in with local sign-in (decision 20), on SQLite.

- **Vitest**:
  - the formatting helpers (money, dates and relative time in both languages)
  - the language files' keys
  - that color values are written only in `tokens.css`, and that the dark set has every token the light set has
  - the theme choice in the user menu, System following the device, and the stored choice
  - the sign-in screen, its errors and the session ending
  - the search box: grouping, highlighting the match, the keyboard and Escape
  - the table, pipeline and form components with a mocked API
- **pytest**, on a temporary database:
  - each endpoint
  - the stage rules (probability, stage-change entries, a won deal's contact becoming a customer)
  - the delete rules
  - the pipeline renumbering
  - search, sorting and paging across all records, including accents
  - the dashboard's figures against hand-counted data
  - two changes at the same moment, and the `Host` check, the deployed address included
  - every route refusing a missing, wrong, expired or other project's token, apart from `config` and `health`, and local sign-in refused unless switched on and on `localhost`
  - `created_by` and `updated_by` taken from the token, never from the request, and the `users` row following the token's name
  - search on the name in any case and without accents, and the same answers on SQLite as the rules say Postgres gives
  - the response time of each endpoint with the larger data set
- **Playwright**, on Chrome:
  - every section and action in the spec, the way a salesperson would use them
  - dragging cards and moving them with the keyboard
  - keeping changes after a refresh and after a server restart
  - the language switch, and no English left on a Spanish screen
  - signed out, every page showing the sign-in screen and every API route answering 401; signing in landing on the page asked for; signing out
  - who added each record and activity
  - the top bar's search finding an organization, a contact and a deal by part of a name, in any case, with the mouse and the keyboard
  - the theme choices, the choice kept after a refresh, and System following an emulated device setting
  - that the dashboard's charts and pictures draw only with the tokens' colors, in both modes and with each chart's tooltip open, so a default color of Recharts' own can't show
  - that no word in the dashboard's charts runs into another or out of its panel, in English at 1440 px and in Spanish at 1280 px, with the sample data and with a current month that has won little so far
  - axe on every screen in both languages, and on every screen in dark mode in English
  - load times
  - no errors in the browser's console
  - full-page screenshots of every screen, in `test-results/screens/`

Passing tests is necessary, but not enough: before a change is called done, someone uses it end to end in a real browser, the way a salesperson would, checking each screen it touches by eye in both languages and both modes, with no errors in the browser's console.
