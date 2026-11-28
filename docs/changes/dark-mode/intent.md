# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

- The toggle is an icon button (sun and moon) at the bottom of the side menu, beside the language switcher and the shrink button. It stays visible when the menu is shrunk to icons, with its label as a tooltip and as its accessible name.
- Dark mode follows the brand: a `#04232E` page background, with black panels, cards and dialogs.
- The side menu stays Midnight (`#073B4C`) in both modes.

## Constraints

- Light mode stays the default, and the app remembers the choice.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. The end-to-end tests run axe on every screen in dark mode, in English, and fail on any violation.
4. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
