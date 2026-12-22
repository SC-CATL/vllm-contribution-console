from __future__ import annotations

import hashlib
import json
import re
from pathlib import Path
from typing import Any

from app.application.methodology_service import MethodologyService
from app.infrastructure.state_store import StateStore
from app.infrastructure.workspace_repository import WorkspaceRepository

_GATE_LINE_RE = re.compile(
    r"^-\s*\[( |x|X)\]\s*(?:旧\s*)?((?:Gate\s+\d+(?:/\d+)*[^：:]*?))\s*[：:]\s*(.+?)\s*$"
)
_GATE_NUM_RE = re.compile(r"Gate\s+(\d+(?:/\d+)*)")
_TABLE_SEPARATOR_RE = re.compile(r"^:?-{2,}:?$")


def _strip_md(text: str) -> str:
    text = re.sub(r"\*\*(.+?)\*\*", r"\1", text)
    text = re.sub(r"`(.+?)`", r"\1", text)
    text = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", r"\1", text)
    return text.strip()


def _first_heading(text: str, fallback: str) -> str:
    match = re.search(r"(?m)^#\s+(.+?)\s*$", text)
    return match.group(1).strip() if match else fallback


class ClaimsService:
    """Read-only view over ``claims/<issue>/`` archives plus app confirmations."""

    def __init__(
        self,
        repo: WorkspaceRepository,
        store: StateStore,
        methodology: MethodologyService | None = None,
    ) -> None:
        self.repo = repo
        self.store = store
        self.methodology = methodology or MethodologyService(repo)

    # ── public API ───────────────────────────────────────────────────────

    def list_claims(self) -> list[dict[str, Any]]:
        items = [self._summary(claim_dir.name) for claim_dir in self.repo.claim_dirs()]
        return [item for item in items if item is not None]

    def list_claim_numbers(self) -> list[str]:
        return [claim_dir.name for claim_dir in self.repo.claim_dirs()]

    def get_claim(self, issue: str) -> dict[str, Any]:
        issue = self._validate_issue(issue)
        claim_dir = self._claim_dir(issue)
        if not claim_dir.is_dir():
            raise FileNotFoundError(f"claim {issue} not found")

        readme = self._read_text(claim_dir / "README.md", default="")
        metadata = self._parse_metadata(readme)
        issue_data = self._load_json(claim_dir / "upstream" / "issue.json", {})
        upstream_comments = self._load_json(
            claim_dir / "upstream" / "comments.json", []
        )
        timeline = self._load_json(claim_dir / "upstream" / "timeline.json", [])
        claim_comment_snapshot = self._load_json(
            claim_dir / "upstream" / "claim-comment.json", None
        )
        provenance = self._load_provenance(claim_dir / "provenance.jsonl")
        gates, gate_progress = self._build_gates(readme, issue)
        pr_gates, pr_gate_progress, pr_confirmations = self._build_pr_gates(issue)
        understanding = self._load_understanding(claim_dir / "understanding")
        comment_sets = self._load_comment_sets(claim_dir / "comments")
        drafts = self._load_local_drafts(claim_dir / "drafts")
        snapshots = self._list_snapshots(claim_dir / "upstream" / "snapshots")
        files = self._list_files(claim_dir)

        title = ""
        if isinstance(issue_data, dict):
            title = str(issue_data.get("title") or "")
        if not title:
            title = metadata.get("标题") or f"#{issue}"

        summary = {
            "issue": issue,
            "title": title,
            "html_url": (
                issue_data.get("html_url")
                if isinstance(issue_data, dict)
                else None
            )
            or f"https://github.com/vllm-project/vllm/issues/{issue}",
            "author": self._login(issue_data.get("user")) if isinstance(issue_data, dict) else None,
            "state": issue_data.get("state") if isinstance(issue_data, dict) else None,
            "labels": self._label_names(issue_data.get("labels")) if isinstance(issue_data, dict) else [],
            "metadata": metadata,
            "claim_status": metadata.get("当前认领状态", ""),
            "deadline": metadata.get("冷静期检查时间", ""),
            "gate_progress": gate_progress,
            "pr_gate_progress": pr_gate_progress,
            "last_provenance": provenance[-1] if provenance else None,
            "understanding_count": len(understanding),
        }

        return {
            **summary,
            "readme": readme,
            "upstream": {
                "issue": self._simplify_issue(issue_data),
                "comments": self._simplify_comments(upstream_comments),
                "timeline": self._simplify_timeline(timeline),
                "claim_comment_snapshot": self._simplify_claim_snapshot(
                    claim_comment_snapshot
                ),
                "snapshots": snapshots,
            },
            "gates": gates,
            "gate_progress": gate_progress,
            "confirmations": self.store.list_confirmations(issue),
            "pr_gates": pr_gates,
            "pr_gate_progress": pr_gate_progress,
            "pr_confirmations": pr_confirmations,
            "provenance": provenance,
            "understanding": understanding,
            "comments": comment_sets,
            "local_drafts": drafts,
            "files": files,
            "source_commit": self._extract_source_commit(provenance),
        }

    def read_file(self, issue: str, relative_path: str) -> dict[str, Any]:
        issue = self._validate_issue(issue)
        claim_dir = self._claim_dir(issue)
        if not claim_dir.is_dir():
            raise FileNotFoundError(f"claim {issue} not found")
        rel = Path(relative_path)
        if rel.is_absolute():
            raise ValueError("absolute paths are not allowed")
        target = (claim_dir / rel).resolve()
        if not target.is_relative_to(claim_dir):
            raise ValueError("path escapes claim directory")
        if not target.is_file():
            raise FileNotFoundError(relative_path)
        raw = target.read_bytes()
        had_bom = raw.startswith(b"\xef\xbb\xbf")
        text = raw.decode("utf-8-sig", errors="replace")
        return {
            "issue": issue,
            "path": target.relative_to(claim_dir).as_posix(),
            "content": text,
            "had_bom": had_bom,
            "size": len(raw),
            "sha256": hashlib.sha256(raw).hexdigest(),
        }

    # ── internals ────────────────────────────────────────────────────────

    @staticmethod
    def _validate_issue(issue: str) -> str:
        issue = str(issue).strip()
        if not issue.isdigit():
            raise ValueError("issue number must be digits")
        return issue

    def _claim_dir(self, issue: str) -> Path:
        return self.repo.resolve(Path("claims") / issue)

    def _summary(self, issue: str) -> dict[str, Any] | None:
        try:
            detail = self.get_claim(issue)
        except (FileNotFoundError, ValueError):
            return None
        keys = [
            "issue",
            "title",
            "html_url",
            "author",
            "state",
            "labels",
            "metadata",
            "claim_status",
            "deadline",
            "gate_progress",
            "pr_gate_progress",
            "last_provenance",
            "understanding_count",
        ]
        return {key: detail.get(key) for key in keys}

    @staticmethod
    def _read_text(path: Path, default: str = "") -> str:
        if not path.is_file():
            return default
        return path.read_text(encoding="utf-8-sig", errors="replace")

    def _load_json(self, path: Path, default: Any) -> Any:
        if not path.is_file():
            return default
        try:
            return json.loads(path.read_text(encoding="utf-8-sig", errors="replace"))
        except (json.JSONDecodeError, OSError):
            return default

    def _parse_metadata(self, readme: str) -> dict[str, str]:
        metadata: dict[str, str] = {}
        in_table = False
        for line in readme.splitlines():
            stripped = line.strip()
            if not stripped.startswith("|"):
                if in_table:
                    break
                continue
            cells = [cell.strip() for cell in stripped.strip("|").split("|")]
            if len(cells) < 2:
                continue
            if all(_TABLE_SEPARATOR_RE.match(cell) for cell in cells if cell):
                continue
            if cells[0] == "项目" and cells[1] == "内容":
                in_table = True
                continue
            in_table = True
            key = _strip_md(cells[0])
            value = _strip_md(" | ".join(cells[1:]))
            if key:
                metadata[key] = value
        return metadata

    def _build_gates(
        self, readme: str, issue: str
    ) -> tuple[list[dict[str, Any]], dict[str, int]]:
        archive_gates: dict[int, dict[str, Any]] = {}
        marker = readme.find("后续 Gate 状态")
        section = readme[marker:] if marker >= 0 else readme
        for line in section.splitlines():
            match = _GATE_LINE_RE.match(line.strip())
            if not match:
                continue
            checked = match.group(1).lower() == "x"
            numbers_match = _GATE_NUM_RE.search(match.group(2))
            if not numbers_match:
                continue
            numbers = [
                int(part) for part in numbers_match.group(1).split("/") if part.isdigit()
            ]
            text = _strip_md(match.group(3))
            for number in numbers:
                archive_gates[number] = {
                    "gate": number,
                    "checked_in_archive": checked,
                    "readme_text": text,
                    "line": line.strip(),
                }

        confirmations = self.store.list_confirmations(issue)
        by_gate: dict[int, list[dict[str, Any]]] = {}
        for confirmation in confirmations:
            by_gate.setdefault(int(confirmation["gate"]), []).append(confirmation)

        all_numbers = sorted(set(range(0, 15)) | set(archive_gates) | set(by_gate))
        gates: list[dict[str, Any]] = []
        confirmed_count = 0
        for number in all_numbers:
            archive = archive_gates.get(
                number,
                {
                    "gate": number,
                    "checked_in_archive": False,
                    "readme_text": "",
                    "line": "",
                },
            )
            app_confirmations = by_gate.get(number, [])
            app_confirmed = bool(app_confirmations)
            is_confirmed = bool(archive["checked_in_archive"] or app_confirmed)
            if is_confirmed:
                confirmed_count += 1
            status = (
                "confirmed_app"
                if app_confirmed
                else "confirmed_archive"
                if archive["checked_in_archive"]
                else "pending"
            )
            gates.append(
                {
                    "gate": number,
                    **archive,
                    "app_confirmed": app_confirmed,
                    "confirmations": app_confirmations,
                    "status": status,
                    "confirmed": is_confirmed,
                }
            )
        total = len(gates)
        progress = {
            "total": total,
            "confirmed": confirmed_count,
            "pending": total - confirmed_count,
        }
        return gates, progress

    def _build_pr_gates(
        self, issue: str
    ) -> tuple[list[dict[str, Any]], dict[str, int], list[dict[str, Any]]]:
        """Merge PR-track gate definitions with app-owned PR confirmations.

        The numeric Gate 0-14 ledger stays independent; PR gates (PR-0, ...)
        are parsed from the methodology document and tracked separately.
        """
        flow = self.methodology.load().get("pr_flow") or {}
        definitions = flow.get("gates", [])
        confirmations = self.store.list_pr_confirmations(issue)
        by_gate: dict[str, list[dict[str, Any]]] = {}
        for confirmation in confirmations:
            by_gate.setdefault(str(confirmation["gate_id"]), []).append(confirmation)

        items: list[dict[str, Any]] = []
        confirmed_count = 0
        for definition in definitions:
            gate_id = definition["id"]
            gate_confirmations = by_gate.get(gate_id, [])
            is_confirmed = bool(gate_confirmations)
            if is_confirmed:
                confirmed_count += 1
            items.append(
                {
                    "id": gate_id,
                    "number": definition["number"],
                    "title": definition["title"],
                    "stage": definition["stage"],
                    "stage_title": definition["stage_title"],
                    "anchor": definition["anchor"],
                    "app_confirmed": is_confirmed,
                    "confirmations": gate_confirmations,
                    "status": "confirmed_app" if is_confirmed else "pending",
                    "confirmed": is_confirmed,
                }
            )
        total = len(items)
        progress = {
            "total": total,
            "confirmed": confirmed_count,
            "pending": total - confirmed_count,
        }
        return items, progress, confirmations

    def _load_provenance(self, path: Path) -> list[dict[str, Any]]:
        if not path.is_file():
            return []
        events: list[dict[str, Any]] = []
        for index, line in enumerate(
            path.read_text(encoding="utf-8-sig", errors="replace").splitlines(), start=1
        ):
            line = line.strip()
            if not line:
                continue
            try:
                event = json.loads(line)
                if isinstance(event, dict):
                    event.setdefault("seq", index)
                    events.append(event)
            except json.JSONDecodeError:
                continue
        events.sort(key=lambda item: (item.get("seq", 0), item.get("observed_at_utc", "")))
        return events

    def _load_understanding(self, directory: Path) -> list[dict[str, Any]]:
        if not directory.is_dir():
            return []
        docs: list[dict[str, Any]] = []
        for path in sorted(directory.iterdir(), key=lambda p: p.name):
            if not path.is_file() or path.name.startswith("."):
                continue
            content = path.read_text(encoding="utf-8-sig", errors="replace")
            docs.append(
                {
                    "name": path.name,
                    "slug": path.stem,
                    "title": _first_heading(content, path.stem),
                    "content": content,
                    "filled": "<!--" not in content
                    or not re.search(r"<!--.*?-->", content, re.DOTALL),
                    "human_required": path.name.startswith("05-"),
                    "size": path.stat().st_size,
                }
            )
        return docs

    def _load_comment_sets(self, directory: Path) -> list[dict[str, Any]]:
        if not directory.is_dir():
            return []
        sets: list[dict[str, Any]] = []
        for child in sorted(directory.iterdir(), key=lambda p: p.name):
            if not child.is_dir():
                continue
            meta = self._load_json(child / "meta.json", {})
            files: list[dict[str, Any]] = []
            for path in sorted(child.iterdir(), key=lambda p: p.name):
                if not path.is_file() or path.name.startswith("."):
                    continue
                raw = path.read_bytes()
                had_bom = raw.startswith(b"\xef\xbb\xbf")
                if path.suffix.lower() in {".md", ".diff", ".json", ".txt"}:
                    files.append(
                        {
                            "name": path.name,
                            "content": raw.decode("utf-8-sig", errors="replace"),
                            "had_bom": had_bom,
                            "size": len(raw),
                        }
                    )
                else:
                    files.append(
                        {
                            "name": path.name,
                            "content": "",
                            "had_bom": had_bom,
                            "size": len(raw),
                            "binary": True,
                        }
                    )
            sets.append({"directory": child.name, "meta": meta, "files": files})
        return sets

    def _load_local_drafts(self, directory: Path) -> list[dict[str, Any]]:
        if not directory.is_dir():
            return []
        drafts: list[dict[str, Any]] = []
        for path in sorted(directory.rglob("*")):
            if not path.is_file() or path.name.startswith("."):
                continue
            drafts.append(
                {
                    "path": path.relative_to(directory).as_posix(),
                    "title": _first_heading(
                        self._read_text(path), path.stem
                    ),
                    "content": self._read_text(path),
                    "size": path.stat().st_size,
                }
            )
        return drafts

    def _list_snapshots(self, directory: Path) -> list[dict[str, Any]]:
        if not directory.is_dir():
            return []
        snapshots: list[dict[str, Any]] = []
        for child in sorted(directory.iterdir()):
            if child.is_dir():
                snapshots.append(
                    {
                        "name": child.name,
                        "files": sorted(p.name for p in child.iterdir() if p.is_file()),
                    }
                )
        return snapshots

    def _list_files(self, claim_dir: Path) -> list[dict[str, Any]]:
        files: list[dict[str, Any]] = []
        for path in sorted(claim_dir.rglob("*")):
            if not path.is_file() or path.name.startswith("."):
                continue
            stat = path.stat()
            files.append(
                {
                    "path": path.relative_to(claim_dir).as_posix(),
                    "size": stat.st_size,
                }
            )
        return files

    @staticmethod
    def _login(user: Any) -> str | None:
        if isinstance(user, dict):
            login = user.get("login")
            return str(login) if login else None
        return None

    @staticmethod
    def _label_names(labels: Any) -> list[str]:
        if not isinstance(labels, list):
            return []
        names: list[str] = []
        for label in labels:
            if isinstance(label, dict) and label.get("name"):
                names.append(str(label["name"]))
            elif isinstance(label, str):
                names.append(label)
        return names

    def _simplify_issue(self, data: Any) -> dict[str, Any] | None:
        if not isinstance(data, dict):
            return None
        return {
            "number": data.get("number"),
            "title": data.get("title"),
            "body": data.get("body", ""),
            "state": data.get("state"),
            "state_reason": data.get("state_reason"),
            "author": self._login(data.get("user")),
            "assignees": [
                self._login(item) for item in (data.get("assignees") or [])
            ],
            "labels": self._label_names(data.get("labels")),
            "created_at": data.get("created_at"),
            "updated_at": data.get("updated_at"),
            "comments_count": data.get("comments"),
            "html_url": data.get("html_url"),
            "milestone": (data.get("milestone") or {}).get("title")
            if isinstance(data.get("milestone"), dict)
            else None,
            "reactions_total": (data.get("reactions") or {}).get("total_count", 0)
            if isinstance(data.get("reactions"), dict)
            else 0,
        }

    def _simplify_comments(self, data: Any) -> list[dict[str, Any]]:
        if not isinstance(data, list):
            return []
        comments: list[dict[str, Any]] = []
        for item in data:
            if not isinstance(item, dict):
                continue
            comments.append(
                {
                    "id": item.get("id"),
                    "author": self._login(item.get("user")),
                    "author_association": item.get("author_association"),
                    "body": item.get("body", ""),
                    "html_url": item.get("html_url"),
                    "created_at": item.get("created_at"),
                    "updated_at": item.get("updated_at"),
                    "is_bot": self._login(item.get("user")) == "github-actions[bot]"
                    or str(self._login(item.get("user")) or "").endswith("[bot]"),
                }
            )
        comments.sort(key=lambda c: c.get("created_at") or "")
        return comments

    def _simplify_timeline(self, data: Any) -> list[dict[str, Any]]:
        if not isinstance(data, list):
            return []
        events: list[dict[str, Any]] = []
        for item in data:
            if not isinstance(item, dict):
                continue
            event_type = str(item.get("event") or "unknown")
            actor = item.get("actor") or item.get("user") or {}
            entry: dict[str, Any] = {
                "event": event_type,
                "actor": self._login(actor),
                "created_at": item.get("created_at"),
                "html_url": item.get("html_url"),
            }
            label = item.get("label")
            if isinstance(label, dict) and label.get("name"):
                entry["label"] = label["name"]
            if event_type == "commented":
                entry["body"] = item.get("body", "")
                entry["comment_id"] = item.get("id")
            events.append(entry)
        events.sort(key=lambda e: e.get("created_at") or "")
        return events

    def _simplify_claim_snapshot(self, data: Any) -> dict[str, Any] | None:
        if not isinstance(data, dict):
            return None
        return {
            "id": data.get("id"),
            "author": self._login(data.get("user")),
            "body": data.get("body", ""),
            "html_url": data.get("html_url"),
            "created_at": data.get("created_at"),
            "updated_at": data.get("updated_at"),
        }

    @staticmethod
    def _extract_source_commit(provenance: list[dict[str, Any]]) -> str | None:
        for event in reversed(provenance):
            for key in ("source_commit", "base_commit", "commit"):
                value = event.get(key)
                if isinstance(value, str) and value:
                    return value
        return None
