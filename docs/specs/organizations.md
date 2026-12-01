# Spec: Organizations

Part of the Accountable spec. Start with [`docs/spec.md`](../spec.md): it sums up the product, defines the words the spec uses and lists every area file. "Decision N" refers to [`decisions.md`](decisions.md).

What every kind of record shares is in [`records.md`](records.md).

## Data

**organizations**

| Column | Type | Rules |
|---|---|---|
| id | integer | primary key |
| name | text | required, 1 to 200 characters |
| website | text | optional; an `http` or `https` address, and the form adds `https://` if no scheme was typed |
| industry | text | optional, free text; the form suggests industries already in use |
| notes | text | optional, up to 5,000 characters |
| search_text, name_search | text | set by the server (decision 12) |
| created_at, updated_at | datetime | set by the server |
| created_by, updated_by | text | who added the record and who changed it last; set by the server ([`data-and-api.md`](data-and-api.md)) |

## Deleting

| Deleting | What happens to linked records | What the confirmation says |
|---|---|---|
| An organization | Its contacts and deals stay, with no organization | "Delete Northwind Labs? Its 4 contacts and 2 deals will be kept, with no organization." |

## Table

| Table | Columns | Searched columns |
|---|---|---|
| Organizations | Name, Industry, Website, Contacts, Deals | name, website, industry |

## Record page

**Organization**: its name, industry, website and notes, with Edit and Delete buttons. The website opens in a new tab, and is shown as a link only when it is an `http` or `https` address. Below them, two panels: its contacts (name, job title and status) and its deals (name, stage, value and close date). Each panel has a button that adds a record already linked to this organization.

## Form

**Organization**: name, website, industry and notes.
