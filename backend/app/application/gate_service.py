from __future__ import annotations

from typing import Any

from app.infrastructure.state_store import StateStore


class InvalidGateError(ValueError):
    pass


class GateService:
    """Local human-confirmation records for Gate 0-14 (never GitHub writes)."""

    MIN_GATE = 0
    MAX_GATE = 14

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

    def list_audit(self, limit: int = 30) -> list[dict[str, Any]]:
        return self.store.list_audit(limit)
