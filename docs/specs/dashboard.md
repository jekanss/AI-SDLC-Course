# Spec: Dashboard

Part of the Accountable spec. Start with [`docs/spec.md`](../spec.md): it sums up the product, defines the words the spec uses and lists every area file. "Decision N" refers to [`decisions.md`](decisions.md).

The dashboard is the landing page: how sales are going at a glance.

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

Each tile is a section named by its label. Its short figure takes the focus, so its tooltip with the full amount shows from the keyboard too, and the full amount is in its accessible name. The small pictures are hidden from screen readers, because every figure they show is also in words, in the tile or in the **Open pipeline by stage** panel. When a picture has nothing to show, such as with no open deals or no deals closed yet, it is left empty and its words say so.

Then the charts and lists:

- **Revenue won, month by month** (line chart, two thirds of the width): a smooth line with one point per month for the last 12 months, the current month included. Two points are marked: the best month, with its amount in a Midnight label, and the current month, with its amount under its point (or over it when the point sits too low for the amount to fit above the month names), on a pale band labelled "so far". The panel's second line gives the total for the 12 months and names the best month. The axis is as wide as its longest amount, so no amount is cut off in either language.
- **The funnel** (one third): drawn as a funnel, with one band per stage from New to Won, each as wide as the value reaching that stage and in the stage's color. Beside each band are its stage, value and number of deals (decision 8). The funnel narrows to leave room for its words.
- **Deals won, month by month** (bar chart, half): one bar per month, with the deals won above a center line in Cerulean and the deals lost below it in grey, each labelled with its number.
- **Open pipeline by stage** (half): one tall bar split into the four open stages by value. Under each part, lined up with it, are the stage's name and number of deals, its value and its expected revenue. When a stage's words, measured on one line, are wider than its part of the bar, the words underneath are shown as four equal columns instead, with the figures lined up along the bottom. Below them are the open totals and an **Open pipeline** link. Clicking a stage opens the pipeline scrolled to that column (`/pipeline?stage=negotiation`).
- **Follow-ups** (half): first every overdue one, under "Overdue · 4", then every one due in the next 7 days, under "Coming up · 4". Each shows its date as a small calendar block (the month over the day), its description, its type, the record it belongs to with that record's organization (or "Deal"), how far off it is ("7 days overdue", "Today", "Tomorrow" or the day of the week), and a **Done** checkbox. Ticking it removes the follow-up from the list at once and moves the focus on. An empty list says "Nothing due this week". In a narrow panel, the distance sits above the Done checkbox, so the description keeps its room.
- **Recent activity** (half): the 10 newest timeline entries, drawn with a record timeline's entries, each naming its contact or deal and, for an activity, who added it, without the edit, delete and Done controls.

Every chart has a **Table** button that swaps it for a table of the same figures, and the charts' hover tooltips are also reachable with the arrow keys.
