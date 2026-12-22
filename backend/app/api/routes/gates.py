from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query

from app.api.deps import get_services
from app.core.container import Services
from app.domain.models import GateConfirmRequest

router = APIRouter(prefix="/api", tags=["gates"])


@router.post("/claims/{issue}/gates/{gate}/confirm")
def confirm_gate(
    issue: str,
    gate: int,
    payload: GateConfirmRequest,
    services: Services = Depends(get_services),
) -> dict:
    try:
        services.claims.get_claim(issue)
        confirmation = services.gates.confirm(
            issue=issue,
            gate=gate,
            confirmed_by=payload.confirmed_by,
            note=payload.note,
        )
        claim = services.claims.get_claim(issue)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=f"claim {issue} not found") from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {"confirmation": confirmation, "claim": claim}


@router.get("/audit")
def list_audit(
    limit: int = Query(default=30, ge=1, le=200),
    services: Services = Depends(get_services),
) -> dict:
    return {"items": services.gates.list_audit(limit)}
