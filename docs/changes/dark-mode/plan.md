# Plan: dark mode

Builds what `intent.md` asks for, as `docs/spec.md` now describes it: the "Light and dark mode" section, decisions 16 to 18, and the dark values under Colors and Components. No new dependencies: the mode is a `data-theme` attribute, a second set of tokens and a small store written like the language's.

## Files that change

**Tokens and styles**

- `frontend/src/shared/styles/tokens.css`: a `[data-theme="dark"]` block with the dark value of every color and shadow token, and `color-scheme: light` or `dark` to match. The light `:root` values stay as they are. A few tokens are split, because one name serves two uses that part ways in dark mode:
  - the timeline's stage-change marker uses `--text` as its fill and `--text-on-strong` as its icon. It gets `--marker-stage-bg` and `--marker-stage-icon`.
  - the ticked checkbox uses `--text-sea-green` with `--text-on-strong`. It gets `--checkbox-on-bg` and `--checkbox-on-tick`.
  - `--badge-midnight-*` (the Negotiation badge and the date picker's picked day) holds Sea Mist in dark mode, so it is renamed `--badge-strong-*`, after its use.
  - `--focus-ring` takes Sea Green in dark mode (decision 17). `--text-on-strong` stays white in both modes, for the side menu, tooltips and the Delete button.
- `frontend/src/shared/styles/global.css`: nothing should need to change beyond what the tokens carry. It's listed because the focus rules and `body` colors live here and get checked.
- `frontend/src/features/crm/activities/Timeline.module.css`, `frontend/src/shared/ui/Checkbox.module.css`, `frontend/src/shared/ui/Badge.module.css`, `frontend/src/shared/ui/DateField.module.css`: these use the split and renamed tokens.
- `frontend/src/shared/styles/tokens.ts`: `useTokens` reads the values again when the mode changes. Today it reads them once per list of names, so the charts would keep their light colors until a reload.

**The mode itself**

- `frontend/src/shared/theme/index.ts` (new): `THEMES`, `THEME_STORAGE_KEY` (`accountable.theme`), `readStoredTheme()` (light unless `dark` is stored), `setTheme()` (sets or removes `data-theme` on `html` and stores the choice), and `useTheme()`, with `useSyncExternalStore`. It's in `shared/` because it knows nothing about the business.
- `frontend/index.html`: a short inline script in `head`, before any style or module, that reads `accountable.theme` and sets `data-theme="dark"`, so a refresh never flashes light. It holds no color.
- `frontend/src/app/frame/ThemeSwitch.tsx` (new): an `IconButton` with the dark tone, `Moon` or `Sun`, the name "Dark mode" or "Modo oscuro" and `aria-pressed`.
- `frontend/src/app/frame/SideMenu.tsx` and `SideMenu.module.css`: the switch goes in the foot, between the language switcher and the shrink button, and stays when the menu is shrunk. The shrunk foot stacks the three controls.
- `frontend/src/shared/i18n/en/common.json` and `es/common.json`: `theme.dark`.

**Charts.** `RevenuePanel.tsx`, `FunnelPanel.tsx` and `WonLostPanel.tsx` in `frontend/src/features/crm/dashboard/` change only if Recharts draws something in a default color of its own, such as the hover cursor or an active dot. If it does, they pass that color from a token.

**Tests**

- `frontend/src/shared/styles/colors.test.ts`: two more checks.
- `frontend/src/shared/styles/contrast.test.ts` (new).
- `frontend/src/shared/styles/tokens.test.ts` (new).
- `frontend/src/shared/theme/index.test.ts` (new).
- `frontend/src/app/frame/ThemeSwitch.test.tsx` (new).
- `frontend/src/app/frame/SideMenu.test.tsx`.
- `e2e/theme.spec.ts` (new).
- `e2e/a11y.spec.ts`.
- `e2e/screens.spec.ts`.
- `e2e/fixtures.ts`: a `setTheme(page, "dark")` helper beside `setLanguage`.

**Docs**

- `docs/spec.md`: already updated on this branch. It changes again only if the work finds something it doesn't describe.
- `docs/STATUS.md`.
- `docs/changes/dark-mode/`: `dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png` and `pipeline-dark.png`.

Left alone: the backend, the API and its types, and `frontend/tsconfig.app.json`, which has a change of its own outside this work.

## Order of work

**Phase 0: the light mode as it is today.** Before anything changes, run `e2e/screens.spec.ts` and keep its full-page screenshots of every screen, in both languages at 1440 and 1280 px, outside the repo as the "before" set. Later phases compare against them.

**Phase 1: the tokens.**
1. Split and rename the shared tokens (see Files that change) and move their users over. Light values stay the same, so light mode looks the same.
2. Add the `[data-theme="dark"]` block with the spec's values: surfaces, text, badges, stages, charts, follow-ups, columns, the drop slot, the backdrop, the focus ring and shadows.
3. Add `colors.test.ts`'s new checks and `contrast.test.ts`.
4. Turn dark mode on by hand in the browser, by setting the attribute, to see that the values land.

**Phase 2: the switch and the stored choice.**
1. Write the theme store and its tests.
2. Add the inline script in `index.html`.
3. Add `ThemeSwitch` and put it in the side menu, full and shrunk.
4. Add the texts in both languages.

**Phase 3: charts follow the mode.**
1. Make `useTokens` re-read when the theme changes.
2. Check the revenue line, funnel, won and lost bars, tiles' pictures, tooltips and the **Table** views while switching back and forth on the dashboard.
3. Replace any default color Recharts draws by itself with a token.

**Phase 4: every screen in dark mode.**
1. Write `e2e/theme.spec.ts`.
2. Extend `a11y.spec.ts` and `screens.spec.ts`.
3. Go through every screen and state in dark mode by eye, in both languages:
   - the dashboard
   - the pipeline, while dragging and with the Move menu open
   - the three tables, empty searches included
   - the record pages and timelines
   - forms with errors, the date picker, the searchable pickers, the delete confirmation and messages
   - "Page not found" and the shrunk menu
4. Fix anything wrong in `tokens.css` only. If a fix needs a value the spec doesn't give, add it to the spec.

**Phase 5: proof and wrap-up.**
1. Compare the light screenshots with the Phase 0 set.
2. Copy the four screenshots of criterion 4 (English, 1440 px) from `test-results/screens/` into `docs/changes/dark-mode/`.
3. Run `npm run check`.
4. Update `docs/STATUS.md`.

## Risks

- **A token with two uses.** A component can use a token for something other than its name, as the timeline uses `--text` as a fill. A dark value that's right for text then breaks that place. Mitigation: before writing the dark block, list every user of each color token (`grep "var(--name)"`) and split any token used in two roles. Phase 1 already found four. axe and the eye check in Phase 4 catch the rest.
- **Charts that don't follow the switch.** `useTokens` memoizes the values it reads, and Recharts takes colors as props, not CSS. Mitigation: Phase 3's `useTokens` depends on the theme, and `e2e/theme.spec.ts` checks the revenue line's stroke after a switch with no reload.
- **Colors a library brings.** Recharts, Radix and react-day-picker (`--rdp-*`) can draw with defaults that `colors.test.ts` can't see, because they aren't in our source. Mitigation: look at each in Phase 3 and 4 with dark mode on, and set what shows from tokens.
- **A flash of light on refresh.** If the attribute were set by React, a refresh in dark mode would show the light page first. Mitigation: the inline script in `index.html`, and an end-to-end test that holds back the app's code and checks the page is already dark. The storage key is written in two places (the script and the store), so a unit test checks they agree.
- **Light mode changing by accident.** Renaming and splitting tokens touches light-mode CSS. Mitigation: no light value changes. `git diff main -- frontend/src/shared/styles/tokens.css` shows only new and renamed names in `:root`, and the Phase 5 comparison with the Phase 0 screenshots shows no difference apart from the switch.
- **Contrast pairs the spec doesn't list.** Hover states, disabled buttons, placeholder text and the drop slot sit on surfaces the spec's table doesn't name. Mitigation: axe on every screen in dark mode, the hover and disabled states looked at by eye, and any new pair added to `contrast.test.ts`.
- **Surfaces close together.** Black panels on `#04232E` are 1.3:1, the Midnight menu and messages 1.4:1, and panels have no outline. That's legal, since WCAG asks for contrast on text and controls, not panel edges, but it may look flat. Mitigation: judge it by eye in Phase 4 and raise it with the owner rather than adding outlines the brand rules out.
- **A longer end-to-end run.** axe on every screen in dark mode adds one more pass through the screens in English. Mitigation: dark mode isn't checked in Spanish (intent, criterion 3). The extra time goes in `docs/STATUS.md`.

## Proof

Each intent criterion and the tests that prove it.

**Criterion 1: `npm run check` passes**, with at least 80% unit test coverage on the frontend and nothing weakened.

**Criterion 2: the switch works and is remembered.**

Unit tests (Vitest):

- `shared/theme/index.test.ts`:
  - Starts light with nothing stored, and with an unknown stored value.
  - Reads a stored `dark`.
  - `setTheme("dark")` sets `data-theme="dark"` on `html` and stores it.
  - `setTheme("light")` removes the attribute and stores `light`.
  - It doesn't throw when local storage is switched off.
  - `useTheme()` re-renders on a change.
  - The inline script in `frontend/index.html`, run against a stored `dark`, a stored `light` and nothing, sets the same attribute as the store, using the same key.
- `app/frame/ThemeSwitch.test.tsx`:
  - Its name is "Dark mode", and "Modo oscuro" in Spanish.
  - `aria-pressed` is false, then true after a click.
  - It shows a moon in light mode and a sun in dark mode.
  - A click switches the mode.
- `app/frame/SideMenu.test.tsx`:
  - The foot holds the language switcher, the dark mode switch and the shrink button, in that order.
  - The switch is still there when the menu is shrunk.
- `shared/styles/tokens.test.ts`: `useTokens` returns new values after the theme changes. Set on `html` in jsdom, since its stylesheet isn't loaded.

End-to-end tests (`e2e/theme.spec.ts`):

- The app starts in light mode: no `data-theme`, and a `#F0F4F5` page.
- Clicking **Dark mode** turns the page `#04232E`, panels black and the switch pressed, and the side menu stays `#073B4C`.
- After a reload the page is still dark. Switching back and reloading gives light.
- The switch works from the menu shrunk to icons, and with the keyboard.
- With the app's code held back on a reload, the page is already dark before it renders (no flash).
- On the dashboard, switching changes the revenue line's stroke from `#05785A` to `#06D6A0` with no reload. A dialog opened afterwards and a message are drawn in dark colors too.
- The browser's console has no errors.

**Criterion 3: axe in dark mode.**

- `e2e/a11y.spec.ts` runs a dark mode pass in English over the same list as light mode:
  - every screen and record page, and "Page not found"
  - the dashboard with every chart as a table
  - the pipeline with a Move menu open
  - an empty search
  - a form with errors, and a delete confirmation
  - the shrunk menu

  It fails on any violation.
- `shared/styles/contrast.test.ts` works out the ratios from `tokens.css` and checks the spec's pairs in both modes:
  - text tokens on `panel`, `bg` and `line`: 4.5:1
  - each badge's text on its background: 4.5:1
  - the stage and chart colors on `panel`: 3:1 in dark mode
  - the focus ring on `bg`, `panel` and `line`: 3:1
  - the ticked checkbox and the Negotiation badge
- `shared/styles/colors.test.ts`, with its two checks as they are, plus:
  - the dark block defines exactly the color and shadow tokens the light block has, and nothing else
  - no CSS module has a `[data-theme]` rule of its own

**Criterion 4: the screenshots.** `e2e/screens.spec.ts` also takes every screen in dark mode in English at 1440 px. The dashboard and pipeline, in both modes, are copied into `docs/changes/dark-mode/`.

**Proof that light mode didn't change (an intent constraint).**

- The `:root` diff of `tokens.css` described under Risks.
- The light screenshots after Phase 4, compared with the Phase 0 set taken the same day, so the date-relative sample data matches. They show no difference apart from the switch in the side menu.
- The existing tests pass unchanged, apart from the renamed tokens.

**By eye.** Phase 4's walk-through in a real browser, in both languages and both modes, with no console errors (spec, Tests). Written up in `docs/STATUS.md`.
