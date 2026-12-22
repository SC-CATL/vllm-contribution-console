from __future__ import annotations

from fastapi import APIRouter, Depends

from app.api.deps import get_services
from app.core.container import Services

router = APIRouter(prefix="/api/methodology", tags=["methodology"])


@router.get("")
def get_methodology(services: Services = Depends(get_services)) -> dict:
    return services.methodology.load()
