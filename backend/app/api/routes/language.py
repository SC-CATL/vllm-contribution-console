from __future__ import annotations

from fastapi import APIRouter, Depends

from app.api.deps import get_services
from app.core.container import Services
from app.domain.models import LanguageCheckRequest

router = APIRouter(prefix="/api/language", tags=["language"])


@router.post("/check")
def check_language(
    payload: LanguageCheckRequest,
    services: Services = Depends(get_services),
) -> dict:
    return services.language.check(payload.text, kind=payload.kind)
