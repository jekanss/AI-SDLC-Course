# Spec: Activities and timelines

Part of the Accountable spec. Start with [`docs/spec.md`](../spec.md): it sums up the product, defines the words the spec uses and lists every area file. "Decision N" refers to [`decisions.md`](decisions.md).

Stage-change entries are written by the deal rules in [`deals.md`](deals.md).

## Data

**activities**

| Column | Type | Rules |
|---|---|---|
| id | integer | primary key |
| type | text | `note`, `call` or `email` |
| contact_id | integer, nullable | foreign key, `ON DELETE CASCADE` |
| deal_id | integer, nullable | foreign key, `ON DELETE CASCADE` |
| description | text | required, up to 5,000 characters |
| occurred_on | date | required; defaults to today |
| follow_up_date | date, nullable | optional |
| done | boolean | defaults to false; only shown when there's a follow-up date. An activity with no follow-up date is never done, whether it's created or edited that way |
| created_at, updated_at | datetime | set by the server; `created_at` orders entries within a day |
| created_by, updated_by | text | who logged the activity and who changed it last, such as by ticking Done; set by the server ([`data-and-api.md`](data-and-api.md)) |

A check constraint makes sure exactly one of `contact_id` and `deal_id` is set.

## Deleting

| Deleting | What happens to linked records | What the confirmation says |
|---|---|---|
| An activity | Nothing else | "Delete this call?" |

## Timelines

**Timelines** list entries newest first, by `occurred_on` for activities and `changed_at` for stage changes, then by creation time.

- A **deal's timeline** shows its activities and its stage changes.
- A **contact's timeline** shows its own activities, plus the activities and stage changes of the deals where it is the main contact (decision 9).
- The dashboard's **recent activity** shows the 10 newest entries of any kind, each linking to its record.

## Logging an activity

The form is inline, above the timeline. It has the type (three toggle buttons, Note, Call and Email, with Note chosen), a description, the date (today by default) and an optional follow-up date. **Log activity** saves it, and the entry appears at the top of the timeline. A follow-up shows on the dashboard until it's marked done.

## A timeline entry

A timeline entry shows:

- the type's icon and name
- the date, as relative time for the last 7 days ("2 days ago") and a full date before that
- for an activity, the name of the person who added it, before the date: "Ana Ruiz · 2 days ago". Sample data's activities say "Sample data · 2 days ago"
- the description
- the follow-up date with its Done checkbox, if there is one
- the deal's name, when it comes from a deal (on a contact's timeline)
- Edit and Delete buttons for activities

A stage change shows "Moved from Proposal to Negotiation", with the two stage badges. It doesn't say who moved the deal.
