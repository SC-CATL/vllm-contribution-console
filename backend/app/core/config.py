from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

# Default read-only contribution workspace. Override with the VC_WORKSPACE
# environment variable if your workspace lives elsewhere.
DEFAULT_WORKSPACE = Path.home() / "Desktop" / "vllm开源贡献之路"
# .../vllm-contribution-console/backend/app/core/config.py
BACKEND_ROOT = Path(__file__).resolve().parents[2]
PROJECT_ROOT = BACKEND_ROOT.parent
DEFAULT_DATA_DIR = BACKEND_ROOT / "data"


@dataclass(frozen=True)
class Settings:
    workspace: Path
    data_dir: Path

    @property
    def db_path(self) -> Path:
        return self.data_dir / "console.db"

    @classmethod
    def from_env(
        cls,
        workspace: Path | str | None = None,
        data_dir: Path | str | None = None,
    ) -> "Settings":
        ws = workspace or os.environ.get("VC_WORKSPACE") or DEFAULT_WORKSPACE
        dd = data_dir or os.environ.get("VC_DATA_DIR") or DEFAULT_DATA_DIR
        resolved_ws = Path(ws).expanduser().resolve()
        resolved_data = Path(dd).expanduser().resolve()
        resolved_data.mkdir(parents=True, exist_ok=True)
        return cls(workspace=resolved_ws, data_dir=resolved_data)
