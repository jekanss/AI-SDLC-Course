# Spec: Design

Part of the Accountable spec. Start with [`docs/spec.md`](../spec.md): it sums up the product, defines the words the spec uses and lists every area file. "Decision N" refers to [`decisions.md`](decisions.md).

How the code is laid out and the libraries it uses are in [`architecture.md`](architecture.md).

## The mockup

**Mockup C, "Bold"** (`docs/mockups/mockup-c-bold.html`, with its screenshot `mockup-c-bold.png` beside it) is the reference for the look of the dashboard and the pipeline. It is the most visual of the three mockups in `docs/mockups/`, which suits a dashboard that should be visually stunning. Mockups A ("Calm") and B ("Compact") stay in the folder for reference only.

Where the mockup and this text differ, this text wins. The mockup's figures come from `docs/mockups/data.js` and are only examples. The mockups show light mode only. Dark mode has no mockup: it is the same layout with the dark values under [Colors](#colors).

## Feel

The app should feel calm and precise:

- plenty of white space and few colors on any one screen
- numbers that line up
- color only where it means something: a stage, a status, something late

The app is designed for a laptop or desktop screen, in light mode by default, and in dark mode when the user picks it or picks System on a device set to dark. In light mode, panels are white with rounded corners and no outline, on the pale page background. In dark mode, they are black on a deep Midnight page background (`#04232E`), as the brand asks. There are no one-sided borders on panels or cards, no rule across the top of the page, and no gradients except one soft fill under the revenue line. The brand's guidelines take priority over any general design guidance.

## Fonts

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
| The initials in the top bar | Instrument Sans | 14 px, 600 |

## Colors

The color values are written only in `frontend/src/shared/styles/tokens.css`: the light set under `:root`, and the dark set for the same tokens under `[data-theme="dark"]`. Contrast is given against the surfaces each color sits on.

| Token | Light | Dark | Use |
|---|---|---|---|
| `bg` | `#F0F4F5` | `#04232E` | Page background |
| `panel` | `#FFFFFF` | `#000000` | Panels, cards and dialogs |
| `ink` | `#073B4C` Midnight | `#CDD8DB` Sea Mist (14.4:1 on black, 11.2:1 on `bg`) | Text |
| `ink-muted` | `#4A6670` (6.1:1 on white, 5.5:1 on `bg`) | `#8FA6AD` (8.2:1 on black, 6.4:1 on `bg`, 5.2:1 on `line`) | Secondary text |
| `ink-on-dark` | `#CDD8DB` Sea Mist (8.3:1) | the same | Text on the side menu |
| `menu` | `#073B4C` Midnight | the same | The side menu's background |
| `line` | `#E6EDEF` | `#0F3440` | Dividers between table rows, and input backgrounds |
| `primary` | `#06D6A0` Sea Green, Midnight text (6.4:1) | the same | Main buttons and the active menu item |
| `sea-green-text` | `#05785A` (5.5:1) | `#06D6A0` (11.1:1 on black, 8.7:1 on `bg`) | Sea Green as text and lines |
| `marigold-text` | `#8A5A00` (5.9:1) | `#FFC145` (13.0:1 on black) | Marigold as text |
| `coral-text` | `#A33F22` (6.4:1) | `#F78C6B` (8.9:1 on black) | Coral as text |
| `cerulean-text` | `#0B6E8F` (5.8:1) | `#5CC3E6` (10.4:1 on black, 8.1:1 on `bg`, 6.6:1 on `line`) | Links and Cerulean as text |
| `raspberry-text` | `#B81D4A` (6.3:1) | `#FF7A9A` (8.5:1 on black, 6.6:1 on `bg`, 5.4:1 on `line`) | Late and overdue text |
| `danger` | `#B81D4A`, white text (6.3:1) | the same | The Delete button's fill |
| `focus` | `#0B6E8F` | `#06D6A0` (decision 17) | The focus ring, outside the side menu |

**Badges** use a tint of the color with a shade of it as text: a pale tint and a dark shade in light mode, a dark tint and a light shade in dark mode.

| Badge | Light background | Light text | Contrast | Dark background | Dark text | Contrast |
|---|---|---|---|---|---|---|
| Sea Green | `#D7F8EF` | `#05785A` | 4.8:1 | `#0A3A30` | `#06D6A0` | 6.7:1 |
| Marigold | `#FFF1D1` | `#8A5A00` | 5.3:1 | `#3A2C0A` | `#FFC145` | 8.4:1 |
| Coral | `#FDE3DA` | `#A33F22` | 5.2:1 | `#3D2218` | `#F78C6B` | 6.2:1 |
| Cerulean | `#D6ECF4` | `#0B6E8F` | 4.7:1 | `#0A3244` | `#5CC3E6` | 6.7:1 |
| Raspberry | `#FCDCE4` | `#B81D4A` | 5.0:1 | `#3D1220` | `#FF7A9A` | 6.5:1 |
| Grey | `#E6EDEF` | `#4A6670` | 5.2:1 | `#15343E` | `#A9BCC2` | 6.7:1 |
| Negotiation only | `#073B4C` Midnight | `#FFFFFF` | 12.1:1 | `#CDD8DB` Sea Mist | `#073B4C` | 8.3:1 |

