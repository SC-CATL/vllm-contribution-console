from __future__ import annotations

from dataclasses import dataclass

from app.application.claims_service import ClaimsService
from app.application.draft_service import DraftService
from app.application.gate_service import GateService
from app.application.language_service import LanguageService
from app.application.methodology_service import MethodologyService
from app.application.template_service import TemplateService
from app.core.config import Settings
from app.infrastructure.state_store import StateStore
from app.infrastructure.workspace_repository import WorkspaceRepository


@dataclass
class Services:
    settings: Settings
    repo: WorkspaceRepository
    store: StateStore
    methodology: MethodologyService
    claims: ClaimsService
    language: LanguageService
    drafts: DraftService
    gates: GateService
    templates: TemplateService


def build_services(settings: Settings) -> Services:
    repo = WorkspaceRepository(settings.workspace)
    store = StateStore(settings.db_path)
    language = LanguageService()
    return Services(
        settings=settings,
        repo=repo,
        store=store,
        methodology=MethodologyService(repo),
        claims=ClaimsService(repo, store),
        language=language,
        drafts=DraftService(store, language),
        gates=GateService(store),
        templates=TemplateService(repo),
    )
