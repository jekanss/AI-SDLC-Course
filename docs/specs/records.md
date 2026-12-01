# Spec: Records

Part of the Accountable spec. Start with [`docs/spec.md`](../spec.md): it sums up the product, defines the words the spec uses and lists every area file. "Decision N" refers to [`decisions.md`](decisions.md).

What organizations, contacts and deals share. Each kind's own columns, rules, page and form are in its area file: [`organizations.md`](organizations.md), [`contacts.md`](contacts.md) and [`deals.md`](deals.md).

## Deleting

Each area file gives what deleting its records does to linked records, and what the confirmation says.

When a count is zero, its sentence is left out.

## Sorting text

Sorting text uses `lower()`, which ignores case for unaccented letters only, so a name that starts with an accented letter, such as "Álvaro", sorts after Z. On Postgres the sort uses the `C` collation, so the order is the same on both databases.

## Tables

The three tables share their behaviour:

- **Search**: one search box, which searches 250 ms after the user stops typing. It looks for the text anywhere in the columns its area file lists, ignoring case and accents, across every record.
- **Sorting**: clicking a column heading sorts by it, and clicking again reverses the order. The sorted column shows an arrow and sets `aria-sort`. The default order is by name, or by close date for deals.
- **Pages**: 25 rows a page. The footer says "1–25 of 148" and has Previous and Next buttons and the page number. A new search or sort goes back to page 1.
- **Rows**: clicking a row opens the record. Each row ends with Edit and Delete buttons, which have their own labels for screen readers.
- **Adding**: the page header's main button adds a record. That's how a new deal, a new lead or a new customer is added.
- **Empty states**: "No organizations yet" with a **New organization** button, or "Nothing matches 'acme'" with a **Clear search** button.

Each area file lists its table's columns and searched columns.

## Record pages

Each record page's line of context, under its title, says who added the record and when: "Added by Ana Ruiz on Nov 3, 2026" ("Agregado por Ana Ruiz el 3 nov 2026"), with the date written like a card's date. The sample data's records say "Added by Sample data on Nov 3, 2026". Who changed it last is stored but not shown.

Record data on every screen is marked `translate="no"`, so a browser's translator leaves records alone. That includes people's names.

## Forms

Adding and editing open a dialog. Required fields are marked "required" in words, as well as with an asterisk.

The searchable pickers match on the record's name only.

Errors appear under their field when the user leaves it and when they save. The dialog keeps what was typed if the save fails. **Save** is disabled while saving. Escape and **Cancel** close the dialog without saving. If something was typed, the dialog asks "Discard changes?" first. A dialog opens with the focus on its close button, keeps the focus inside it, and gives it back to what opened it when it closes, or to the page's `main` when that is gone.

After a save or a delete, a short message confirms it at the bottom of the screen ("Deal saved") and is read out by screen readers.
