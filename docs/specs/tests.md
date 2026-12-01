# Spec: Tests

Part of the Accountable spec. Start with [`docs/spec.md`](../spec.md): it sums up the product, defines the words the spec uses and lists every area file. "Decision N" refers to [`decisions.md`](decisions.md).

- **Vitest**:
  - the formatting helpers (money, dates and relative time in both languages)
  - the language files' keys
  - that color values are written only in `tokens.css`, and that the dark set has every token the light set has
  - the dark mode switch and its stored choice
  - the table, pipeline and form components with a mocked API
- **pytest**, on a temporary database:
  - each endpoint
  - the stage rules (probability, stage-change entries, a won deal's contact becoming a customer)
  - the delete rules
  - the pipeline renumbering
  - search, sorting and paging across all records, including accents
  - the dashboard's figures against hand-counted data
  - two changes at the same moment, and the `Host` check
  - the response time of each endpoint with the larger data set
- **Playwright**, on Chrome:
  - every section and action in the spec, the way a salesperson would use them
  - dragging cards and moving them with the keyboard
  - keeping changes after a refresh and after a server restart
  - the language switch, and no English left on a Spanish screen
  - the dark mode switch, and the mode kept after a refresh
  - that the dashboard's charts and pictures draw only with the tokens' colors, in both modes and with each chart's tooltip open, so a default color of Recharts' own can't show
  - axe on every screen in both languages, and on every screen in dark mode in English
  - load times
  - no errors in the browser's console
  - full-page screenshots of every screen, in `test-results/screens/`

Passing tests is necessary, but not enough: before a change is called done, someone uses it end to end in a real browser, the way a salesperson would, checking each screen it touches by eye in both languages and both modes, with no errors in the browser's console.
