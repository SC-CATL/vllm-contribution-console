from __future__ import annotations

import re
from typing import Any

from app.infrastructure.workspace_repository import WorkspaceRepository

_HEADING_BOUNDARY_3 = re.compile(r"(?m)^(?:#{1,3} |---\s*$)")
_GATE_BOUNDARY = re.compile(r"(?m)^(?:#{1,4} |---\s*$)")
_SECTION2_BOUNDARY = re.compile(r"(?m)^## ")
_SUBHEADING_BOUNDARY = re.compile(r"(?m)^(?:#{1,3} |---\s*$)")
_CHECKBOX_RE = re.compile(r"^\s*-\s*\[( |x|X)\]\s+(.+?)\s*$")
_NUMBERED_RE = re.compile(r"^\s*(\d+)\.\s+(.+?)\s*$")


def _strip_md(text: str) -> str:
    text = re.sub(r"\*\*(.+?)\*\*", r"\1", text)
    text = re.sub(r"`(.+?)`", r"\1", text)
    text = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", text)
    return text.strip()


def _parse_checkboxes(body: str) -> list[dict[str, Any]]:
    items: list[dict[str, Any]] = []
    for line in body.splitlines():
        match = _CHECKBOX_RE.match(line)
        if match:
            items.append(
                {
                    "checked": match.group(1).lower() == "x",
                    "text": _strip_md(match.group(2)),
                }
            )
    return items


def _block_until(text: str, start: int, boundary: re.Pattern[str]) -> str:
    match = boundary.search(text, start)
    end = match.start() if match else len(text)
    return text[start:end].strip()