The grey badge would vanish on the grey pipeline column, so in the Lost column's header it sits on `panel` instead: white in light mode (6.1:1) and black in dark mode (10.7:1).

**Where each color goes:**

- **Stages** (decision 3): New is Cerulean, Qualified Marigold, Proposal Coral, Negotiation Midnight (Sea Mist in dark mode, decision 16), Won Sea Green and Lost grey. Each stage uses the same color in its badge, its column's header and its part of every chart. In charts, dark mode uses `#118AB2`, `#FFC145`, `#F78C6B`, `#CDD8DB`, `#06D6A0` and, for Lost, `#6B848C` (5.3:1 on black). On black every stage color reaches 3:1, and the charts keep their text labels all the same.
- **Contact statuses**: Lead is Cerulean, Qualified Marigold and Customer Sea Green.
- **Charts**: the revenue line is `sea-green-text`, 2.5 px wide, with a flat 12% Sea Green fill under it. The best month's label is a Midnight pill with white text, or a Sea Mist pill with Midnight text in dark mode (decision 16), and the current month sits on a `bg` band. The won bars are Cerulean `#118AB2` (4.0:1 on white, 5.3:1 on black), and the lost bars grey, `#9AAEB4` in light mode and `#6B848C` in dark mode, labelled. The funnel's bands and the open pipeline's bar use the stage colors, with their figures in words beside or under them (decision 4). Gridlines use `line`, and axis text uses `ink-muted`. A chart point's ring is `panel`.
- **The tiles' small pictures**: the stage colors for the open pipeline's bar, and `sea-green-text` on a `line` track for the meter, this month's bar and the win-rate ring. Last month's bar is the lost grey.
- **Follow-ups**: an overdue one's calendar block is the Raspberry badge's background with `raspberry-text`, and an upcoming one's is `bg` with `ink`.
- **Record links** in follow-ups and recent activity are `cerulean-text`, weight 500.

## Shape and space

- **Spacing**: on a 4 px grid, with 24 px inside panels and 24 px between them.
- **Corners**: 16 px on panels and dialogs, 12 px on cards, 10 px on buttons and inputs, and fully round on badges.
- **Shadows**: panels have `0 1px 2px rgba(7,59,76,.06), 0 8px 24px rgba(7,59,76,.05)`. In dark mode the shadows are black, at a higher opacity so they still show on the dark page: `0 1px 2px rgba(0,0,0,.5), 0 8px 24px rgba(0,0,0,.4)` for panels, `0 1px 2px rgba(0,0,0,.5)` for cards, `0 4px 12px rgba(0,0,0,.5), 0 16px 40px rgba(0,0,0,.5)` for menus and pickers, and `0 10px 20px rgba(0,0,0,.5), 0 28px 48px rgba(0,0,0,.6)` for a lifted card, dialogs and messages. A card being dragged lifts to a deeper shadow and tilts by 2°.
- **Size**: the screens are designed for 1440 px wide, and work down to 1280 px.

## Components

