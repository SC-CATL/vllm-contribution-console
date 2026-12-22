from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query

from app.api.deps import get_services
from app.core.container import Services

router = APIRouter(prefix="/api/templates", tags=["templates"])


@router.get("")
def list_templates(services: Services = Depends(get_services)) -> dict:
    items = services.templates.list_templates()
    return {
        "items": items,
        "groups": [
            {"id": "general", "label": "通用沟通模板"},
            {"id": "understanding", "label": "理解笔记模板"},
        ],
    }


@router.get("/item")
def get_template(
    path: str = Query(..., min_length=1, max_length=500),
    services: Services = Depends(get_services),
) -> dict:
    try:
        return services.templates.get_template(path)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail="template not found") from exc
