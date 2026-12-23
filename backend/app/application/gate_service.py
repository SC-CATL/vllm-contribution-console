from __future__ import annotations

import re
from typing import Any

from app.infrastructure.state_store import StateStore

_PR_GATE_RE = re.compile(r"^PR-(\d+)$")
_RV_GATE_RE = re.compile(r"^RV-(\d+)$")


class InvalidGateError(ValueError):
    pass


class GateService:
    """Local human-confirmation records (Gate 0-14 and PR-0..PR-99).

    These records only live in the app-owned database and never write to
    GitHub or to the read-only contribution workspace.
    """

    MIN_GATE = 0
    MAX_GATE = 14
    MAX_PR_GATE = 99
    MAX_RV_GATE = 99

    def __init__(self, store: StateStore) -> None:
        self.store = store

    def list_confirmations(self, issue: str | None = None) -> list[dict[str, Any]]:
        return self.store.list_confirmations(issue)

    def confirm(
        self, issue: str, gate: int, confirmed_by: str, note: str
    ) -> dict[str, Any]:
        if not (self.MIN_GATE <= gate <= self.MAX_GATE):
            raise InvalidGateError(f"gate must be between {self.MIN_GATE} and {self.MAX_GATE}")
        if not confirmed_by.strip():
            raise InvalidGateError("confirmed_by is required")
        return self.store.add_confirmation(issue, gate, confirmed_by, note)

    def list_pr_confirmations(self, issue: str | None = None) -> list[dict[str, Any]]:
        return self.store.list_pr_confirmations(issue)

    def confirm_pr(
        self, issue: str, gate_id: str, confirmed_by: str, note: str
    ) -> dict[str, Any]:
        match = _PR_GATE_RE.match(gate_id or "")
        if not match or int(match.group(1)) > self.MAX_PR_GATE:
            raise InvalidGateError("gate_id must look like PR-<number> (0-99)")
        if not confirmed_by.strip():
            raise InvalidGateError("confirmed_by is required")
        return self.store.add_pr_confirmation(issue, gate_id, confirmed_by, note)

    def list_pr_track_confirmations(
        self, pr_ref: str | None = None
    ) -> list[dict[str, Any]]:
        return self.store.list_pr_track_confirmations(pr_ref)

    def confirm_pr_track(
        self, pr_ref: str, gate_id: str, confirmed_by: str, note: str
    ) -> dict[str, Any]:
        match = _PR_GATE_RE.match(gate_id or "")
        if not match or int(match.group(1)) > self.MAX_PR_GATE:
            raise InvalidGateError("gate_id must look like PR-<number> (0-99)")
        if not pr_ref.strip():
            raise InvalidGateError("pr_ref is required")
        if not confirmed_by.strip():
            raise InvalidGateError("confirmed_by is required")
        return self.store.add_pr_track_confirmation(
            pr_ref, gate_id, confirmed_by, note
        )

    def list_rv_confirmations(self, pr_ref: str | None = None) -> list[dict[str, Any]]:
        return self.store.list_rv_confirmations(pr_ref)

    def confirm_rv(
        self, pr_ref: str, gate_id: str, confirmed_by: str, note: str
    ) -> dict[str, Any]:
        match = _RV_GATE_RE.match(gate_id or "")
        if not match or int(match.group(1)) > self.MAX_RV_GATE:
            raise InvalidGateError("gate_id must look like RV-<number> (0-99)")
        if not pr_ref.strip():
            raise InvalidGateError("pr_ref is required")
        if not confirmed_by.strip():
            raise InvalidGateError("confirmed_by is required")
        return self.store.add_rv_confirmation(pr_ref, gate_id, confirmed_by, note)

    def list_audit(self, limit: int = 30) -> list[dict[str, Any]]:
        return self.store.list_audit(limit)
