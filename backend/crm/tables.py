"""The CRM's five tables, defined on ``core.db.metadata``.

They're in one file so their foreign keys, and the migrations that create
them, are easy to follow. Dates use ``Date`` and times use ``AwareDateTime``.
Who added and last changed a record points at ``core.users``.
"""

import sqlalchemy as sa

from backend.core.db import AwareDateTime, metadata
from backend.core.users import users


def _timestamps() -> list[sa.Column]:
    return [
        sa.Column("created_at", AwareDateTime(), nullable=False),
        sa.Column("updated_at", AwareDateTime(), nullable=False),
    ]


def _authors() -> list[sa.Column]:
    """``created_by`` and ``updated_by``, set by the server from the signed-in person."""
    return [
        sa.Column("created_by", sa.Text, sa.ForeignKey(users.c.id), nullable=False, index=True),
        sa.Column("updated_by", sa.Text, sa.ForeignKey(users.c.id), nullable=False, index=True),
    ]


def _name_search() -> sa.Column:
    """The name folded like ``search_text``, for the top bar's search (decision 12)."""
    return sa.Column("name_search", sa.Text, nullable=False, index=True)


organizations = sa.Table(
    "organizations",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("name", sa.String(200), nullable=False),
    sa.Column("website", sa.Text),
    sa.Column("industry", sa.Text),
    sa.Column("notes", sa.Text),
    sa.Column("search_text", sa.Text, nullable=False),
    _name_search(),
    *_timestamps(),
    *_authors(),
    sa.Index(None, "search_text"),
)

contacts = sa.Table(
    "contacts",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("name", sa.String(200), nullable=False),
    sa.Column("email", sa.Text),
    sa.Column("phone", sa.Text),
    sa.Column("job_title", sa.Text),
    sa.Column(
        "organization_id",
        sa.Integer,
        sa.ForeignKey("organizations.id", ondelete="SET NULL"),
        index=True,
    ),
    sa.Column("status", sa.String(20), nullable=False, server_default="lead"),
    sa.Column("search_text", sa.Text, nullable=False),
    _name_search(),
    *_timestamps(),
    *_authors(),
    sa.Index(None, "search_text"),
)

deals = sa.Table(
    "deals",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("name", sa.String(200), nullable=False),
    sa.Column(
        "organization_id",
        sa.Integer,
        sa.ForeignKey("organizations.id", ondelete="SET NULL"),
        index=True,
    ),
    sa.Column(
        "contact_id",
        sa.Integer,
        sa.ForeignKey("contacts.id", ondelete="SET NULL"),
        index=True,
    ),
    sa.Column("stage", sa.String(20), nullable=False),
    sa.Column("value", sa.Integer, nullable=False),
    sa.Column("probability", sa.Integer, nullable=False),
    sa.Column("close_date", sa.Date, nullable=False),
    sa.Column("position", sa.Integer, nullable=False),
    sa.Column("search_text", sa.Text, nullable=False),
    _name_search(),
    *_timestamps(),
    *_authors(),
    sa.Index(None, "stage", "position"),
    sa.Index(None, "search_text"),
)

_activity_contact = sa.Column(
    "contact_id",
    sa.Integer,
    sa.ForeignKey("contacts.id", ondelete="CASCADE"),
    index=True,
)
_activity_deal = sa.Column(
    "deal_id",
    sa.Integer,
    sa.ForeignKey("deals.id", ondelete="CASCADE"),
    index=True,
)

activities = sa.Table(
    "activities",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("type", sa.String(10), nullable=False),
    _activity_contact,
    _activity_deal,
    sa.Column("description", sa.Text, nullable=False),
    sa.Column("occurred_on", sa.Date, nullable=False),
    sa.Column("follow_up_date", sa.Date),
    sa.Column("done", sa.Boolean, nullable=False, server_default=sa.false()),
    *_timestamps(),
    *_authors(),
    sa.Index(None, "follow_up_date", "done"),
    # Exactly one of contact_id and deal_id is set.
    sa.CheckConstraint(
        sa.or_(
            sa.and_(_activity_contact.is_not(None), _activity_deal.is_(None)),
            sa.and_(_activity_contact.is_(None), _activity_deal.is_not(None)),
        ),
        name="one_target",
    ),
)

stage_changes = sa.Table(
    "stage_changes",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column(
        "deal_id",
        sa.Integer,
        sa.ForeignKey("deals.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    ),
    sa.Column("from_stage", sa.String(20), nullable=False),
    sa.Column("to_stage", sa.String(20), nullable=False),
    sa.Column("changed_at", AwareDateTime(), nullable=False),
)
