from __future__ import annotations

import hashlib
import os

from app.main import FRONTEND_DIST

from conftest import snapshot_tree


# ── health / overview / methodology ─────────────────────────────────────


def test_health(client) -> None:
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "workspace_exists": True,
        "workspace_read_only": True,
        "github_writes_enabled": False,
    }


def test_overview(client) -> None:
    response = client.get("/api/overview")
    assert response.status_code == 200
    data = response.json()
    assert data["workspace"]["name"] == "workspace"
    assert data["workspace"]["read_only"] is True
    assert data["methodology"]["available"] is True
    assert data["methodology"]["version"] == "v9.9（测试）"
    assert data["methodology"]["red_line_count"] == 2
    assert data["methodology"]["gate_count"] == 3
    assert data["methodology"]["stages"] == [
        {"id": "A", "title": "理解", "gate_numbers": [1, 2]},
        {"id": "B", "title": "实现", "gate_numbers": [3]},
    ]
    assert data["claims_count"] == 1
    assert data["active_claim"]["issue"] == "74917"
    assert data["drafts"] == {"total": 0, "draft": 0, "approved": 0, "rejected": 0}
    assert data["recent_audit"] == []
    assert data["recent_confirmations"] == []
    assert data["scope"]["workspace_writes"] is False
    assert data["scope"]["github_writes"] is False
    assert data["scope"]["app_state"].endswith("data")


def test_overview_with_empty_workspace(empty_client) -> None:
    data = empty_client.get("/api/overview").json()
    assert data["methodology"]["available"] is False
    assert data["methodology"]["red_line_count"] == 0
    assert data["claims_count"] == 0
    assert data["active_claim"] is None


def test_methodology_endpoint(client, empty_client) -> None:
    data = client.get("/api/methodology").json()
    assert data["available"] is True
    assert len(data["red_lines"]) == 2
    assert len(data["gates"]) == 3
    assert data["stages"][0]["gates"][0]["checkboxes"][0] == {
        "checked": True,
        "text": "已阅读相关源码",
    }

    missing = empty_client.get("/api/methodology").json()
    assert missing["available"] is False


# ── claims ──────────────────────────────────────────────────────────────


def test_claims_endpoints(client) -> None:
    listed = client.get("/api/claims")
    assert listed.status_code == 200
    items = listed.json()["items"]
    assert [item["issue"] for item in items] == ["74917"]
    assert items[0]["gate_progress"] == {"total": 15, "confirmed": 3, "pending": 12}

    detail = client.get("/api/claims/74917")
    assert detail.status_code == 200
    body = detail.json()
    assert body["title"] == "合成上游标题"
    assert len(body["understanding"]) == 3
    assert len(body["gates"]) == 15

    assert client.get("/api/claims/99999").status_code == 404
    assert client.get("/api/claims/not-a-number").status_code == 400
    assert client.get("/api/claims/..%2F..").status_code in {400, 404}


def test_claim_file_endpoint_and_traversal_protection(client) -> None:
    response = client.get(
        "/api/claims/74917/file",
        params={"path": "comments/comment-1/v2-current.en.md"},
    )
    assert response.status_code == 200
    payload = response.json()
    assert payload["had_bom"] is True
    assert payload["content"] == "Hello from the claim comment."
    assert len(payload["sha256"]) == 64

    for bad in ("../README.md", "../../claim-process.md"):
        blocked = client.get("/api/claims/74917/file", params={"path": bad})
        assert blocked.status_code == 400, bad
    # Backslash is only a path separator on Windows; on POSIX the literal
    # filename stays inside the claim directory and is simply not found.
    backslash = client.get(
        "/api/claims/74917/file", params={"path": "..\\..\\claim-process.md"}
    )
    assert backslash.status_code == (400 if os.name == "nt" else 404)
    assert "红线" not in backslash.text

    assert (
        client.get("/api/claims/74917/file", params={"path": "missing.md"}).status_code
        == 404
    )
    assert (
        client.get("/api/claims/74917/file", params={"path": "understanding"}).status_code
        == 404
    )
    assert client.get("/api/claims/74917/file").status_code == 422
    assert (
        client.get("/api/claims/99999/file", params={"path": "README.md"}).status_code
        == 404
    )


