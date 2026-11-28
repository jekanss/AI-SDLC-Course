"""Models every area shares: requests, a page of results, links and the error body."""

import re
from typing import Annotated
from urllib.parse import urlsplit

from pydantic import AfterValidator, BaseModel, BeforeValidator, ConfigDict, StringConstraints
from pydantic_core import PydanticCustomError


class Model(BaseModel):
    """A response model. Fields with a default are always sent, so the schema marks them required."""

    model_config = ConfigDict(from_attributes=True, json_schema_serialization_defaults_required=True)


class Request(BaseModel):
    """A request body: unknown fields are refused, and text is trimmed."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class ErrorDetail(Model):
    code: str
    fields: dict[str, str]


class ErrorBody(Model):
    error: ErrorDetail


class Ref(Model):
    """A link to another record, by its id and name."""

    id: int
    name: str


class Option(Model):
    """One choice in a form's picker."""

    id: int
    name: str


class Page(Model):
    """A page of results. Each area adds ``items``."""

    total: int
    page: int
    page_size: int


def _blank_to_none(value):
    if isinstance(value, str) and not value.strip():
        return None
    return value


# A required name: 1 to 200 characters once trimmed.
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]


def _trimmed(max_length: int) -> StringConstraints:
    return StringConstraints(strip_whitespace=True, max_length=max_length)


_BLANK_IS_NONE = BeforeValidator(_blank_to_none)

# Optional text: blank becomes None, and it's at most the given number of characters.
OptionalText50 = Annotated[Annotated[str, _trimmed(50)] | None, _BLANK_IS_NONE]
OptionalText100 = Annotated[Annotated[str, _trimmed(100)] | None, _BLANK_IS_NONE]
OptionalText200 = Annotated[Annotated[str, _trimmed(200)] | None, _BLANK_IS_NONE]
OptionalText5000 = Annotated[Annotated[str, _trimmed(5000)] | None, _BLANK_IS_NONE]


_EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _check_email(value: str) -> str:
    if not _EMAIL.match(value):
        raise PydanticCustomError("invalid_email", "This doesn't look like an email address")
    return value


Email = Annotated[Annotated[str, _trimmed(320), AfterValidator(_check_email)] | None, _BLANK_IS_NONE]


def _check_web_address(value: str) -> str:
    """Only http and https: a website is shown as a link, and another scheme, such as
    ``javascript:`` or ``file:``, would run or open something when it's clicked."""
    parts = urlsplit(value)
    if parts.scheme.lower() not in ("http", "https") or not parts.hostname or re.search(r"\s", value):
        raise PydanticCustomError("invalid_url", "This doesn't look like a web address")
    return value


# An optional web address, ``http://`` or ``https://``; blank becomes None.
WebAddress = Annotated[Annotated[str, _trimmed(500), AfterValidator(_check_web_address)] | None, _BLANK_IS_NONE]


def ref(id_: int | None, name: str | None) -> Ref | None:
    return Ref(id=id_, name=name) if id_ is not None and name is not None else None