| Component | How it looks |
|---|---|
| Side menu | A Midnight panel the full height of the window. The wordmark is "Accountable" in Instrument Sans 700 with a small Sea Green mark, with the tagline under it. The items sit in two groups, each under its name. Each item has an icon from `lucide-react` (`Kanban` for the pipeline, `Briefcase` for deals), and its count, if it has one, at its right in JetBrains Mono 12 px. The active item has a Sea Green pill with Midnight text. At the bottom, the language switcher (a globe icon, then EN and ES side by side, with the chosen one on a Sea Mist pill) and the shrink button, a small icon button, 28 px square with a 16 px icon, side by side in the full menu; shrunk, they stack. It looks the same in both modes |
| Main button | Sea Green, Midnight text, 40 px high. On hover, buttons take a shade: Midnight at 8% in light mode, Sea Mist at 10% in dark mode, so they lighten on the dark surfaces |
| Second button | `line` background, `ink` text |
| Delete button | `danger` background, white text |
| Icon button | Transparent, with a `line` background on hover. Its label shows as a tooltip and is its accessible name |
| Inputs | 40 px high, `line` background, no border, `ink` text. On focus, the background turns `panel` (white, or black in dark mode) and the ring appears |
| Table | Inside a panel. The headings are in `ink-muted` small text and stay in place while scrolling. Rows are 52 px high, divided by `line`, with a pale `bg` on hover |
| Tile | A panel with its label in small text and a 30 px round icon in `bg` at the top right, its figure in JetBrains Mono, its second line in `ink-muted`, and its small picture at the bottom |
| Follow-up date | A 48 × 52 px block with 12 px corners: the month in small capitals over the day in JetBrains Mono |
| Pipeline column | A tinted area with 16 px corners, `#E6EDEF` in light mode and `#0B2C37` in dark mode. The header holds the stage's badge, its count in a `panel` pill, the **+** button, the total value and the expected revenue |
| Pipeline card | A `panel` card with 12 px of space inside: the value and the initials on the first line, then the name in 15 px 600, the organization in `ink-muted`, and the date. A stage is never shown with a colored edge |
| Drop slot | While a card is dragged, an empty slot the size of a card shows where it will land, with a 2 px outline in the lost grey (`#9AAEB4`, or `#6B848C` in dark mode, 3.7:1 on the column), 12 px corners and a faint white fill (55% white, or 6% in dark mode) |
| Timeline | A thin `line` rail down the left, with the newest entry at the top. Each entry's marker is a `panel` disc with a `line` ring and the type's icon. A stage change's marker is filled Midnight with a white arrow, or Sea Mist with a Midnight arrow in dark mode (decision 16). On the dashboard's recent activity, an entry shows its description first, then its type and record, with the time at the right |
| Dialog | A 560 px panel on a Midnight backdrop at 40%, or black at 60% in dark mode, with the title at the top and **Cancel** and **Save** at the bottom right |
| Menus and the date picker | `panel` with `ink` text and the popover shadow, in either mode. The picked day is Midnight with white text, or Sea Mist with Midnight text in dark mode (decision 16) |
| Tooltip | A Midnight label with white text, the charts' tooltips included. It looks the same in both modes |
| Checkbox | A `panel` box with an `ink-muted` ring. Ticked, it is filled `sea-green-text` with a white tick, or Sea Green with a Midnight tick in dark mode (6.4:1) |
| Top bar | 64 px high on the page background, with no panel, rule or shadow. The search box at the left, the initials at the right, both centered on the bar's height |
| Search box | An input, up to 480 px wide, with a 16 px `Search` icon in `ink-muted` at its start |
| Search results | A `panel` list under the box with the popover shadow and 16 px corners, at most 480 px high and scrolling past that. Each group's name is in small text in `ink-muted`, like a table heading. Each result is 52 px high, with its name in 15 px and the matching part in 600, its second line in small text in `ink-muted`, and the highlighted result on `bg` |
| Initials | A 36 px round button in the Sea Green badge's colors (`#D7F8EF` with `#05785A`, or `#0A3A30` with `#06D6A0` in dark mode), the initials in Instrument Sans 14 px 600, with a `line` ring on hover |
| User menu | A menu, 260 px wide. The name in 15 px 600 and the email in small text in `ink-muted` at the top, then the group name **Theme** in small text, its three choices with their icons and a tick on the chosen one, a `line` divider, and **Sign out** |
| Sign-in panel | A 400 px panel in the middle of the page background, with 32 px of space inside and the panels' corners and shadow. The wordmark is "Accountable" in Instrument Sans 700 in `ink` with its small Sea Green mark, and the tagline under it in Instrument Serif. The fields and the main button take the panel's full width. The language switcher under the panel has EN and ES in `ink-muted`, with the chosen one on a `line` pill in `ink` |
| Message | A Midnight pill at the bottom center with Sea Mist text and an optional action in Sea Green, lasting 5 seconds, or until the user moves on when there's an action. It looks the same in both modes |

## Writing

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
| Theme · Light · Dark · System | Tema · Claro · Oscuro · Sistema |
| Sign in · Sign out | Iniciar sesión · Cerrar sesión |
| The email or password is wrong. | El correo o la contraseña no son correctos. |
| Your session ended. Sign in again. | Tu sesión terminó. Vuelve a iniciar sesión. |
| Search organizations, contacts and deals | Buscar organizaciones, contactos y negocios |
| Added by Ana Ruiz on Nov 3, 2026 | Agregado por Ana Ruiz el 3 nov 2026 |
| Overdue · Coming up | Atrasados · Próximos |
| You have 44 open deals worth $2,033,500, and 4 follow-ups are overdue. | Tienes 44 negocios abiertos por USD 2,033,500 y 4 seguimientos atrasados. |
| Delete Q3 Renewal? Its 5 activities will be deleted. | ¿Eliminar Q3 Renewal? Se eliminarán sus 5 actividades. |