# ── templates ───────────────────────────────────────────────────────────


def test_template_endpoints(client) -> None:
    listing = client.get("/api/templates").json()
    assert [item["path"] for item in listing["items"]] == [
        "claim-comment.md",
        "understanding/00-issue-brief.md",
    ]
    assert [group["id"] for group in listing["groups"]] == ["general", "understanding"]

    item = client.get("/api/templates/item", params={"path": "claim-comment.md"})
    assert item.status_code == 200
    assert item.json()["title"] == "认领评论模板"

    assert (
        client.get("/api/templates/item", params={"path": "../claim-process.md"}).status_code
        == 400
    )
    assert (
        client.get("/api/templates/item", params={"path": "missing.md"}).status_code == 404
    )
    assert client.get("/api/templates/item").status_code == 422


# ── language check ──────────────────────────────────────────────────────


def test_language_check_endpoint(client) -> None:
    blocked = client.post(
        "/api/language/check",
        json={"text": "ASAP fix this! Actually this is obviously wrong.", "kind": "comment"},
    )
    assert blocked.status_code == 200
    payload = blocked.json()
    assert payload["verdict"] == "block"
    assert payload["manual_review_required"] is True
    assert payload["summary"]["errors"] >= 2
    categories = {finding["category"] for finding in payload["findings"]}
    assert {"command", "pressure", "confrontational"} <= categories
    assert payload["checklist"][-1]["key"] == "archive"

    clear = client.post(
        "/api/language/check",
        json={
            "text": (
                "Thanks for the context! If I may be missing something, would it "
                "make sense to start from parser_engine.py:120?"
            ),
            "kind": "comment",
        },
    ).json()
    assert clear["verdict"] == "clear"

    defaulted = client.post("/api/language/check", json={"text": "Thanks!"})
    assert defaulted.status_code == 200
    assert defaulted.json()["verdict"] == "clear"

    assert client.post("/api/language/check", json={"text": "x", "kind": "bogus"}).status_code == 422
    assert client.post("/api/language/check", json={"text": "x" * 200_001}).status_code == 422


# ── drafts ──────────────────────────────────────────────────────────────


def test_draft_crud_and_decision_endpoints(client) -> None:
    created = client.post(
        "/api/drafts",
        json={
            "issue": "74917",
            "kind": "comment",
            "title": " 认领评论草稿 ",
            "body": "ASAP fix this",
        },
    )
    assert created.status_code == 201
    draft = created.json()
    assert draft["id"] == 1
    assert draft["title"] == "认领评论草稿"
    assert draft["status"] == "draft"
    assert draft["language_check"]["verdict"] == "block"

    listing = client.get("/api/drafts", params={"issue": "74917"}).json()["items"]
    assert [item["id"] for item in listing] == [1]
    assert client.get("/api/drafts", params={"issue": "1' OR 1=1"}).json()["items"] == []

    assert client.get("/api/drafts/1").json()["id"] == 1
    assert client.get("/api/drafts/999").status_code == 404

    updated = client.put(
        "/api/drafts/1",
        json={"body": "Thanks for the report! If I may ask, would checking x.py:10 help?"},
    )
    assert updated.status_code == 200
    assert updated.json()["title"] == "认领评论草稿"
    assert updated.json()["language_check"]["verdict"] == "clear"

    approved = client.post(
        "/api/drafts/1/decision",
        json={"decision": "approved", "reviewer": "Alice", "note": "逐字审核通过，可以发布"},
    )
    assert approved.status_code == 200
    assert approved.json()["status"] == "approved"
    assert approved.json()["reviewer"] == "Alice"
    assert approved.json()["reviewed_at"] is not None

    rejected = client.post(
        "/api/drafts/1/decision",
        json={"decision": "rejected", "reviewer": "Alice", "note": "需要更克制"},
    )
    assert rejected.json()["status"] == "rejected"

    reset = client.post("/api/drafts/1/decision", json={"decision": "draft"})
    assert reset.status_code == 200
    assert reset.json()["status"] == "draft"
    assert reset.json()["reviewed_at"] is None

    assert (
        client.post("/api/drafts/1/decision", json={"decision": "published"}).status_code
        == 422
    )
    assert (
        client.post(
            "/api/drafts/999/decision", json={"decision": "approved", "reviewer": "A"}
        ).status_code
        == 404
    )
    assert client.put("/api/drafts/999", json={"title": "x"}).status_code == 404
    assert client.put("/api/drafts/1", json={"kind": "bogus"}).status_code == 422

    # Editing resets approval state.
    client.post(
        "/api/drafts/1/decision",
        json={"decision": "approved", "reviewer": "Alice", "note": "ok"},
    )
    edited = client.put("/api/drafts/1", json={"body": "Thanks, small update."}).json()
    assert edited["status"] == "draft"
    assert edited["reviewer"] == ""
    assert edited["reviewed_at"] is None

    overview = client.get("/api/overview").json()
    assert overview["drafts"] == {"total": 1, "draft": 1, "approved": 0, "rejected": 0}
    audit = client.get("/api/audit").json()["items"]
    assert len(audit) == 7
    assert audit[0]["action"] == "draft_updated"
    assert audit[-1]["action"] == "draft_created"
    assert {entry["action"] for entry in audit} == {
        "draft_created",
        "draft_updated",
        "draft_decision",
    }


