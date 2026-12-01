# Spec: Deals

Part of the Accountable spec. Start with [`docs/spec.md`](../spec.md): it sums up the product, defines the words the spec uses and lists every area file. "Decision N" refers to [`decisions.md`](decisions.md).

What every kind of record shares is in [`records.md`](records.md). The board is in [`pipeline.md`](pipeline.md), and a deal's timeline in [`activities.md`](activities.md).

## Data

**deals**

| Column | Type | Rules |
|---|---|---|
| id | integer | primary key |
| name | text | required, 1 to 200 characters |
| organization_id | integer, nullable | foreign key, `ON DELETE SET NULL` |
| contact_id | integer, nullable | the main contact; foreign key, `ON DELETE SET NULL` |
| stage | text | `new`, `qualified`, `proposal`, `negotiation`, `won` or `lost` |
| value | integer | whole US dollars, 0 to 1,000,000,000 |
| probability | integer | 0 to 100 |
| close_date | date | required; the expected close date while open, the actual one once Won or Lost |
| position | integer | the card's place in its column, where 0 is the top |
| search_text, name_search, created_at, updated_at | | set by the server |
| created_by, updated_by | text | who added the record and who changed it last; set by the server ([`data-and-api.md`](data-and-api.md)) |

Expected revenue isn't stored. It's worked out when read, so it can never disagree with the value and probability.

**stage_changes**

| Column | Type | Rules |
|---|---|---|
| id | integer | primary key |
| deal_id | integer | foreign key, `ON DELETE CASCADE` |
| from_stage, to_stage | text | stage keys |
| changed_at | datetime | set by the server |

## Stages

**Stages.** The stages, in order, with their usual probability of close:

| Key | English | Spanish | Probability |
|---|---|---|---|
| new | New | Nuevo | 10% |
| qualified | Qualified | Calificado | 25% |
| proposal | Proposal | Propuesta | 50% |
| negotiation | Negotiation | Negociación | 75% |
| won | Won | Ganado | 100% |
| lost | Lost | Perdido | 0% |

The stages are a fixed list. In the API's schema they are a literal type, so the frontend's generated types know the six keys.

## Changing a deal's stage

**Changing a deal's stage**, from the pipeline or the deal form, does all of this in one transaction:

1. It saves the new stage. The probability becomes the new stage's usual probability, unless the form sent a figure in the same save that differs from the one the deal already had.
2. It adds a `stage_changes` row.
3. If the new stage is Won and the deal has a main contact, the contact's status becomes `customer`, and the contact's `updated_by` becomes the person who moved the deal.
4. It puts the card at the place it was dropped in the new column, or at the top when the stage was changed in the form or with "Move to stage…".

Nothing else changes by itself. Saving a deal without changing its stage adds no entry.

**A probability set by hand** is kept until the stage changes again.

## Deleting

| Deleting | What happens to linked records | What the confirmation says |
|---|---|---|
| A deal | Its activities and stage changes are deleted | "Delete Q3 Renewal? Its 5 activities will be deleted." |

## Table

| Table | Columns | Searched columns |
|---|---|---|
| Deals | Name, Organization, Main contact, Stage, Value, Probability, Close date | name, organization's name, main contact's name |

- In **Deals**, a late deal's close date is shown in dark Raspberry with a "Late" badge.

## Record page

**Deal**: its stage badge, value, probability, expected revenue, close date (with the "Late" badge if it's late), organization and main contact, with Edit and Delete buttons. Below them, its timeline with the **Log activity** form above it.

## Form

**Deal**: name, organization, main contact (both searchable and both optional), stage, value in USD, probability in % and close date. A deal added from a pipeline column starts with that column's stage. Choosing a main contact who belongs to an organization fills in the organization if it's empty. After a move to Won or Lost, the form offers **Set close date to today** (decision 7).
