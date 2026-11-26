The project has not yet started: no code has been written.

## Done

- `docs/intent.md` refined after an interview with the owner (2026-11-26): delete rules, automatic changes on stage moves, default stage probabilities, the Won and Lost columns, contact timelines, table paging, the dashboard's 12-month range, an English/Spanish language switcher, accessibility (WCAG 2.1 AA), speed and the expected data volume.
- `docs/spec.md` written (2026-11-26): requirements and design for the MVP, following the brand skill. The owner accepted all 14 decisions at the top of the spec.
- Three mockups of the dashboard and pipeline in `docs/mockups/` (2026-11-26), each an HTML file with a Playwright screenshot beside it. They share the sample figures in `docs/mockups/data.js`, so the numbers match across all three:
  - **A, Calm** (`mockup-a-calm`): the spec as written. Full side menu, four separate tiles, plenty of space. At 1440 px the pipeline shows five columns and scrolls sideways to reach Lost.
  - **B, Compact** (`mockup-b-compact`): the side menu shrunk to icons, the four figures in one strip, tables beside the charts and denser lists. All six pipeline columns fit, and the screenshot shows a card's Move menu opened from the keyboard.
  - **C, Bold** (`mockup-c-bold`): big figures with a small chart in each tile, a funnel shaped like one, won and lost bars on either side of a line, and a timeline of recent activity. Pipeline cards lead with their value, and the screenshot shows a card mid-drag.

- The owner chose **Mockup C, Bold** (2026-11-26). The choice and the reasons are recorded in "The chosen mockup" in `docs/spec.md`, and the spec's Dashboard, Pipeline, side menu, API and Design sections now match it.

## Next

- Write `docs/plan.md` from `docs/intent.md` and `docs/spec.md`, then build the MVP.
