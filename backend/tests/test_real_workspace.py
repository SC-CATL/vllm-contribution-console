"""Read-only integration checks against the real contribution workspace.

These tests only exercise GET endpoints and app-owned data under a temporary
data directory. They assert that the workspace snapshot is byte-for-byte
unchanged after the run.
"""

from __future__ import annotations

import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app

from conftest import snapshot_tree

pytestmark = pytest.mark.integration


@pytest.fixture(scope="module")
def real_client(tmp_path_factory, real_workspace: Path):
    workspace = real_workspace
    data_dir = tmp_path_factory.mktemp("real-data")
    app = create_app(Settings.from_env(workspace=workspace, data_dir=data_dir))
    with TestClient(app) as client:
        yield client
    assert sorted(p.name for p in data_dir.iterdir()) == ["console.db"]


def test_real_methodology_counts(real_client) -> None:
    data = real_client.get("/api/methodology").json()
    assert data["available"] is True
    assert data["filename"] == "claim-process.md"
    assert len(data["red_lines"]) == 4
    assert len(data["understanding"]["criteria"]) == 7
    assert len(data["stages"]) == 5
    assert len(data["gates"]) == 15
    assert [g["number"] for g in data["gates"]] == list(range(15))
    assert len(data["language_guides"]) == 6
    assert len(data["checklist"]) == 9
    # All gates belong to a stage, and stages cover 0-14 exactly once.
    stage_gate_numbers = [
        gate["number"] for stage in data["stages"] for gate in stage["gates"]
    ]
    assert sorted(stage_gate_numbers) == list(range(15))
    assert data["current_state"].strip() != ""
    assert data["archive_section"]["body"].strip() != ""
    assert data["ledger"]["body"].strip() != ""


def test_real_claim_74917_matches_archive(real_client, real_workspace: Path) -> None:
    claim_dir = real_workspace / "claims" / "74917"
    listed = real_client.get("/api/claims").json()["items"]
    assert "74917" in [item["issue"] for item in listed]

    detail = real_client.get("/api/claims/74917")
    assert detail.status_code == 200
    body = detail.json()

    # The Gate ledger is the source of truth for README checkbox counts.
    readme = (claim_dir / "README.md").read_text(encoding="utf-8-sig")
    marker = readme.find("后续 Gate 状态")
    section = readme[marker:] if marker >= 0 else readme
    checked_lines = [
        line for line in section.splitlines() if line.strip().startswith("- [x]")
    ]
    assert body["gate_progress"]["total"] == 15
    assert body["gate_progress"]["confirmed"] >= 3
    assert body["gate_progress"]["pending"] == 15 - body["gate_progress"]["confirmed"]
    assert checked_lines, "README should contain checked gate lines"

    # Understanding docs, provenance and comment sets are read faithfully.
    expected_docs = sorted(
        p.name for p in (claim_dir / "understanding").iterdir() if p.is_file()
    )
    assert [doc["name"] for doc in body["understanding"]] == expected_docs
    assert len(body["understanding"]) == 9

    provenance_lines = [
        line
        for line in (claim_dir / "provenance.jsonl")
        .read_text(encoding="utf-8-sig")
        .splitlines()
        if line.strip()
    ]
    for line in provenance_lines:
        json.loads(line)
    assert len(body["provenance"]) == len(provenance_lines)
    assert [event["seq"] for event in body["provenance"]] == sorted(
        event["seq"] for event in body["provenance"]
    )

    assert len(body["comments"]) >= 1
    comment_dir = claim_dir / "comments" / "comment-7952768760"
    if comment_dir.is_dir():
        comment_set = next(
            c for c in body["comments"] if c["directory"] == "comment-7952768760"
        )
        files = {f["name"]: f for f in comment_set["files"]}
        en = files["v2-current.en.md"]
        raw = (comment_dir / "v2-current.en.md").read_bytes()
        assert en["had_bom"] is True
        assert en["size"] == len(raw)
        assert not en["content"].startswith("\ufeff")
        assert comment_set["meta"]["current_body_sha256"] == __import__(
            "hashlib"
        ).sha256(raw).hexdigest()


def test_real_claim_file_endpoint_uses_raw_bytes(real_client, real_workspace: Path) -> None:
    target = real_workspace / "claims" / "74917" / "comments" / "comment-7952768760" / "v2-current.en.md"
    if not target.is_file():
        pytest.skip("comment archive not present")
    raw = target.read_bytes()
    response = real_client.get(
        "/api/claims/74917/file", params={"path": "comments/comment-7952768760/v2-current.en.md"}
    )
    assert response.status_code == 200
    payload = response.json()
    assert payload["size"] == len(raw)
    assert payload["had_bom"] is True
    assert payload["sha256"] == __import__("hashlib").sha256(raw).hexdigest()
    assert payload["content"].encode("utf-8") == raw[3:]


def test_real_templates_and_security(real_client, real_workspace: Path) -> None:
    payload = real_client.get("/api/templates").json()
    files = sorted(
        p.relative_to(real_workspace / "templates").as_posix()
        for p in (real_workspace / "templates").rglob("*")
        if p.is_file() and not p.name.startswith(".")
    )
    assert [item["path"] for item in payload["items"]] == files
    assert len(files) == 13

    assert (
        real_client.get(
            "/api/templates/item", params={"path": "../../claim-process.md"}
        ).status_code
        == 400
    )
    assert (
        real_client.get(
            "/api/claims/74917/file", params={"path": "../../../claim-process.md"}
        ).status_code
        == 400
    )
    # URL-encoded traversal stays inside the API route and is rejected by
    # issue validation; it must never read files outside the workspace.
    encoded = real_client.get("/api/claims/..%2F..%2F..%2Fclaim-process.md")
    assert encoded.status_code in {400, 404}
    assert "红线" not in encoded.text
    plain = real_client.get("/api/claims/../../etc/passwd")
    assert plain.status_code == 404 or "root:" not in plain.text


def test_real_workspace_is_not_modified_by_api_reads(tmp_path, real_workspace: Path) -> None:
    before = snapshot_tree(real_workspace)
    app = create_app(
        Settings.from_env(workspace=real_workspace, data_dir=tmp_path / "data")
    )
    with TestClient(app) as client:
        assert client.get("/api/overview").status_code == 200
        assert client.get("/api/methodology").status_code == 200
        assert client.get("/api/claims").status_code == 200
        assert client.get("/api/claims/74917").status_code == 200
        assert client.get("/api/templates").status_code == 200
        assert (
            client.post(
                "/api/language/check",
                json={"text": "Thanks! If I may ask, would x.py:10 be relevant?"},
            ).status_code
            == 200
        )
    after = snapshot_tree(real_workspace)
    assert after == before
