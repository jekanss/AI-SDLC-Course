# Spec: Pipeline

Part of the Accountable spec. Start with [`docs/spec.md`](../spec.md): it sums up the product, defines the words the spec uses and lists every area file. "Decision N" refers to [`decisions.md`](decisions.md).

A deal's stage rules are in [`deals.md`](deals.md).

## Pipeline order

Moving a card renumbers the positions of the columns it left and joined, in the same transaction, so positions stay 0, 1, 2 and so on. A new deal goes to the top of its column.

## The board

- **The header** has the title, the line "Drag a card to change its stage, or pick it up with Space", and the board's totals in large figures: Open value, Expected revenue and Open deals, beside the **New deal** button. Won and Lost deals don't count towards them.
- **The columns.** There are six columns, one per stage, in stage order, Won and Lost included. Each column's header shows the stage's badge, the number of deals and a **+** button that adds a deal at that stage. Under them are the column's total value, in large figures, and its expected revenue, or "Not in the open totals" in Won and Lost. Each column scrolls on its own.
- **A card** starts with the deal's value, in large figures, beside the main contact's initials (the first letters of the first and last words of the name, or one letter for a single word). Then come the deal's name (up to two lines), the organization, and the close date with a calendar icon, written short ("Dec 3") in the current year and in full ("Dec 3, 2025") otherwise. A late deal's card has a "Late" badge and its date in dark Raspberry. Clicking a card opens the deal.
- **Dragging.** A card can be dragged to any place in any column, its own included, and the other cards make room for it. An empty slot shows where it will land. When it's dropped, it stays where it was dropped, the board and its figures update straight away and the move is saved. If the save fails, the card goes back to where it was and a message explains why.
- **With the keyboard.** Each card has three Tab stops: the card, its name link (which opens the deal) and its **Move** button. Space or Enter on the card picks it up, the arrow keys move it within its column and between columns, Space or Enter drops it, and Escape puts it back. Every step is announced, for example "Picked up Q3 Renewal. Column Proposal, position 2 of 5". The **Move** menu, opened with its button or with the M key, offers "Move to stage…", "Move up" and "Move down".
- **Winning and losing.** When a card moves to Won, a message says "Ana Ruiz is now a customer". After a move to Won or Lost, if the close date isn't today, the message also offers **Set close date to today** (decision 7).