class MethodologyService:
    """Read and structure ``claim-process.md`` without modifying it."""

    FILENAME = "claim-process.md"

    def __init__(self, repo: WorkspaceRepository) -> None:
        self.repo = repo

    def load(self) -> dict[str, Any]:
        raw = self.repo.read_text(self.FILENAME, default="")
        if not raw.strip():
            return {
                "available": False,
                "raw": "",
                "title": "Issue 认领、理解与贡献流程",
                "version": "未找到",
                "red_lines": [],
                "understanding": {"criteria": [], "body": ""},
                "stages": [],
                "gates": [],
                "language_guides": [],
                "checklist": [],
                "sections": [],
                "current_state": "",
                "ledger_markdown": "",
                "pr_flow": self._empty_flow(),
                "rv_flow": self._empty_flow(),
                "handoff": {"title": "", "body": ""},
            }

        title_match = re.search(r"(?m)^#\s+(.+?)\s*$", raw)
        version_match = re.search(r"版本[:：]\s*([^\n]+)", raw)
        version = _strip_md(version_match.group(1)) if version_match else "未标注"

        principles = self._first_blockquote(raw)

        red_lines = self._parse_red_lines(raw)
        understanding = self._parse_understanding(raw)
        stages, gates = self._parse_stages_and_gates(raw)
        pr_flow = self._parse_track(raw, 9, "PR")
        rv_flow = self._parse_track(raw, 10, "RV")
        handoff = self._parse_handoff(raw)
        language_guides, language_raw = self._parse_language(raw)
        checklist_raw = self._section(raw, r"^## 4\.\s*(.+)$")
        checklist = _parse_checkboxes(checklist_raw.get("body", ""))
        sections = self._parse_sections(raw)
        current_state_section = self._section(
            raw, r"^## 7\.\s*当前 #?74917 状态.*$"
        )
        ledger_section = self._section(raw, r"^## 6\.\s*.+$")
        archive_section = self._section(raw, r"^## 5\.\s*.+$")
        publish_checklist_intro = (
            checklist_raw.get("body", "").split("- [", 1)[0].strip()
        )

        return {
            "available": True,
            "filename": self.FILENAME,
            "title": title_match.group(1).strip() if title_match else "贡献流程",
            "version": version,
            "principles": principles,
            "raw": raw,
            "red_lines": red_lines,
            "understanding": understanding,
            "stages": stages,
            "gates": gates,
            "pr_flow": pr_flow,
            "rv_flow": rv_flow,
            "handoff": handoff,
            "language_section": language_raw,
            "language_guides": language_guides,
            "checklist": checklist,
            "checklist_intro": publish_checklist_intro,
            "archive_section": {
                "title": archive_section.get("title", "结构化归档规范"),
                "body": archive_section.get("body", ""),
            },
            "ledger": {
                "title": ledger_section.get("title", "确认记录表（Gate 台账）"),
                "body": ledger_section.get("body", ""),
            },
            "current_state": current_state_section.get("body", ""),
            "sections": sections,
        }

    # ── helpers ──────────────────────────────────────────────────────────

    @staticmethod
    def _first_blockquote(raw: str) -> str:
        lines: list[str] = []
        for line in raw.splitlines():
            stripped = line.strip()
            if stripped.startswith(">"):
                lines.append(stripped.lstrip(">").strip())
            elif lines:
                break
        return "\n".join(line for line in lines if line)

    def _parse_red_lines(self, raw: str) -> list[dict[str, Any]]:
        result: list[dict[str, Any]] = []
        pattern = re.compile(r"(?m)^###\s+红线\s+(\d+)[：:]\s*(.+?)\s*$")
        for match in pattern.finditer(raw):
            body = _block_until(raw, match.end(), _HEADING_BOUNDARY_3)
            result.append(
                {
                    "id": f"red-line-{match.group(1)}",
                    "number": int(match.group(1)),
                    "title": match.group(2).strip(),
                    "body": body,
                }
            )
        return result

    def _parse_understanding(self, raw: str) -> dict[str, Any]:
        match = re.search(
            r"(?m)^###\s+[“\"']?理解验收[”\"']?标准.*$", raw
        )
        if not match:
            return {"criteria": [], "body": ""}
        body = _block_until(raw, match.end(), _SUBHEADING_BOUNDARY)
        criteria: list[dict[str, Any]] = []
        for line in body.splitlines():
            item = _NUMBERED_RE.match(line)
            if item:
                criteria.append(
                    {"number": int(item.group(1)), "text": _strip_md(item.group(2))}
                )
        return {"criteria": criteria, "body": body}

    def _parse_stages_and_gates(
        self, raw: str
    ) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
        stages: list[dict[str, Any]] = []
        gates: list[dict[str, Any]] = []
        stage_re = re.compile(
            r"(?m)^###\s+(阶段\s+([A-Z])[：:]\s*(.+?))\s*$"
        )
        gate_re = re.compile(r"(?m)^####\s+Gate\s+(\d+)[：:]\s*(.+?)\s*$")
        for stage_match in stage_re.finditer(raw):
            stage_body = _block_until(raw, stage_match.end(), _SUBHEADING_BOUNDARY)
            stage_id = stage_match.group(2)
            stage_title = stage_match.group(3).strip()
            stage_gates: list[dict[str, Any]] = []
            for gate_match in gate_re.finditer(stage_body):
                number = int(gate_match.group(1))
                gate_body = _block_until(
                    stage_body, gate_match.end(), _GATE_BOUNDARY
                )
                gate = {
                    "number": number,
                    "title": gate_match.group(2).strip(),
                    "stage": stage_id,
                    "stage_title": stage_title,
                    "body": gate_body,
                    "checkboxes": _parse_checkboxes(gate_body),
                    "anchor": f"gate-{number}",
                }
                stage_gates.append(gate)
                gates.append(gate)
            intro = stage_body.split("#### Gate", 1)[0].strip()
            stages.append(
                {
                    "id": stage_id,
                    "title": stage_title,
                    "heading": stage_match.group(1).strip(),
                    "intro": intro,
                    "gates": stage_gates,
                }
            )
        gates.sort(key=lambda g: g["number"])
        return stages, gates

    @staticmethod
    def _empty_flow() -> dict[str, Any]:
        return {"available": False, "title": "", "intro": "", "stages": [], "gates": []}

    @staticmethod
    def _parse_handoff(raw: str) -> dict[str, str]:
        """Parse the Issue -> PR handoff rule (reproduction is a hard gate)."""
        match = re.search(
            r"(?m)^###\s+(模块一\s*→\s*模块二\s*承接规则[：:].*?)\s*$", raw
        )
        if not match:
            return {"title": "", "body": ""}
        body = _block_until(raw, match.end(), _SUBHEADING_BOUNDARY)
        return {"title": match.group(1).strip(), "body": body}

    def _parse_track(self, raw: str, section_number: int, prefix: str) -> dict[str, Any]:
        """Parse a standalone track section: ``### {prefix} 阶段 X`` + ``#### {prefix}-n``.

        Used for the PR submission track (section 9, PR-0...) and the
        reviewing-others track (section 10, RV-0...). Both are kept separate
        from the issue-claim Gate 0-14 ledger.
        """
        match = re.search(rf"(?m)^##\s+{section_number}\.\s*(.+?)\s*$", raw)
        if not match:
            return self._empty_flow()
        body = _block_until(raw, match.end(), _SECTION2_BOUNDARY)
        stage_re = re.compile(
            rf"(?m)^###\s+({prefix}\s*阶段\s+([A-Z])[：:]\s*(.+?))\s*$"
        )
        gate_re = re.compile(rf"(?m)^####\s+({prefix}-(\d+))[：:]\s*(.+?)\s*$")
        stages: list[dict[str, Any]] = []
        gates: list[dict[str, Any]] = []
        for stage_match in stage_re.finditer(body):
            stage_body = _block_until(body, stage_match.end(), _SUBHEADING_BOUNDARY)
            stage_id = stage_match.group(2)
            stage_title = stage_match.group(3).strip()
            stage_gates: list[dict[str, Any]] = []
            for gate_match in gate_re.finditer(stage_body):
                gate_id = gate_match.group(1)
                gate_body = _block_until(
                    stage_body, gate_match.end(), _GATE_BOUNDARY
                )
                gate = {
                    "id": gate_id,
                    "number": int(gate_match.group(2)),
                    "title": gate_match.group(3).strip(),
                    "stage": stage_id,
                    "stage_title": stage_title,
                    "body": gate_body,
                    "checkboxes": _parse_checkboxes(gate_body),
                    "anchor": gate_id.lower(),
                }
                stage_gates.append(gate)
                gates.append(gate)
            intro = stage_body.split(f"#### {prefix}-", 1)[0].strip()
            stages.append(
                {
                    "id": stage_id,
                    "title": stage_title,
                    "heading": stage_match.group(1).strip(),
                    "intro": intro,
                    "gates": stage_gates,
                }
            )
        gates.sort(key=lambda g: g["number"])
        intro = body.split(f"### {prefix} 阶段", 1)[0].strip()
        return {
            "available": bool(gates),
            "title": match.group(1).strip(),
            "intro": intro,
            "stages": stages,
            "gates": gates,
        }

    def _parse_language(
        self, raw: str
    ) -> tuple[list[dict[str, Any]], str]:
        match = re.search(r"(?m)^##\s+2\.\s*(.+?)\s*$", raw)
        if not match:
            return [], ""
        body = _block_until(raw, match.end(), _SECTION2_BOUNDARY)
        guides: list[dict[str, Any]] = []
        sub_re = re.compile(r"(?m)^###\s+(.+?)\s*$")
        for sub in sub_re.finditer(body):
            sub_body = _block_until(body, sub.end(), _SUBHEADING_BOUNDARY)
            code_match = re.search(
                r"```(?:markdown|md)?\s*\n(.*?)```", sub_body, re.DOTALL
            )
            guides.append(
                {
                    "title": sub.group(1).strip(),
                    "body": sub_body,
                    "example": code_match.group(1).strip() if code_match else "",
                }
            )
        return guides, body

    @staticmethod
    def _parse_sections(raw: str) -> list[dict[str, str]]:
        sections: list[dict[str, str]] = []
        pattern = re.compile(r"(?m)^##\s+(\d+)\.\s*(.+?)\s*$")
        for match in pattern.finditer(raw):
            body = _block_until(raw, match.end(), _SECTION2_BOUNDARY)
            sections.append(
                {
                    "id": f"section-{match.group(1)}",
                    "number": match.group(1),
                    "title": match.group(2).strip(),
                    "body": body,
                }
            )
        return sections

    @staticmethod
    def _section(raw: str, pattern: str) -> dict[str, str]:
        match = re.search(pattern, raw, re.MULTILINE)
        if not match:
            return {"title": "", "body": ""}
        body = _block_until(raw, match.end(), _SECTION2_BOUNDARY)
        return {"title": match.group(0).lstrip("#").strip(), "body": body}