def test_drafts_are_isolated_between_instances(tmp_path, app_for, synthetic_workspace) -> None:
    app1, client1 = app_for(synthetic_workspace)
    with client1 as c1:
        created = c1.post("/api/drafts", json={"title": "A", "body": "Thanks!"}).json()
        assert created["issue"] == ""
        assert created["kind"] == "comment"
        assert c1.get("/api/drafts").json()["items"][0]["id"] == created["id"]

    # A new app over the same data dir sees the persisted draft.
    _, client2 = app_for(synthetic_workspace)
    with client2 as c2:
        items = c2.get("/api/drafts").json()["items"]
        assert [item["id"] for item in items] == [created["id"]]


# ── gates / audit ───────────────────────────────────────────────────────


def test_gate_confirm_endpoint_and_audit(client) -> None:
    response = client.post(
        "/api/claims/74917/gates/1/confirm",
        json={"confirmed_by": "Alice", "note": "我能用自己的话讲清 issue 与调用链"},
    )
    assert response.status_code == 200
    payload = response.json()
    assert payload["confirmation"]["gate"] == 1
    assert payload["confirmation"]["confirmed_by"] == "Alice"

    claim = payload["claim"]
    gates = {g["gate"]: g for g in claim["gates"]}
    assert gates[1]["status"] == "confirmed_app"
    assert gates[1]["confirmations"][0]["note"] == "我能用自己的话讲清 issue 与调用链"
    assert claim["gate_progress"] == {"total": 15, "confirmed": 4, "pending": 11}

    # A second confirmation is appended, not overwritten.
    second = client.post(
        "/api/claims/74917/gates/1/confirm",
        json={"confirmed_by": "Bob", "note": "复核通过"},
    )
    assert second.status_code == 200
    assert len(second.json()["claim"]["gates"][1]["confirmations"]) == 2
    assert second.json()["claim"]["gate_progress"]["confirmed"] == 4

    # Confirming a gate that was checked in the archive keeps config and progress.
    archive_again = client.post(
        "/api/claims/74917/gates/0/confirm",
        json={"confirmed_by": "Alice", "note": "已确认归档内容"},
    )
    assert archive_again.status_code == 200
    gate0 = archive_again.json()["claim"]["gates"][0]
    assert gate0["status"] == "confirmed_app"
    assert gate0["checked_in_archive"] is True
    assert archive_again.json()["claim"]["gate_progress"] == {
        "total": 15,
        "confirmed": 4,
        "pending": 11,
    }

    assert (
        client.post(
            "/api/claims/74917/gates/15/confirm",
            json={"confirmed_by": "Alice", "note": "x"},
        ).status_code
        == 400
    )
    assert (
        client.post(
            "/api/claims/74917/gates/-1/confirm",
            json={"confirmed_by": "Alice", "note": "x"},
        ).status_code
        == 400
    )
    assert (
        client.post(
            "/api/claims/74917/gates/1/confirm",
            json={"confirmed_by": "   ", "note": "x"},
        ).status_code
        == 400
    )
    assert (
        client.post(
            "/api/claims/74917/gates/1/confirm", json={"confirmed_by": "", "note": "x"}
        ).status_code
        == 422
    )
    assert (
        client.post(
            "/api/claims/99999/gates/1/confirm",
            json={"confirmed_by": "Alice", "note": "x"},
        ).status_code
        == 404
    )

    audit = client.get("/api/audit", params={"limit": 10}).json()["items"]
    assert [entry["action"] for entry in audit] == ["gate_confirmed"] * 3
    assert audit[0]["detail"]["gate"] == 0
    assert audit[0]["issue"] == "74917"
    assert client.get("/api/audit", params={"limit": 0}).status_code == 422
    assert client.get("/api/audit", params={"limit": 500}).status_code == 422


