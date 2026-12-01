"""Every error leaves the API as ``{ "error": { "code", "fields" } }``.

The frontend turns the codes into messages in the current language, so the
codes here are the whole vocabulary: ``validation``, ``not_found``,
``server_error``, ``unauthenticated``, ``invalid_credentials`` and the field
codes below.
"""

import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

log = logging.getLogger("accountable")

# The field codes the frontend knows.
REQUIRED = "required"
TOO_LONG = "too_long"
INVALID_EMAIL = "invalid_email"
INVALID_URL = "invalid_url"
OUT_OF_RANGE = "out_of_range"
INVALID_CHOICE = "invalid_choice"
NOT_FOUND = "not_found"
INVALID = "invalid"
UNKNOWN_FIELD = "unknown_field"
FIELD_CODES = (
    REQUIRED,
    TOO_LONG,
    INVALID_EMAIL,
    INVALID_URL,
    OUT_OF_RANGE,
    INVALID_CHOICE,
    NOT_FOUND,
    INVALID,
    UNKNOWN_FIELD,
)

# The codes for a whole response.
VALIDATION = "validation"
SERVER_ERROR = "server_error"
# A request addressed to another host name (see core/hosts.py).
INVALID_HOST = "invalid_host"
# A missing, wrong or expired session token (see core/auth.py).
UNAUTHENTICATED = "unauthenticated"
# A wrong email or password at the local sign-in.
INVALID_CREDENTIALS = "invalid_credentials"
ERROR_CODES = (
    VALIDATION,
    NOT_FOUND,
    SERVER_ERROR,
    "method_not_allowed",
    INVALID_HOST,
    UNAUTHENTICATED,
    INVALID_CREDENTIALS,
)


class ApiError(Exception):
    def __init__(self, status: int, code: str, fields: dict[str, str] | None = None):
        super().__init__(code)
        self.status = status
        self.code = code
        self.fields = fields or {}


def not_found() -> ApiError:
    return ApiError(404, NOT_FOUND)


def unauthenticated() -> ApiError:
    return ApiError(401, UNAUTHENTICATED)


def field_errors(fields: dict[str, str]) -> ApiError:
    return ApiError(422, VALIDATION, fields)


def _body(code: str, fields: dict[str, str] | None = None) -> dict:
    return {"error": {"code": code, "fields": fields or {}}}


# Pydantic's error types, mapped to the field codes.
_PYDANTIC_CODES = {
    "missing": REQUIRED,
    "string_too_short": REQUIRED,
    "string_too_long": TOO_LONG,
    "too_long": TOO_LONG,
    "greater_than": OUT_OF_RANGE,
    "greater_than_equal": OUT_OF_RANGE,
    "less_than": OUT_OF_RANGE,
    "less_than_equal": OUT_OF_RANGE,
    "literal_error": INVALID_CHOICE,
    "enum": INVALID_CHOICE,
    "extra_forbidden": UNKNOWN_FIELD,
    "invalid_email": INVALID_EMAIL,
    "invalid_url": INVALID_URL,
    "required": REQUIRED,
}


def _field_name(loc: tuple) -> str:
    parts = [str(p) for p in loc if p not in ("body", "query", "path")]
    return ".".join(parts) or "body"


def _code(err: dict) -> str:
    kind = err.get("type", "")
    if kind in _PYDANTIC_CODES:
        return _PYDANTIC_CODES[kind]
    # A null where a value is needed reads as a missing value.
    if err.get("input") is None and kind.endswith(("_type", "_parsing")):
        return REQUIRED
    return INVALID


def validation_fields(errors) -> dict[str, str]:
    fields: dict[str, str] = {}
    for err in errors:
        name = _field_name(tuple(err.get("loc", ())))
        fields.setdefault(name, _code(err))
    return fields


async def _api_error(_request: Request, exc: ApiError) -> JSONResponse:
    return JSONResponse(_body(exc.code, exc.fields), status_code=exc.status)


async def _validation_error(_request: Request, exc: RequestValidationError) -> JSONResponse:
    return JSONResponse(_body(VALIDATION, validation_fields(exc.errors())), status_code=422)


async def _http_error(_request: Request, exc: StarletteHTTPException) -> JSONResponse:
    code = {401: UNAUTHENTICATED, 404: NOT_FOUND, 405: "method_not_allowed"}.get(exc.status_code, SERVER_ERROR)
    return JSONResponse(_body(code), status_code=exc.status_code)


async def _unexpected_error(request: Request, exc: Exception) -> JSONResponse:
    log.exception("Unexpected error on %s %s", request.method, request.url.path, exc_info=exc)
    return JSONResponse(_body(SERVER_ERROR), status_code=500)


def add_handlers(app: FastAPI) -> None:
    # FastAPI's decorator form, because it types each handler by the exception it handles.
    app.exception_handler(ApiError)(_api_error)
    app.exception_handler(RequestValidationError)(_validation_error)
    app.exception_handler(StarletteHTTPException)(_http_error)
    app.exception_handler(Exception)(_unexpected_error)
