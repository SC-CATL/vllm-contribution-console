from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


class WorkspaceRepository:
    """Read-only access to the existing contribution workspace.

    The repository never writes to the workspace. All paths are resolved and
    checked so API callers cannot escape the workspace root.
    """

    def __init__(self, workspace: Path) -> None:
        self.workspace = workspace.resolve()

    def resolve(self, relative: str | Path) -> Path:
        rel = Path(relative)
        if rel.is_absolute():
            raise ValueError("absolute paths are not allowed")
        target = (self.workspace / rel).resolve()
        if not target.is_relative_to(self.workspace):
            raise ValueError("path escapes workspace")
        return target

    def exists(self, relative: str | Path) -> bool:
        try:
            return self.resolve(relative).exists()
        except ValueError:
            return False

    def read_text(self, relative: str | Path, default: str | None = None) -> str:
        path = self.resolve(relative)
        if not path.is_file():
            if default is not None:
                return default
            raise FileNotFoundError(str(relative))
        return path.read_text(encoding="utf-8-sig", errors="replace")

    def read_json(self, relative: str | Path, default: Any = None) -> Any:
        path = self.resolve(relative)
        if not path.is_file():
            return default
        try:
            return json.loads(path.read_text(encoding="utf-8-sig", errors="replace"))
        except (json.JSONDecodeError, OSError):
            return default

    def read_bytes_info(self, path: Path) -> dict[str, Any]:
        stat = path.stat()
        return {
            "size": stat.st_size,
            "modified_at": datetime.fromtimestamp(
                stat.st_mtime, tz=timezone.utc
            ).isoformat(timespec="seconds"),
        }

    def claim_dirs(self) -> list[Path]:
        base = self.workspace / "claims"
        if not base.is_dir():
            return []
        dirs = [
            child
            for child in base.iterdir()
            if child.is_dir() and child.name.isdigit()
        ]
        return sorted(dirs, key=lambda p: int(p.name))

    def template_files(self) -> list[Path]:
        base = self.workspace / "templates"
        if not base.is_dir():
            return []
        return sorted(
            (p for p in base.rglob("*") if p.is_file() and not p.name.startswith(".")),
            key=lambda p: p.relative_to(base).as_posix(),
        )

    def data_dir_file(self, path: Path) -> dict[str, Any]:
        return self.read_bytes_info(path)
