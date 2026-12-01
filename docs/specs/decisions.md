# Spec: Decisions

Part of the Accountable spec. Start with [`docs/spec.md`](../spec.md): it sums up the product, defines the words the spec uses and lists every area file.

These settle questions that the behaviour in the other area files depends on. The rest of the spec follows them.

1. **Fonts and working offline.** The brand's fonts come from Google Fonts, but the app has to work with no internet connection. The app serves the same fonts itself, from the `@fontsource` npm packages, so nothing is loaded from Google at runtime.
2. **"One command" and the first run.** `npm run dev` normally needs `npm install` first, and uv needs to download Python 3.12 if it isn't installed. `npm run dev` therefore runs a small Node script with no dependencies of its own. It installs whatever is missing, creates and seeds the database if there isn't one, starts both servers and opens the browser. The first run needs an internet connection to download the dependencies, and later runs don't. The only prerequisites are Node 24 or later and uv. Google Chrome is needed only for the end-to-end tests.
3. **Six stages and five brand colors.** The brand gives five colors for things side by side, in order: Sea Green, Marigold, Coral, Cerulean and Raspberry. The pipeline has six stages, and Raspberry already means "needs attention". The stages are colored by meaning rather than by the brand's order:
   - New: Cerulean
   - Qualified: Marigold
   - Proposal: Coral
   - Negotiation: Midnight
   - Won: Sea Green
   - Lost: Sea Mist grey

   Raspberry is kept for late deals, overdue follow-ups and deleting. In dark mode, Negotiation is Sea Mist instead of Midnight (decision 16).
4. **Contrast.** Some of the brand's pairs fall short of WCAG 2.1 AA, which every screen must meet:
   - White text on Cerulean is 3.96:1 and on Raspberry 3.62:1, below the 4.5:1 needed for normal text.
   - Sea Green (1.89:1), Marigold (1.62:1) and Coral (2.35:1) on white are too faint for text, as the brand itself says, and too faint for chart marks, which need 3:1.

   The fix: text and badges use the darker shades listed under [Colors](design.md#colors). Solid Cerulean and Raspberry fills only carry text that is bold and at least 18.7px, or no text at all. Chart marks in the bright colors always carry a text label with their value, and every chart can be shown as a table. Dark mode meets the same minimums, with its own values listed beside the light ones under [Colors](design.md#colors) (decisions 16 to 18).
5. **Which Spanish, and how money looks.** The Spanish is Latin American (`es-419`), because the Spain variant (`es-ES`) writes `1500 US$` with no thousands separator. Money is always in US dollars, with no cents:
   - English: `$12,500`, shortened to `$1.3M` on dashboard tiles
   - Spanish: `USD 12,500`, shortened to `USD 1.3 M`

   The full amount is always in the tile's tooltip and accessible name.
6. **Date pickers and the app's language.** Chrome's built-in date field follows the browser's language, not the page's. A Spanish screen on an English Chrome would ask for `mm/dd/yyyy`. Dates are therefore picked with `react-day-picker`, translated with the `date-fns` locales, and typed dates are read in the app's language.
7. **Which month a won deal counts in.** Nothing changes a deal's close date by itself, even when it is won. If the user forgets to change it, a deal won today with an expected close date next month would count in next month's figures, outside the dashboard's range. Won and lost deals are counted by their close date, which is their actual close date once they're closed. When a deal moves to Won or Lost, on the pipeline or in the deal form, and its close date isn't today, a message appears with a **Set close date to today** button. Nothing changes unless the user presses it.
8. **What the funnel counts.** Each deal reaches every stage up to the furthest open stage it has ever been in, based on its stage changes and its current stage. A deal in Won reaches every stage, Won included. A Lost deal counts up to the furthest open stage it reached before it was lost, or New if it was never in an open stage, since every deal starts there. The funnel covers deals created in the last 12 months.
9. **Which timeline an activity belongs to.** Each activity is logged on exactly one contact or one deal. A contact's timeline also shows the activities and stage changes of every deal where they are now the main contact, each one labelled with the deal's name. If a deal's main contact changes, those entries move to the new contact's timeline.
10. **Stage changes outside the pipeline.** Changing the stage in the deal form follows the same rules as dragging a card: a stage-change entry, the stage's usual probability, and a won deal's contact becoming a customer. In the form, picking a new stage fills in that stage's usual probability, which the user can still change before saving. A deal created directly in Won also makes its main contact a customer. Moving a deal out of Won leaves the contact as a customer, since nothing else changes by itself.
11. **Stage-change entries in two languages.** Records aren't translated, but stage-change entries are written by the app. They are stored as data (the old stage, the new stage and the time) and shown in the current language: "Moved from Proposal to Negotiation" or "Pasó de Propuesta a Negociación".
12. **Search and accents.** SQLite ignores case only for unaccented letters, so searching for "alvaro" wouldn't find "Álvaro". Each record keeps a hidden search column, lowercased and without accents, which is updated on every save. Search then ignores both case and accents.
13. **What "loads in under a second" means.** It is the time from following a link, or refreshing, to the screen showing its data, on the user's computer with the sample data, with the app already running. The end-to-end tests check it on every screen. The backend tests also check that each API call answers within 200 ms with the expected volume of the first year: 1,000 contacts and 300 deals.
14. **Six columns on a laptop.** Six columns side by side, plus the side menu, are tight on a 1280-pixel-wide screen. The side menu can shrink to icons, and it remembers that choice. Columns share the width equally and are never narrower than 200 px. On narrower windows the board scrolls sideways.
15. **Only this computer.** The API answers only requests addressed to `localhost`, `127.0.0.1` or `::1`, so a web page elsewhere can't reach the data through DNS rebinding.
16. **Midnight on black.** Midnight is the brand's ink on light backgrounds, and a few things are drawn in it: the Negotiation stage, the best month's label on the revenue chart and a stage change's marker on a timeline. On dark mode's black panels it is 1.7:1, too faint even for a chart mark (3:1). In dark mode these take the brand's ink on dark backgrounds instead: Sea Mist `#CDD8DB`, with Midnight text or icons on it (8.3:1). The side menu and the messages are surfaces rather than ink, so they stay Midnight in both modes.
17. **The focus ring in dark mode.** Dark Cerulean `#0B6E8F` is 2.8:1 on the dark page, below the 3:1 a focus ring needs. In dark mode the ring is Sea Green everywhere, as it already is on the side menu: 8.7:1 on the page, 11.1:1 on black and 7.0:1 on inputs.
18. **Bright colors as text in dark mode.** The brand says to lighten Sea Green and Marigold on dark backgrounds. On black, Sea Green, Marigold and Coral at full strength are already 8.9:1 or more, so dark mode uses them as they are. Cerulean is 4.1:1 on the dark page and Raspberry only just 4.5:1, so as text they are lightened to `#5CC3E6` and `#FF7A9A`. Solid fills that carry white text, such as the Delete button, keep their light-mode values.
