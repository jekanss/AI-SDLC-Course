"""Answers only requests addressed to an allowed host name.

The API listens on 127.0.0.1, so no other computer can reach it. A web page in
the user's own browser still could, through DNS rebinding: its domain is made to
point at 127.0.0.1, and the browser then treats the API as that page's own
site. Such a request carries the page's domain in its ``Host`` header, so
refusing any host that isn't this computer's own name stops it.
"""

from starlette.datastructures import Headers
from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Receive, Scope, Send

from . import config
from .errors import INVALID_HOST


def host_name(header: str) -> str:
    """``localhost:8000`` → ``localhost``, ``[::1]:8000`` → ``::1``, in lower case."""
    text = header.strip().lower()
    if text.startswith("["):
        return text[1 : text.find("]")] if "]" in text else ""
    return text.split(":", 1)[0].rstrip(".")


class AllowedHostsOnly:
    """ASGI middleware: a 400 with the ``invalid_host`` code for any other host."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] in ("http", "websocket"):
            name = host_name(Headers(scope=scope).get("host", ""))
            # Read on each request, so the tests can change it.
            if name not in config.allowed_hosts():
                body = {"error": {"code": INVALID_HOST, "fields": {}}}
                await JSONResponse(body, status_code=400)(scope, receive, send)
                return
        await self.app(scope, receive, send)
