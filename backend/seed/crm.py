"""The CRM's sample data.

``seed_crm(conn, today, size)`` fills empty tables with realistic, fictional
records. It uses ``random.Random(42)``, so it always produces the same records,
and every date is a number of days before or after ``today``. The random
choices never depend on the date itself, so seeding a day later gives the same
records with every date moved by one day.
"""

from __future__ import annotations

import random
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta

import sqlalchemy as sa
from sqlalchemy.engine import Connection

from backend.core import clock
from backend.crm import search
from backend.crm.rules import usual_probability
from backend.crm.stages import OPEN_STAGES
from backend.crm.tables import activities, contacts, deals, organizations, stage_changes

INDUSTRIES = ("Technology", "Manufacturing", "Healthcare", "Retail", "Logistics", "Finance")

SUFFIXES = {
    "Technology": ("Labs", "Software", "Systems", "Digital"),
    "Manufacturing": ("Works", "Fabrication", "Industries", "Machining"),
    "Healthcare": ("Health", "Clinics", "Medical", "Care Group"),
    "Retail": ("Goods", "Outfitters", "Market", "Home & Living"),
    "Logistics": ("Freight", "Logistics", "Transit", "Shipping"),
    "Finance": ("Capital", "Partners", "Advisors", "Financial"),
}

PREFIXES = (
    "Alderbrook", "Bramblecove", "Cinderpeak", "Dunmore Vale", "Emberwick", "Fallowmere",
    "Glimmerstone", "Hollowpine", "Ivywatch", "Juniper Hollow", "Kettleridge", "Lumenfield",
    "Marrowgate", "Nettlebrook", "Oakhaven", "Pebblecreek", "Quillmont", "Ravenmoor",
    "Saltmarsh", "Thistledown", "Umberfall", "Vantage Hollow", "Willowmere", "Yarrowby",
    "Zephyrine", "Amberlode", "Brightwater Mill", "Cobaltine", "Driftmoor", "Elmstead",
    "Foxglove", "Graniteview", "Heathercombe", "Ironvale", "Larchmont Row", "Mistral Peak",
    "Northcairn", "Orchard Lane", "Pinecrest Ford", "Quarrystone", "Redfern", "Silverbirch",
    "Tamarisk", "Upland Reach", "Verdigris", "Wrenfield", "Ashcombe", "Blackthorn Quay",
    "Copperwick", "Dewberry", "Eastmere", "Fieldstone", "Goldcrest", "Hawthorne Bay",
)

FIRST_NAMES = (
    "Ana", "Álvaro", "Beatriz", "Carlos", "Chloé", "Daniel", "Elena", "Fatima", "Gabriel",
    "Hana", "Isabel", "Jonas", "Kenji", "Laura", "Mateo", "Nadia", "Óscar", "Priya", "Quentin",
    "Rosa", "Samuel", "Tomás", "Uma", "Valentina", "William", "Ximena", "Yusuf", "Zoe",
    "Amelia", "Benjamin", "Camila", "Diego", "Emma", "Felipe", "Grace", "Hugo", "Iris",
    "Javier", "Kofi", "Lucía", "Marcus", "Noor", "Olivia", "Pablo", "Renée", "Sofia", "Theo",
    "Victor", "Wen", "Yara", "Adrián", "Bianca", "Connor", "Dalia", "Ethan", "Frida",
)

LAST_NAMES = (
    "Ruiz", "Peña", "Okafor", "Lindqvist", "Moreau", "Tanaka", "Haddad", "Kowalski",
    "Fernández", "O'Brien", "Novak", "Silva", "Andersen", "Castillo", "Dubois", "Eriksen",
    "García", "Hoffman", "Ibarra", "Jensen", "Kim", "López", "Müller", "Nakamura", "Ortega",
    "Patel", "Quinn", "Rossi", "Schmidt", "Torres", "Ueda", "Vargas", "Walsh", "Young",
    "Zhang", "Mendoza", "Brennan", "Carvalho", "Delgado", "Esposito",
)

