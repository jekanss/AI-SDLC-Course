"""Text helpers for search: folding case and accents, and LIKE patterns."""

import unicodedata


def fold(text: str | None) -> str:
    """Lowercase, without accents: ``fold("Álvaro PEÑA") == "alvaro pena"``."""
    if not text:
        return ""
    decomposed = unicodedata.normalize("NFKD", text)
    stripped = "".join(ch for ch in decomposed if not unicodedata.combining(ch))
    return stripped.casefold()


LIKE_ESCAPE = "\\"


def contains_pattern(text: str) -> str:
    """A LIKE pattern that finds ``text`` anywhere, with %, _ and the backslash taken literally.

    Use it with ``escape=LIKE_ESCAPE``.
    """
    escaped = (
        text.replace(LIKE_ESCAPE, LIKE_ESCAPE * 2)
        .replace("%", LIKE_ESCAPE + "%")
        .replace("_", LIKE_ESCAPE + "_")
    )
    return f"%{escaped}%"


def search_text(*parts: str | None) -> str:
    """The hidden search column: every part folded, one per line."""
    return "\n".join(fold(p) for p in parts if p)
