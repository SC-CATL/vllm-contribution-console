from __future__ import annotations

from fastapi import APIRouter, Depends

from app.api.deps import get_services
from app.core.container import Services

router = APIRouter(prefix="/api", tags=["overview"])


@router.get("/health")
def health(services: Services = Depends(get_services)) -> dict:
    return {
        "status": "ok",
        "workspace_exists": services.settings.workspace.is_dir(),
        "workspace_read_only": True,
        "github_writes_enabled": False,
    }


@router.get("/overview")
def overview(services: Services = Depends(get_services)) -> dict:
    methodology = services.methodology.load()
    claims = services.claims.list_claims()
    draft_counts = services.store.draft_counts()
    audits = services.gates.list_audit(8)
    confirmations = services.gates.list_confirmations()[:6]
    red_lines = methodology.get("red_lines", [])
    gates = methodology.get("gates", [])
    pr_flow = methodology.get("pr_flow") or {}
    rv_flow = methodology.get("rv_flow") or {}
    stages = [
        {
            "id": stage["id"],
            "title": stage["title"],
            "gate_numbers": [g["number"] for g in stage["gates"]],
        }
        for stage in methodology.get("stages", [])
    ]
    pr_stages = [
        {
            "id": stage["id"],
            "title": stage["title"],
            "gate_ids": [g["id"] for g in stage["gates"]],
        }
        for stage in pr_flow.get("stages", [])
    ]
    rv_stages = [
        {
            "id": stage["id"],
            "title": stage["title"],
            "gate_ids": [g["id"] for g in stage["gates"]],
        }
        for stage in rv_flow.get("stages", [])
    ]
    return {
        "workspace": {
            "name": services.settings.workspace.name,
            "path": str(services.settings.workspace),
            "read_only": True,
        },
        "methodology": {
            "available": methodology.get("available", False),
            "version": methodology.get("version"),
            "title": methodology.get("title"),
            "principles": methodology.get("principles", ""),
            "red_line_count": len(red_lines),
            "red_lines": [
                {"number": r["number"], "title": r["title"]} for r in red_lines
            ],
            "gate_count": len(gates),
            "stages": stages,
            "pr_flow": {
                "available": bool(pr_flow.get("available", False)),
                "title": pr_flow.get("title", ""),
                "gate_count": len(pr_flow.get("gates", [])),
                "stages": pr_stages,
            },
            "rv_flow": {
                "available": bool(rv_flow.get("available", False)),
                "title": rv_flow.get("title", ""),
                "gate_count": len(rv_flow.get("gates", [])),
                "stages": rv_stages,
            },
        },
        "claims_count": len(claims),
        "claims": claims,
        "active_claim": claims[0] if claims else None,
        "drafts": draft_counts,
        "recent_audit": audits,
        "recent_confirmations": confirmations,
        "scope": {
            "workspace_writes": False,
            "github_writes": False,
            "app_state": str(services.settings.data_dir),
            "note": "现有方法论、模板与 claims 档案只读；应用状态仅写入独立 data/ 目录。",
        },
    }