JOB_TITLES = (
    "Chief Executive Officer", "Chief Financial Officer", "Head of Operations",
    "Operations Manager", "Procurement Manager", "IT Director", "VP of Sales",
    "Office Manager", "Purchasing Lead", "Logistics Coordinator", "Plant Manager",
    "Head of Finance", "Controller", "Product Manager", "Facilities Manager",
    "Clinical Director", "Store Operations Lead", "Supply Chain Analyst", None,
)

DEAL_NAMES = (
    "Q3 Renewal", "Annual Support Plan", "Fleet Tracking Rollout", "Data Platform Pilot",
    "Warehouse Expansion", "Payroll Migration", "Security Audit", "Point of Sale Upgrade",
    "Patient Portal", "Inventory Sync", "Route Planning Licence", "Analytics Workshop",
    "Cloud Backup Plan", "Onboarding Package", "Equipment Lease", "Compliance Review",
    "Training Programme", "Network Refresh", "Loyalty Programme", "Telehealth Bundle",
    "Quality Control Suite", "Cold Chain Monitoring", "Treasury Dashboard", "Customer Portal",
    "Spare Parts Contract", "Store Opening Kit", "Clinic Scheduling", "Freight Insurance",
    "Pricing Engine", "Maintenance Agreement", "Mobile Ordering", "Risk Assessment",
    "Label Printing Upgrade", "Shift Planning Tool", "Vendor Portal", "Returns Processing",
    "Fraud Monitoring", "Production Line Sensors", "Billing Automation", "Seasonal Campaign",
    "Lab Results Integration", "Dock Scheduling", "Expense Management", "Website Rebuild",
    "Energy Monitoring", "Staff Uniforms Order", "Audit Preparation", "Data Migration",
    "Field Service App", "Consulting Retainer",
)

ORG_NOTES = (
    "Prefers calls in the morning. Budget is set every January.",
    "Long-standing customer. Ask about their second site before the next renewal.",
    "Introduced through a trade fair. Decisions go through a small committee.",
    "Very price-conscious. They compare at least three suppliers every time.",
    "Growing fast this year, with two new locations planned.",
    "Wants everything in writing before a call. Send an agenda first.",
)

CALL_NOTES = (
    "Called {first} about the timeline. They want a proposal by the end of the month.",
    "Spoke with {first} about pricing. They asked for a breakdown by site.",
    "Quick call with {first}: the budget is approved, waiting on legal.",
    "Called {first} to check in. No change on their side yet.",
    "Call with {first} and their finance team about payment terms.",
    "Went through the rollout plan with {first}. They're happy with the schedule.",
    "{first} called with questions about support hours.",
    "Discussed the renewal with {first}. They want to add more users.",
)

EMAIL_NOTES = (
    "Sent {first} the updated proposal.",
    "Emailed {first} the case study they asked for.",
    "Sent {first} a summary of today's meeting and the next steps.",
    "{first} replied: they need the security questionnaire filled in.",
    "Sent {first} the contract for review.",
    "Emailed {first} a few dates for a demo.",
    "{first} asked for references from customers in the same industry.",
)

NOTE_NOTES = (
    "{first} is moving to a new role next quarter. Find out who takes over.",
    "Met {first} at the regional trade fair. Interested in a pilot.",
    "{first} mentioned a competitor is offering a discount.",
    "Lunch with {first}. Good relationship, open to a bigger order.",
    "{first} prefers short emails with the key figures up front.",
    "The decision is with {first}'s manager now.",
    "{first} shared their plans for next year. Worth a proposal in spring.",
)

FOLLOW_UP_NOTES = (
    "Follow up with {first} on the proposal.",
    "Call {first} back about the contract changes.",
    "Send {first} the revised quote.",
    "Check whether {first} has signed off on the budget.",
    "Book a demo with {first}'s team.",
    "Ask {first} for feedback on the pilot.",
)


@dataclass(frozen=True)
class Size:
    organizations: int
    contacts: int
    contacts_without_org: int
    won: int
    lost: int
    open: dict[str, int] = field(default_factory=dict)
    late: int = 0
    deals_without_contact: int = 0
    activities: int = 0
    overdue: int = 0
    upcoming: int = 0
    done: int = 0
    later: int = 0


