from __future__ import annotations

import re
from pathlib import Path
from typing import Any

from app.infrastructure.workspace_repository import WorkspaceRepository


def _first_heading(text: str, fallback: str) -> str:
    match = re.search(r"(?m)^#\s+(.+?)\s*$", text)
    return match.group(1).strip() if match else fallback


class TemplateService:
    """Read-only listing of markdown templates under ``templates/``."""

    def __init__(self, repo: WorkspaceRepository) -> None:
        self.repo = repo

    def list_templates(self) -> list[dict[str, Any]]:
        base = self.repo.resolve("templates")
        items: list[dict[str, Any]] = []
        for path in self.repo.template_files():
            relative = path.relative_to(base).as_posix()
            content = path.read_text(encoding="utf-8-sig", errors="replace")
            group = "understanding" if relative.startswith("understanding/") else "general"
            items.append(
                {
                    "path": relative,
                    "name": path.name,
                    "group": group,
                    "group_label": "理解笔记模板" if group == "understanding" else "通用沟通模板",
                    "title": _first_heading(content, path.stem),
                    "content": content,
                    "size": path.stat().st_size,
                }
            )
        return items

    def get_template(self, relative_path: str) -> dict[str, Any]:
        base = self.repo.resolve("templates")
        rel = Path(relative_path)
        if rel.is_absolute():
            raise ValueError("absolute paths are not allowed")
        target = (base / rel).resolve()
        if not target.is_relative_to(base):
            raise ValueError("path escapes templates directory")
        if not target.is_file():
            raise FileNotFoundError(relative_path)
        content = target.read_text(encoding="utf-8-sig", errors="replace")
        return {
            "path": target.relative_to(base).as_posix(),
            "name": target.name,
            "title": _first_heading(content, target.stem),
            "content": content,
            "size": target.stat().st_size,
        }
