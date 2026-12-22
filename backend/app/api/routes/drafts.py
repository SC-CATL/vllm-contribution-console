from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.api.deps import get_services
from app.application.draft_service import DraftNotFoundError, InvalidDecisionError
from app.core.container import Services
from app.domain.models import (
    DraftCreateRequest,
    DraftDecisionRequest,
    DraftUpdateRequest,
)

router = APIRouter(prefix="/api/drafts", tags=["drafts"])


@router.get("")
def list_drafts(
    issue: str | None = Query(default=None, max_length=40),
    services: Services = Depends(get_services),
) -> dict:
    return {"items": services.drafts.list_drafts(issue or None)}


@router.post("", status_code=status.HTTP_201_CREATED)
def create_draft(
    payload: DraftCreateRequest,
    services: Services = Depends(get_services),
) -> dict:
    return services.drafts.create(
        issue=payload.issue,
        kind=payload.kind,
        title=payload.title,
        body=payload.body,
    )


@router.get("/{draft_id}")
def get_draft(draft_id: int, services: Services = Depends(get_services)) -> dict:
    try:
        return services.drafts.get_draft(draft_id)
    except DraftNotFoundError as exc:
        raise HTTPException(status_code=404, detail="draft not found") from exc


@router.put("/{draft_id}")
def update_draft(
    draft_id: int,
    payload: DraftUpdateRequest,
    services: Services = Depends(get_services),
) -> dict:
    try:
        return services.drafts.update(
            draft_id,
            title=payload.title,
            body=payload.body,
            kind=payload.kind,
        )
    except DraftNotFoundError as exc:
        raise HTTPException(status_code=404, detail="draft not found") from exc


@router.post("/{draft_id}/decision")
def decide_draft(
    draft_id: int,
    payload: DraftDecisionRequest,
    services: Services = Depends(get_services),
) -> dict:
    try:
        return services.drafts.decide(
            draft_id,
            decision=payload.decision,
            reviewer=payload.reviewer,
            note=payload.note,
        )
    except DraftNotFoundError as exc:
        raise HTTPException(status_code=404, detail="draft not found") from exc
    except InvalidDecisionError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
