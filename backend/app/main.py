from __future__ import annotations

from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from app.api.routes import (
    claims,
    drafts,
    gates,
    language,
    methodology,
    overview,
    prs,
    reviews,
    templates,
)
from app.core.config import PROJECT_ROOT, Settings
from app.core.container import build_services

FRONTEND_DIST = PROJECT_ROOT / "frontend" / "dist"


def create_app(settings: Settings | None = None) -> FastAPI:
    resolved = settings or Settings.from_env()
    services = build_services(resolved)

    app = FastAPI(
        title="vLLM Contribution Console",
        description=(
            "人主导、AI 辅助的 vLLM 贡献工作台：方法论、认领档案、Gate 确认与草稿红线检查。"
            "现有工作区只读，应用不会向 GitHub 发布任何内容。"
        ),
        version="0.1.0",
    )
    app.state.services = services

    app.add_middleware(
        CORSMiddleware,
        allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$",
        allow_credentials=False,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    for module in (
        overview,
        methodology,
        claims,
        prs,
        reviews,
        templates,
        language,
        drafts,
        gates,
    ):
        app.include_router(module.router)

    dist = FRONTEND_DIST
    assets_dir = dist / "assets"
    if dist.is_dir():
        if assets_dir.is_dir():
            app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

        @app.get("/{full_path:path}", include_in_schema=False)
        def serve_spa(full_path: str):
            if full_path.startswith("api/") or full_path == "api":
                raise HTTPException(status_code=404, detail="not found")
            dist_root = dist.resolve()
            candidate = (dist / full_path).resolve()
            if (
                full_path
                and candidate.is_file()
                and candidate.is_relative_to(dist_root)
            ):
                return FileResponse(candidate)
            return FileResponse(dist / "index.html")
    else:

        @app.get("/", include_in_schema=False)
        def root_info() -> JSONResponse:
            return JSONResponse(
                {
                    "name": "vLLM Contribution Console",
                    "message": "前端尚未构建。开发模式请运行 Vite（默认 http://localhost:5173），或先执行 npm run build。",
                    "api_docs": "/docs",
                    "workspace": str(resolved.workspace),
                    "workspace_read_only": True,
                }
            )

    return app


app = create_app()