SIZES = {
    "sample": Size(
        organizations=30,
        contacts=150,
        contacts_without_org=5,
        won=30,
        lost=15,
        open={"new": 12, "qualified": 12, "proposal": 11, "negotiation": 10},
        late=5,
        deals_without_contact=4,
        activities=400,
        overdue=6,
        upcoming=10,
        done=8,
        later=4,
    ),
    "large": Size(
        organizations=100,
        contacts=1000,
        contacts_without_org=20,
        won=100,
        lost=50,
        open={"new": 40, "qualified": 40, "proposal": 35, "negotiation": 35},
        late=15,
        deals_without_contact=12,
        activities=2000,
        overdue=20,
        upcoming=30,
        done=25,
        later=12,
    ),
}


class _Moments:
    """Turns "days before today" into dates and times, never later than now."""

    def __init__(self, today: date, rng: random.Random):
        self.today = today
        self.rng = rng
        # To the minute, so the times don't depend on how long the seed took.
        self.now = clock.now().replace(second=0, microsecond=0)

    def day(self, days_ago: int) -> date:
        return self.today - timedelta(days=days_ago)

    def at(self, days_ago: int) -> datetime:
        """A working-hours time on that day, moved back to now if it would be later."""
        hour, minute = self.rng.randint(8, 17), self.rng.randint(0, 59)
        day = self.day(days_ago)
        moment = clock.at(day, hour, minute)
        if moment >= self.now:
            moment = max(clock.at(day), self.now - timedelta(minutes=1))
        return moment


def _slug(text: str) -> str:
    from backend.core.text import fold

    return "".join(ch for ch in fold(text) if ch.isalnum())


