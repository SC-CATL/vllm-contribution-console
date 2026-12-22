from __future__ import annotations

from typing import Any

from app.application.language_service import LanguageService
from app.infrastructure.state_store import StateStore


class DraftNotFoundError(KeyError):
    pass


class InvalidDecisionError(ValueError):
    pass


class DraftService:
    """Local draft workspace with red-line checks and human review records."""

    def __init__(self, store: StateStore, language: LanguageService) -> None:
        self.store = store
        self.language = language

    def list_drafts(self, issue: str | None = None) -> list[dict[str, Any]]:
        return self.store.list_drafts(issue)

    def get_draft(self, draft_id: int) -> dict[str, Any]:
        draft = self.store.get_draft(draft_id)
        if draft is None:
            raise DraftNotFoundError(draft_id)
        return draft

    def create(
        self,
        *,
        issue: str,
        kind: str,
        title: str,
        body: str,
    ) -> dict[str, Any]:
        check = self.language.check(body, kind=kind)
        return self.store.add_draft(issue, kind, title, body, check)

    def update(self, draft_id: int, **fields: Any) -> dict[str, Any]:
        current = self.get_draft(draft_id)
        title = fields.get("title")
        body = fields.get("body")
        kind = fields.get("kind")
        title = current["title"] if title is None else title
        body = current["body"] if body is None else body
        kind = current["kind"] if kind is None else kind
        check = self.language.check(body, kind=kind)
        updated = self.store.update_draft(
            draft_id,
            title=title,
            body=body,
            kind=kind,
            language_check=check,
        )
        if updated is None:
            raise DraftNotFoundError(draft_id)
        return updated

    def decide(
        self,
        draft_id: int,
        *,
        decision: str,
        reviewer: str,
        note: str,
    ) -> dict[str, Any]:
        self.get_draft(draft_id)
        if decision not in {"approved", "rejected", "draft"}:
            raise InvalidDecisionError(decision)
        updated = self.store.decide_draft(
            draft_id,
            decision=decision,
            reviewer=reviewer,
            note=note,
        )
        if updated is None:
            raise DraftNotFoundError(draft_id)
        return updated
