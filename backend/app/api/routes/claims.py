from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query

from app.api.deps import get_services
from app.core.container import Services

router = APIRouter(prefix="/api/claims", tags=["claims"])


@router.get("")
def list_claims(services: Services = Depends(get_services)) -> dict:
    return {"items": services.claims.list_claims()}


@router.get("/{issue}")
def get_claim(issue: str, services: Services = Depends(get_services)) -> dict:
    try:
        return services.claims.get_claim(issue)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=f"claim {issue} not found") from exc


@router.get("/{issue}/file")
def read_claim_file(
    issue: str,
    path: str = Query(..., min_length=1, max_length=500),
    services: Services = Depends(get_services),
) -> dict:
    try:
        return services.claims.read_file(issue, path)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail="file not found") from exc