def _money(rng: random.Random) -> int:
    band = rng.random()
    if band < 0.4:
        low, high = 2_000, 20_000
    elif band < 0.8:
        low, high = 20_000, 80_000
    else:
        low, high = 80_000, 250_000
    return rng.randint(low // 500, high // 500) * 500


def _insert(conn: Connection, table: sa.Table, rows: list[dict]) -> list[int]:
    if not rows:
        return []
    result = conn.execute(table.insert().returning(table.c.id, sort_by_parameter_order=True), rows)
    return list(result.scalars())


def delete_all(conn: Connection) -> None:
    """Deletes every row, children before parents. The schema is never changed."""
    for table in (activities, stage_changes, deals, contacts, organizations):
        conn.execute(sa.delete(table))


def has_records(conn: Connection) -> bool:
    for table in (organizations, contacts, deals, activities):
        if conn.execute(sa.select(sa.literal(1)).select_from(table).limit(1)).first():
            return True
    return False


def seed_crm(conn: Connection, today: date, size: str = "sample") -> None:
    spec = SIZES[size]
    rng = random.Random(42)
    when = _Moments(today, rng)

    # ------------------------------------------------------------ organizations
    prefixes = list(PREFIXES)
    rng.shuffle(prefixes)
    org_specs: list[tuple[str, str]] = []
    taken: set[str] = set()
    for i in range(spec.organizations):
        industry = INDUSTRIES[i % len(INDUSTRIES)]
        prefix = prefixes[i % len(prefixes)]
        suffixes = SUFFIXES[industry]
        j = rng.randrange(len(suffixes))
        while f"{prefix} {suffixes[j]}" in taken:
            j = (j + 1) % len(suffixes)
        taken.add(f"{prefix} {suffixes[j]}")
        org_specs.append((f"{prefix} {suffixes[j]}", industry))

    org_rows = []
    for name, industry in org_specs:
        created = when.at(rng.randint(380, 720))
        org_rows.append(
            {
                "name": name,
                "website": f"https://{_slug(name)}.com" if rng.random() < 0.9 else None,
                "industry": industry if rng.random() < 0.95 else None,
                "notes": rng.choice(ORG_NOTES) if rng.random() < 0.4 else None,
                "search_text": "",
                "created_at": created,
                "updated_at": created,
            }
        )
    # Every industry appears, whatever the random draws.
    for i, industry in enumerate(INDUSTRIES):
        org_rows[i]["industry"] = industry
    org_ids = _insert(conn, organizations, org_rows)
    org_name = {oid: row["name"] for oid, row in zip(org_ids, org_rows)}

    # ------------------------------------------------------------ contacts
    people = [(f, l) for f in FIRST_NAMES for l in LAST_NAMES]
    rng.shuffle(people)
    # Two names the tests and the spec's examples use come first.
    for fixed in (("Ana", "Ruiz"), ("Álvaro", "Peña")):
        people.remove(fixed)
    people = [("Ana", "Ruiz"), ("Álvaro", "Peña"), *people]
    if spec.contacts > len(people):
        raise ValueError("not enough distinct names for this size")
    people = people[: spec.contacts]

    n_customers = round(spec.contacts * 0.25)
    n_qualified = round(spec.contacts * 0.25)
    statuses = (
        ["customer"] * n_customers
        + ["qualified"] * n_qualified
        + ["lead"] * (spec.contacts - n_customers - n_qualified)
    )
    rng.shuffle(statuses)

    # Each organization gets at least one contact; a few contacts have none.
    with_org = spec.contacts - spec.contacts_without_org
    contact_orgs: list[int | None] = list(org_ids)
    contact_orgs += [rng.choice(org_ids) for _ in range(with_org - len(org_ids))]
    rng.shuffle(contact_orgs)
    no_org_slots = set(rng.sample(range(spec.contacts), spec.contacts_without_org))
    it = iter(contact_orgs)
    org_for_contact = [None if i in no_org_slots else next(it) for i in range(spec.contacts)]

    contact_rows = []
    for i, (first, last) in enumerate(people):
        org_id = org_for_contact[i]
        created = when.at(rng.randint(370, 700))
        domain = f"{_slug(org_name[org_id])}.com" if org_id else rng.choice(
            ("mailbox.net", "inbox.org", "postbox.net")
        )
        contact_rows.append(
            {
                "name": f"{first} {last}",
                "email": f"{_slug(first)}.{_slug(last)}@{domain}" if rng.random() < 0.92 else None,
                "phone": (
                    f"+1 (555) {rng.randint(200, 999)}-{rng.randint(1000, 9999)}"
                    if rng.random() < 0.8
                    else None
                ),
                "job_title": rng.choice(JOB_TITLES),
                "organization_id": org_id,
                "status": statuses[i],
                "search_text": "",
                "created_at": created,
                "updated_at": created,
            }
        )
    contact_ids = _insert(conn, contacts, contact_rows)
    contact_info = {
        cid: (row["name"].split(" ")[0], row["organization_id"], row["status"])
        for cid, row in zip(contact_ids, contact_rows)
    }
    by_status: dict[str, list[int]] = {"lead": [], "qualified": [], "customer": []}
    for cid, (_first, org_id, status) in contact_info.items():
        if org_id is not None:
            by_status[status].append(cid)

    # ------------------------------------------------------------ deals
    # Each deal: its stage, the path it took, and when (days before today).
    plans: list[dict] = []

    # Won deals close every 12 days or so, one of them today, so each of the
    # last 12 calendar months has revenue won, whatever today's date is.
    step_won = 360 / spec.won
    for k in range(spec.won):
        close_ago = 0 if k == 0 else round(k * step_won) + rng.randint(0, max(1, int(step_won / 2)))
        plans.append(_closed_plan(rng, "won", close_ago))
    step_lost = 350 / spec.lost
    for k in range(spec.lost):
        close_ago = round(k * step_lost) + rng.randint(1, max(2, int(step_lost / 2)))
        plans.append(_closed_plan(rng, "lost", close_ago))
    open_plans = []
    for stage in OPEN_STAGES:
        for _ in range(spec.open[stage]):
            open_plans.append(_open_plan(rng, stage))
    for plan in rng.sample(open_plans, spec.late):
        plan["close_ago"] = rng.randint(1, 30)  # late: the close date has passed
    plans += open_plans

    deal_names = _deal_names(rng, len(plans))
    no_contact = set(rng.sample(range(len(plans)), spec.deals_without_contact))
    deal_rows = []
    for i, plan in enumerate(plans):
        if i in no_contact:
            contact_id = None
            org_id = rng.choice(org_ids)
        else:
            if plan["stage"] == "won":
                pool = by_status["customer"]
            elif plan["stage"] == "lost":
                pool = by_status["lead"] + by_status["qualified"] + by_status["customer"]
            else:
                pool = (
                    by_status["lead"] + by_status["qualified"]
                    if rng.random() < 0.8
                    else by_status["customer"]
                )
            contact_id = rng.choice(pool)
            org_id = contact_info[contact_id][1]
        probability = usual_probability(plan["stage"])
        if plan["stage"] in OPEN_STAGES and rng.random() < 0.1:
            probability = max(5, min(95, probability + rng.choice((-10, -5, 5, 10, 15))))
        created = when.at(plan["created_ago"])
        deal_rows.append(
            {
                "name": deal_names[i],
                "organization_id": org_id,
                "contact_id": contact_id,
                "stage": plan["stage"],
                "value": _money(rng),
                "probability": probability,
                "close_date": when.day(plan["close_ago"]),
                "position": 0,
                "search_text": "",
                "created_at": created,
                "updated_at": created,
            }
        )

    # Positions run 0, 1, 2 and so on in each column, by close date.
    by_stage: dict[str, list[int]] = {}
    for i, row in enumerate(deal_rows):
        by_stage.setdefault(row["stage"], []).append(i)
    for indexes in by_stage.values():
        indexes.sort(key=lambda i: (deal_rows[i]["close_date"], i))
        for position, i in enumerate(indexes):
            deal_rows[i]["position"] = position
    deal_ids = _insert(conn, deals, deal_rows)

    change_rows = []
    for deal_id, plan in zip(deal_ids, plans):
        for (from_stage, to_stage), days_ago in zip(plan["path"], plan["move_days"]):
            change_rows.append(
                {
                    "deal_id": deal_id,
                    "from_stage": from_stage,
                    "to_stage": to_stage,
                    "changed_at": when.at(days_ago),
                }
            )
    # Moves on the same day keep their order.
    _order_same_day_moves(change_rows)
    _insert(conn, stage_changes, change_rows)

    # ------------------------------------------------------------ activities
    open_deals = [
        (deal_id, plan) for deal_id, plan in zip(deal_ids, plans) if plan["stage"] in OPEN_STAGES
    ]
    all_deals = list(zip(deal_ids, plans))
    deal_first = {
        deal_id: contact_info[row["contact_id"]][0] if row["contact_id"] else None
        for deal_id, row in zip(deal_ids, deal_rows)
    }

    def first_name_for(target: tuple[str, int]) -> str:
        kind, rid = target
        if kind == "contact":
            return contact_info[rid][0]
        return deal_first[rid] or "the team"

    activity_rows: list[dict] = []

    def add(target, kind, occurred_ago, follow_up_ago=None, done=False):
        first = first_name_for(target)
        if follow_up_ago is not None:
            text = rng.choice(FOLLOW_UP_NOTES)
        else:
            text = rng.choice({"call": CALL_NOTES, "email": EMAIL_NOTES, "note": NOTE_NOTES}[kind])
        created = when.at(occurred_ago)
        activity_rows.append(
            {
                "type": kind,
                "contact_id": target[1] if target[0] == "contact" else None,
                "deal_id": target[1] if target[0] == "deal" else None,
                "description": text.format(first=first),
                "occurred_on": when.day(occurred_ago),
                "follow_up_date": when.day(follow_up_ago) if follow_up_ago is not None else None,
                "done": done,
                "created_at": created,
                "updated_at": created,
            }
        )

    def live_target():
        """A contact, or an open deal: something a follow-up can still be about."""
        if rng.random() < 0.5:
            return ("contact", rng.choice(contact_ids))
        return ("deal", rng.choice(open_deals)[0])

    def kind():
        roll = rng.random()
        return "note" if roll < 0.4 else "call" if roll < 0.75 else "email"

    # Follow-ups, in exact numbers so the dashboard always has some of each.
    for _ in range(spec.overdue):
        due_ago = rng.randint(1, 14)
        add(live_target(), kind(), due_ago + rng.randint(1, 10), due_ago)
    upcoming_days = [0, -1] + [-rng.randint(0, 7) for _ in range(spec.upcoming - 2)]
    for due_ago in upcoming_days:
        add(live_target(), kind(), rng.randint(0, 10), due_ago)
    for _ in range(spec.done):
        due_ago = rng.randint(5, 90)
        add(live_target(), kind(), due_ago + rng.randint(1, 10), due_ago, done=True)
    for _ in range(spec.later):
        add(live_target(), kind(), rng.randint(0, 10), -rng.randint(10, 40))

    # Everything else: notes, calls and emails over the last year.
    remaining = spec.activities - len(activity_rows)
    for _ in range(remaining):
        if rng.random() < 0.55:
            target = ("contact", rng.choice(contact_ids))
            occurred_ago = rng.randint(0, 360)
        else:
            deal_id, plan = rng.choice(all_deals)
            target = ("deal", deal_id)
            newest = max(plan["close_ago"], 0)
            occurred_ago = rng.randint(newest, max(newest, plan["created_ago"]))
        add(target, kind(), occurred_ago)
    _insert(conn, activities, activity_rows)

    # ------------------------------------------------------------ search text
    search.refresh(conn, organization_ids=org_ids, contact_ids=contact_ids, deal_ids=deal_ids)


def _forward_path(rng: random.Random, furthest: str) -> list[str]:
    """The open stages a deal went through, from New to ``furthest``, sometimes skipping one."""
    end = OPEN_STAGES.index(furthest)
    path = ["new"]
    for stage in OPEN_STAGES[1 : end + 1]:
        if stage == furthest or rng.random() < 0.75:
            path.append(stage)
    return path


def _spread(rng: random.Random, start_ago: int, end_ago: int, n: int) -> list[int]:
    """``n`` days, in order, between ``start_ago`` (exclusive) and ``end_ago`` (inclusive)."""
    if n == 0:
        return []
    span = max(start_ago - end_ago, 1)
    picks = sorted((rng.randint(0, span - 1) for _ in range(n)), reverse=True)
    return [end_ago + p for p in picks]


def _closed_plan(rng: random.Random, outcome: str, close_ago: int) -> dict:
    if outcome == "won":
        stages = _forward_path(rng, rng.choice(("proposal", "negotiation", "negotiation")))
    else:
        stages = _forward_path(rng, rng.choice(OPEN_STAGES))
    stages.append(outcome)
    created_ago = close_ago + rng.randint(20, 120)
    moves = list(zip(stages, stages[1:]))
    # The last move, to Won or Lost, is on the close date.
    days = _spread(rng, created_ago, close_ago + 1, len(moves) - 1) + [close_ago]
    return {
        "stage": outcome,
        "created_ago": created_ago,
        "close_ago": close_ago,
        "path": moves,
        "move_days": days,
    }


def _open_plan(rng: random.Random, stage: str) -> dict:
    stages = _forward_path(rng, stage)
    created_ago = rng.randint(10, 150)
    moves = list(zip(stages, stages[1:]))
    return {
        "stage": stage,
        "created_ago": created_ago,
        "close_ago": -rng.randint(5, 120),  # an expected close date ahead
        "path": moves,
        "move_days": _spread(rng, created_ago, 1, len(moves)),
    }


def _order_same_day_moves(rows: list[dict]) -> None:
    """Within one deal, each move is later than the one before it."""
    by_deal: dict[int, list[dict]] = {}
    for row in rows:
        by_deal.setdefault(row["deal_id"], []).append(row)
    for moves in by_deal.values():
        for before, after in zip(moves, moves[1:]):
            if after["changed_at"] <= before["changed_at"]:
                after["changed_at"] = before["changed_at"] + timedelta(minutes=1)


def _deal_names(rng: random.Random, n: int) -> list[str]:
    names = list(DEAL_NAMES)
    rng.shuffle(names)
    out = []
    qualifiers = ("", " Phase 2", " Expansion", " Renewal", " Pilot", " Extension")
    for i in range(n):
        base = names[i % len(names)]
        qualifier = qualifiers[(i // len(names)) % len(qualifiers)]
        out.append(f"{base}{qualifier}")
    # "Q3 Renewal" is the spec's example, so keep it as it is.
    return out
