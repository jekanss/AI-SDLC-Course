# Spec: Contacts

Part of the Accountable spec. Start with [`docs/spec.md`](../spec.md): it sums up the product, defines the words the spec uses and lists every area file. "Decision N" refers to [`decisions.md`](decisions.md).

What every kind of record shares is in [`records.md`](records.md). A contact's timeline is in [`activities.md`](activities.md).

## Data

**contacts**

| Column | Type | Rules |
|---|---|---|
| id | integer | primary key |
| name | text | required, 1 to 200 characters |
| email | text | optional, must look like an email address |
| phone | text | optional |
| job_title | text | optional |
| organization_id | integer, nullable | foreign key, `ON DELETE SET NULL` |
| status | text | `lead`, `qualified` or `customer`; defaults to `lead`. A lead is a contact with the lead status, so there's no separate list of leads |
| search_text, name_search, created_at, updated_at | | set by the server |
| created_by, updated_by | text | who added the record and who changed it last; set by the server ([`data-and-api.md`](data-and-api.md)) |

## Deleting

| Deleting | What happens to linked records | What the confirmation says |
|---|---|---|
| A contact | Its activities are deleted. Deals where it's the main contact stay, with no main contact | "Delete Ana Ruiz? This contact's 6 activities will be deleted. Their 2 deals will be kept, with no main contact." |

## Table

| Table | Columns | Searched columns |
|---|---|---|
| Contacts | Name, Job title, Organization, Email, Phone, Status | name, email, phone, job title, organization's name |

- **Contacts** has a status filter above the table: All, Lead, Qualified and Customer, each with its count.

## Record page

**Contact**: its details, status badge and organization link, with Edit and Delete buttons. Below them, the deals where it's the main contact, then its timeline with the **Log activity** form above it.

## Form

**Contact**: name, email, phone, job title, organization (a searchable picker that can be left empty) and status.
