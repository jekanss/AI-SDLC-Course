# Spec: Search

Part of the Accountable spec. Start with [`docs/spec.md`](../spec.md): it sums up the product, defines the words the spec uses and lists every area file. "Decision N" refers to [`decisions.md`](decisions.md).

This is the search box in the top bar, which finds any record. Each table's own search box is in [`records.md`](records.md).

## The search box

The search box sits at the left of the top bar ([`frame.md`](frame.md)), up to 480 px wide, with a `Search` icon at its start. Its label, for screen readers, is "Search" ("Buscar"), and its placeholder "Search organizations, contacts and deals" ("Buscar organizaciones, contactos y negocios").

It searches 250 ms after the user stops typing. It looks for the typed text anywhere in the name of every organization, contact and deal, ignoring case and accents, and works the same on SQLite and Postgres (decision 12). Leading and trailing spaces are ignored, and an empty box shows nothing.

## The results

The results open in a list under the box, as wide as the box and at least 400 px, in the menus' style. They are grouped under **Organizations**, **Contacts** and **Deals**, in that order, with up to 5 in each group. A group with no results is left out. Within a group, names that start with the typed text come first, then the rest, each part by name.

Each result shows the record's name, with the part that matches in weight 600, and a second line in `ink-muted`:

| Result | Second line |
|---|---|
| Organization | Its industry, or nothing |
| Contact | Its organization's name, or nothing |
| Deal | Its organization's name, and its value in JetBrains Mono, such as "Northwind Labs · $12,500" |

While the first results load, the list says "Searching…". With nothing found it says "Nothing matches 'acme'".

## Using it

- The down and up arrows move through the results, across the groups, and the highlighted one is shown with a `bg` background. Enter or a click opens its record.
- Opening a record closes the list and empties the box.
- Escape closes the list. A second Escape empties the box.
- Clicking outside the box or moving the focus away closes the list, and keeps what was typed.

The box and its list follow the WAI-ARIA combobox pattern, through Downshift, like the forms' searchable pickers. Each group is a labelled group, and a screen reader hears each result's name, its second line and its kind, such as "Ana Ruiz, Northwind Labs, contact". The number of results is announced when they arrive.

## The API

`GET /api/search?q=` answers `{ organizations, contacts, deals }`, each a list of up to 5 `{ id, name, detail }`, where `detail` holds what the second line needs. An empty `q` answers three empty lists.