# ── boundary: workspace stays read-only ─────────────────────────────────


def test_mutations_never_touch_workspace_files(tmp_path, app_for, synthetic_workspace) -> None:
    before = snapshot_tree(synthetic_workspace)
    _, client = app_for(synthetic_workspace)
    with client as c:
        draft = c.post(
            "/api/drafts",
            json={"issue": "74917", "kind": "pr", "title": "草稿", "body": "ASAP fix this"},
        ).json()
        c.put(f"/api/drafts/{draft['id']}", json={"body": "Thanks, revised."})
        c.post(
            f"/api/drafts/{draft['id']}/decision",
            json={"decision": "approved", "reviewer": "Alice", "note": "同意"},
        )
        c.post(
            "/api/claims/74917/gates/1/confirm",
            json={"confirmed_by": "Alice", "note": "人工确认"},
        )
        assert c.get("/api/claims/74917").status_code == 200
        assert c.get("/api/templates").status_code == 200
        assert c.get("/api/methodology").status_code == 200

    after = snapshot_tree(synthetic_workspace)
    assert after == before

    data_dir = tmp_path / "data"
    assert (data_dir / "console.db").is_file()
    assert sorted(p.name for p in data_dir.iterdir()) == ["console.db"]


# ── SPA serving ─────────────────────────────────────────────────────────


def test_spa_is_served_when_frontend_is_built(client) -> None:
    if not (FRONTEND_DIST / "index.html").is_file():
        import pytest

        pytest.skip("frontend/dist has not been built")

    root = client.get("/")
    assert root.status_code == 200
    assert "text/html" in root.headers["content-type"]
    assert '<div id="root"></div>' in root.text

    deep_link = client.get("/claims/74917")
    assert deep_link.status_code == 200
    assert '<div id="root"></div>' in deep_link.text

    assert client.get("/api/does-not-exist").status_code == 404

    index_html = (FRONTEND_DIST / "index.html").read_text(encoding="utf-8")
    import re

    assets = re.findall(r'(?:src|href)="(/assets/[^"]+)"', index_html)
    assert assets, "built index.html should reference hashed assets"
    for asset in assets:
        response = client.get(asset)
        assert response.status_code == 200, asset
        if asset.endswith(".js"):
            expected = hashlib.sha256(
                (FRONTEND_DIST / asset.lstrip("/")).read_bytes()
            ).hexdigest()
            assert hashlib.sha256(response.content).hexdigest() == expected

    traversal = client.get("/..%2F..%2Fbackend%2Fapp%2Fmain.py")
    assert traversal.status_code == 200
    assert "FastAPI" not in traversal.text
