# Spec: The app's frame

Part of the Accountable spec. Start with [`docs/spec.md`](../spec.md): it sums up the product, defines the words the spec uses and lists every area file. "Decision N" refers to [`decisions.md`](decisions.md).

Every screen has the same frame:

- **The side menu**, 232 px wide, or 72 px when shrunk to icons. It shows the wordmark and its tagline, then the five sections in two groups: **Sales** (Dashboard and Pipeline) and **Records** (Organizations, Contacts and Deals). Beside Pipeline is the number of open deals, and beside each kind of record its total. A screen reader hears each as one name, such as "Pipeline, 45 open deals". At the bottom are the language switcher and the button that shrinks the menu. Shrunk to icons, the menu hides the tagline, the group names and the counts. The side menu is Midnight in both modes.
- **The top bar**, at the top of the content area, the same width as the content: the search box at its left ([`search.md`](search.md)) and the signed-in person's initials, which open the user menu, at its right ([`account.md`](account.md)). It sits on the page background, 64 px high, with no panel, rule or shadow of its own, and stays in place while the page scrolls. It is a `header` landmark, before `main`.
- **The page header**: the page's title, a short line of context (such as "148 contacts"), and the page's main button (such as **New contact**).
- **The content**, at most 1,440 px wide, with 32 px of space around it.

Signed out, every address shows the sign-in screen instead of the frame ([`account.md`](account.md)).

The URL holds the state of each screen, including the search, sort, page and filter. A refresh or the browser's Back button brings back exactly what was on screen. Unknown addresses, and record ids that don't exist such as `/deals/9999`, show a "Page not found" screen with a link to the dashboard.
