from __future__ import annotations

import json
import sqlite3
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


def utc_now() -> str:
    return (
        datetime.now(timezone.utc)
        .isoformat(timespec="seconds")
        .replace("+00:00", "Z")
    )


class StateStore:
    """Application-owned SQLite state.

    This store lives under the app's ``data/`` directory. It never touches the
    read-only contribution workspace (``claims/``, docs, templates).
    """

    def __init__(self, db_path: Path) -> None:
        self.db_path = db_path.resolve()
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_schema()

    @contextmanager
    def _connection(self) -> Iterator[sqlite3.Connection]:
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        try:
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

    def _init_schema(self) -> None:
        with self._connection() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS gate_confirmations (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    issue TEXT NOT NULL,
                    gate INTEGER NOT NULL,
                    confirmed_by TEXT NOT NULL,
                    note TEXT NOT NULL DEFAULT '',
                    created_at TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_gate_confirmations_issue
                    ON gate_confirmations(issue, gate);
                CREATE TABLE IF NOT EXISTS pr_gate_confirmations (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    issue TEXT NOT NULL,
                    gate_id TEXT NOT NULL,
                    confirmed_by TEXT NOT NULL,
                    note TEXT NOT NULL DEFAULT '',
                    created_at TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_pr_gate_confirmations_issue
                    ON pr_gate_confirmations(issue, gate_id);
                CREATE TABLE IF NOT EXISTS pr_track_confirmations (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    pr_ref TEXT NOT NULL,
                    gate_id TEXT NOT NULL,
                    confirmed_by TEXT NOT NULL,
                    note TEXT NOT NULL DEFAULT '',
                    created_at TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_pr_track_confirmations_ref
                    ON pr_track_confirmations(pr_ref, gate_id);
                CREATE TABLE IF NOT EXISTS rv_gate_confirmations (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    pr_ref TEXT NOT NULL,
                    gate_id TEXT NOT NULL,
                    confirmed_by TEXT NOT NULL,
                    note TEXT NOT NULL DEFAULT '',
                    created_at TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_rv_gate_confirmations_ref
                    ON rv_gate_confirmations(pr_ref, gate_id);
                CREATE TABLE IF NOT EXISTS drafts (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    issue TEXT NOT NULL DEFAULT '',
                    kind TEXT NOT NULL DEFAULT 'comment',
                    title TEXT NOT NULL DEFAULT '',
                    body TEXT NOT NULL DEFAULT '',
                    language_check TEXT NOT NULL DEFAULT '{}',
                    status TEXT NOT NULL DEFAULT 'draft',
                    reviewer TEXT NOT NULL DEFAULT '',
                    review_note TEXT NOT NULL DEFAULT '',
                    reviewed_at TEXT,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS audit_log (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    action TEXT NOT NULL,
                    issue TEXT NOT NULL DEFAULT '',
                    detail TEXT NOT NULL DEFAULT '{}',
                    created_at TEXT NOT NULL
                );
                """
            )

    def _rows(self, query: str, params: tuple[Any, ...] = ()) -> list[dict]:
        with self._connection() as conn:
            return [dict(r) for r in conn.execute(query, params).fetchall()]

    # ── audit ────────────────────────────────────────────────────────────

    def add_audit(self, action: str, issue: str = "", detail: Any = None) -> None:
        payload = json.dumps(detail or {}, ensure_ascii=False)
        with self._connection() as conn:
            conn.execute(
                "INSERT INTO audit_log(action, issue, detail, created_at) "
                "VALUES (?, ?, ?, ?)",
                (action, issue, payload, utc_now()),
            )

    def list_audit(self, limit: int = 30) -> list[dict]:
        safe_limit = max(1, min(limit, 200))
        rows = self._rows(
            "SELECT * FROM audit_log ORDER BY id DESC LIMIT ?", (safe_limit,)
        )
        for row in rows:
            try:
                row["detail"] = json.loads(row["detail"])
            except (json.JSONDecodeError, TypeError):
                row["detail"] = {}
        return rows

    # ── gate confirmations ───────────────────────────────────────────────

    def add_confirmation(
        self, issue: str, gate: int, confirmed_by: str, note: str
    ) -> dict:
        now = utc_now()
        with self._connection() as conn:
            cur = conn.execute(
                "INSERT INTO gate_confirmations"
                "(issue, gate, confirmed_by, note, created_at) "
                "VALUES (?, ?, ?, ?, ?)",
                (issue, gate, confirmed_by.strip(), note.strip(), now),
            )
            row_id = cur.lastrowid
        self.add_audit(
            "gate_confirmed",
            issue,
            {
                "gate": gate,
                "confirmed_by": confirmed_by.strip(),
                "note": note.strip(),
            },
        )
        return {
            "id": row_id,
            "issue": issue,
            "gate": gate,
            "confirmed_by": confirmed_by.strip(),
            "note": note.strip(),
            "created_at": now,
        }

    def list_confirmations(self, issue: str | None = None) -> list[dict]:
        if issue is None:
            return self._rows(
                "SELECT * FROM gate_confirmations ORDER BY id DESC"
            )
        return self._rows(
            "SELECT * FROM gate_confirmations WHERE issue = ? ORDER BY id ASC",
            (issue,),
        )

    # ── PR gate confirmations (standalone PR track: PR-0, PR-1, ...) ─────

    def add_pr_confirmation(
        self, issue: str, gate_id: str, confirmed_by: str, note: str
    ) -> dict:
        now = utc_now()
        with self._connection() as conn:
            cur = conn.execute(
                "INSERT INTO pr_gate_confirmations"
                "(issue, gate_id, confirmed_by, note, created_at) "
                "VALUES (?, ?, ?, ?, ?)",
                (issue, gate_id, confirmed_by.strip(), note.strip(), now),
            )
            row_id = cur.lastrowid
        self.add_audit(
            "pr_gate_confirmed",
            issue,
            {
                "gate_id": gate_id,
                "confirmed_by": confirmed_by.strip(),
                "note": note.strip(),
            },
        )
        return {
            "id": row_id,
            "issue": issue,
            "gate_id": gate_id,
            "confirmed_by": confirmed_by.strip(),
            "note": note.strip(),
            "created_at": now,
        }

    def list_pr_confirmations(self, issue: str | None = None) -> list[dict]:
        if issue is None:
            return self._rows(
                "SELECT * FROM pr_gate_confirmations ORDER BY id DESC"
            )
        return self._rows(
            "SELECT * FROM pr_gate_confirmations WHERE issue = ? ORDER BY id ASC",
            (issue,),
        )

    # ── independent PR track confirmations (module 2: own PR by pr_ref) ──

    def add_pr_track_confirmation(
        self, pr_ref: str, gate_id: str, confirmed_by: str, note: str
    ) -> dict:
        now = utc_now()
        with self._connection() as conn:
            cur = conn.execute(
                "INSERT INTO pr_track_confirmations"
                "(pr_ref, gate_id, confirmed_by, note, created_at) "
                "VALUES (?, ?, ?, ?, ?)",
                (pr_ref, gate_id, confirmed_by.strip(), note.strip(), now),
            )
            row_id = cur.lastrowid
        self.add_audit(
            "pr_track_gate_confirmed",
            pr_ref,
            {
                "pr_ref": pr_ref,
                "gate_id": gate_id,
                "confirmed_by": confirmed_by.strip(),
                "note": note.strip(),
            },
        )
        return {
            "id": row_id,
            "pr_ref": pr_ref,
            "gate_id": gate_id,
            "confirmed_by": confirmed_by.strip(),
            "note": note.strip(),
            "created_at": now,
        }

    def list_pr_track_confirmations(self, pr_ref: str | None = None) -> list[dict]:
        if pr_ref is None:
            return self._rows(
                "SELECT * FROM pr_track_confirmations ORDER BY id DESC"
            )
        return self._rows(
            "SELECT * FROM pr_track_confirmations WHERE pr_ref = ? ORDER BY id ASC",
            (pr_ref,),
        )

    # ── RV gate confirmations (module 3: reviewing others' PRs) ──────────

    def add_rv_confirmation(
        self, pr_ref: str, gate_id: str, confirmed_by: str, note: str
    ) -> dict:
        now = utc_now()
        with self._connection() as conn:
            cur = conn.execute(
                "INSERT INTO rv_gate_confirmations"
                "(pr_ref, gate_id, confirmed_by, note, created_at) "
                "VALUES (?, ?, ?, ?, ?)",
                (pr_ref, gate_id, confirmed_by.strip(), note.strip(), now),
            )
            row_id = cur.lastrowid
        self.add_audit(
            "rv_gate_confirmed",
            pr_ref,
            {
                "pr_ref": pr_ref,
                "gate_id": gate_id,
                "confirmed_by": confirmed_by.strip(),
                "note": note.strip(),
            },
        )
        return {
            "id": row_id,
            "pr_ref": pr_ref,
            "gate_id": gate_id,
            "confirmed_by": confirmed_by.strip(),
            "note": note.strip(),
            "created_at": now,
        }

    def list_rv_confirmations(self, pr_ref: str | None = None) -> list[dict]:
        if pr_ref is None:
            return self._rows(
                "SELECT * FROM rv_gate_confirmations ORDER BY id DESC"
            )
        return self._rows(
            "SELECT * FROM rv_gate_confirmations WHERE pr_ref = ? ORDER BY id ASC",
            (pr_ref,),
        )

    # ── drafts ───────────────────────────────────────────────────────────

    @staticmethod
    def _decode_draft(row: dict | None) -> dict | None:
        if row is None:
            return None
        try:
            row["language_check"] = json.loads(row["language_check"])
        except (json.JSONDecodeError, TypeError):
            row["language_check"] = {}
        return row

    def add_draft(
        self,
        issue: str,
        kind: str,
        title: str,
        body: str,
        language_check: dict,
    ) -> dict:
        now = utc_now()
        with self._connection() as conn:
            cur = conn.execute(
                "INSERT INTO drafts(issue, kind, title, body, language_check, "
                "status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 'draft', ?, ?)",
                (
                    issue.strip(),
                    kind,
                    title.strip(),
                    body,
                    json.dumps(language_check, ensure_ascii=False),
                    now,
                    now,
                ),
            )
            row_id = int(cur.lastrowid)
        self.add_audit("draft_created", issue.strip(), {"draft_id": row_id})
        return self.get_draft(row_id)  # type: ignore[return-value]

    def get_draft(self, draft_id: int) -> dict | None:
        rows = self._rows("SELECT * FROM drafts WHERE id = ?", (draft_id,))
        return self._decode_draft(rows[0] if rows else None)

    def list_drafts(self, issue: str | None = None) -> list[dict]:
        if issue:
            rows = self._rows(
                "SELECT * FROM drafts WHERE issue = ? ORDER BY id DESC", (issue,)
            )
        else:
            rows = self._rows("SELECT * FROM drafts ORDER BY id DESC")
        return [self._decode_draft(r) for r in rows if r is not None]  # type: ignore[misc]

    def update_draft(
        self,
        draft_id: int,
        *,
        title: str,
        body: str,
        kind: str,
        language_check: dict,
    ) -> dict | None:
        now = utc_now()
        existing = self.get_draft(draft_id)
        if existing is None:
            return None
        with self._connection() as conn:
            conn.execute(
                "UPDATE drafts SET title = ?, body = ?, kind = ?, language_check = ?, "
                "status = 'draft', reviewer = '', review_note = '', reviewed_at = NULL, "
                "updated_at = ? WHERE id = ?",
                (
                    title.strip(),
                    body,
                    kind,
                    json.dumps(language_check, ensure_ascii=False),
                    now,
                    draft_id,
                ),
            )
        self.add_audit(
            "draft_updated", existing.get("issue", ""), {"draft_id": draft_id}
        )
        return self.get_draft(draft_id)

    def decide_draft(
        self,
        draft_id: int,
        *,
        decision: str,
        reviewer: str,
        note: str,
    ) -> dict | None:
        existing = self.get_draft(draft_id)
        if existing is None:
            return None
        now = utc_now()
        reviewed_at = now if decision in ("approved", "rejected") else None
        with self._connection() as conn:
            conn.execute(
                "UPDATE drafts SET status = ?, reviewer = ?, review_note = ?, "
                "reviewed_at = ?, updated_at = ? WHERE id = ?",
                (
                    decision,
                    reviewer.strip(),
                    note.strip(),
                    reviewed_at,
                    now,
                    draft_id,
                ),
            )
        self.add_audit(
            "draft_decision",
            existing.get("issue", ""),
            {
                "draft_id": draft_id,
                "decision": decision,
                "reviewer": reviewer.strip(),
                "note": note.strip(),
            },
        )
        return self.get_draft(draft_id)

    def draft_counts(self) -> dict[str, int]:
        counts = {"total": 0, "draft": 0, "approved": 0, "rejected": 0}
        rows = self._rows("SELECT status, COUNT(*) AS n FROM drafts GROUP BY status")
        for row in rows:
            counts["total"] += row["n"]
            if row["status"] in counts:
                counts[row["status"]] = row["n"]
        return counts
