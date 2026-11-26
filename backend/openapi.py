"""``python -m backend.openapi`` writes the API's schema for the frontend's types."""

import json
from pathlib import Path

from backend.core.config import REPO_ROOT

OPENAPI_PATH = REPO_ROOT / "frontend" / "src" / "shared" / "api" / "openapi.json"


def schema_text() -> str:
    from backend.main import create_app

    return json.dumps(create_app().openapi(), indent=2, ensure_ascii=False, sort_keys=True) + "\n"


def main() -> None:
    OPENAPI_PATH.parent.mkdir(parents=True, exist_ok=True)
    Path(OPENAPI_PATH).write_text(schema_text(), encoding="utf-8", newline="\n")
    print(f"Wrote {OPENAPI_PATH.relative_to(REPO_ROOT).as_posix()}")


if __name__ == "__main__":
    main()
