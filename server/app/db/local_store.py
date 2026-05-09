import json
from pathlib import Path
from typing import Any


class LocalJsonStore:
    def __init__(self, path: Path) -> None:
        self.path = path
        self.path.parent.mkdir(parents=True, exist_ok=True)

    def read(self) -> list[dict[str, Any]]:
        if not self.path.exists():
            return []
        return json.loads(self.path.read_text(encoding="utf-8"))

    def write(self, items: list[dict[str, Any]]) -> None:
        self.path.write_text(
            json.dumps(items, ensure_ascii=True, indent=2),
            encoding="utf-8",
        )
