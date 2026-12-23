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

    # Standalone PR track: 5 stages, PR-0..PR-13, kept apart from Gate 0-14.
    pr_flow = data["pr_flow"]
    assert pr_flow["available"] is True
    assert pr_flow["title"] == "模块二：自己的 PR 完整流程（PR-0–PR-13）"
    assert [stage["id"] for stage in pr_flow["stages"]] == ["P", "Q", "R", "S", "T"]
    assert [gate["id"] for gate in pr_flow["gates"]] == [f"PR-{n}" for n in range(14)]
    assert [gate["number"] for gate in pr_flow["gates"]] == list(range(14))
    assert [gate["anchor"] for gate in pr_flow["gates"]] == [
        f"pr-{n}" for n in range(14)
    ]
    pr_stage_gate_ids = [
        gate["id"] for stage in pr_flow["stages"] for gate in stage["gates"]
    ]
    assert pr_stage_gate_ids == [f"PR-{n}" for n in range(14)]
    pr0 = pr_flow["gates"][0]
    assert pr0["title"] == "PR 类型判断与重复性检查"
    assert pr0["stage"] == "P"
    assert len(pr0["checkboxes"]) == 4
    assert all(box["checked"] is False for box in pr0["checkboxes"])
    pr13 = pr_flow["gates"][13]
    assert pr13["title"] == "合并/关闭后验证与复盘"
    assert pr13["stage"] == "T"
    # Checkboxes belong to their own gate (the "do" / "decide" lists are split).
    assert all(box["checked"] is False for box in pr13["checkboxes"])
    assert "PR 台账" not in pr0["body"]

    # Module 3: reviewing others' PRs — 5 stages, RV-0..RV-11, independent.
    rv_flow = data["rv_flow"]
    assert rv_flow["available"] is True
    assert rv_flow["title"] == "模块三：审核他人 PR 与建议（RV-0–RV-11）"
    assert [stage["id"] for stage in rv_flow["stages"]] == ["A", "B", "C", "D", "E"]
    assert [gate["id"] for gate in rv_flow["gates"]] == [f"RV-{n}" for n in range(12)]
    assert [gate["number"] for gate in rv_flow["gates"]] == list(range(12))
    assert [gate["anchor"] for gate in rv_flow["gates"]] == [
        f"rv-{n}" for n in range(12)
    ]
    rv_stage_gate_ids = [
        gate["id"] for stage in rv_flow["stages"] for gate in stage["gates"]
    ]
    assert rv_stage_gate_ids == [f"RV-{n}" for n in range(12)]
    rv0 = rv_flow["gates"][0]
    assert rv0["title"] == "选择要 review 的 PR 与去重检查"
    assert rv0["stage"] == "A"
    assert len(rv0["checkboxes"]) == 3
    rv11 = rv_flow["gates"][11]
    assert rv11["title"] == "持续贡献与维护者信任"
    assert rv11["stage"] == "E"
    assert all(box["checked"] is False for box in rv11["checkboxes"])
    # The RV ledger table is not mistaken for another RV gate.
    assert len(rv_flow["gates"]) == 12
    # Three modules are kept strictly separate.
    numeric_ids = {f"Gate {g['number']}" for g in data["gates"]}
    assert numeric_ids.isdisjoint({g["id"] for g in pr_flow["gates"]})
    assert {g["id"] for g in pr_flow["gates"]}.isdisjoint(
        {g["id"] for g in rv_flow["gates"]}
    )

    # Issue -> PR handoff rule: reproduction with evidence is a hard gate.
    handoff = data["handoff"]
    assert handoff["title"] == "模块一 → 模块二 承接规则：复现是硬门槛（Issue → PR）"
    assert "必须先复现问题并留下可核对证据" in handoff["body"]
    assert "静态分析" in handoff["body"] and "不算复现" in handoff["body"]
    assert "复现脚本或失败测试" in handoff["body"]
    assert "PR-7（PR 描述）" in handoff["body"]
    assert "未经修饰的实际输出" in handoff["body"]
    # The handoff rule block is rendered outside the Gate 0-14 bodies (gates may
    # only reference it by name).
    for gate in data["gates"]:
        assert "复现要求（缺一不可）" not in gate["body"]
        assert "未复现时怎么办" not in gate["body"]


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

    # PR track: 14 gates parsed from section 9, initially unconfirmed in the app.
    assert [g["id"] for g in body["pr_gates"]] == [f"PR-{n}" for n in range(14)]
    assert body["pr_gate_progress"] == {"total": 14, "confirmed": 0, "pending": 14}
    assert all(g["status"] == "pending" for g in body["pr_gates"])
    assert body["pr_confirmations"] == []
    assert body["pr_gates"][0]["title"] == "PR 类型判断与重复性检查"
    assert body["pr_gates"][0]["stage_title"].startswith("启动与去重")

    # Understanding docs, provenance and comment sets are read faithfully.
    expected_docs = sorted(
        p.name for p in (claim_dir / "understanding").iterdir() if p.is_file()
    )
    assert [doc["name"] for doc in body["understanding"]] == expected_docs
    assert len(body["understanding"]) == 9
    std = next(
        doc for doc in body["understanding"] if doc["name"] == "05-ai-standard-answer.md"
    )
    assert std["human_required"] is True
    assert std["filled"] is True
    assert "人工理解确认" in std["content"]
    assert "05-human-summary.md" not in expected_docs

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
    assert len(files) == 16
    assert "pr-self-review-checklist.md" in files
    assert "review-round-notes.md" in files
    assert "pr-review-comment.en.md" in files
    assert "understanding/05-ai-standard-answer.md" in files
    assert "understanding/05-human-summary.md" not in files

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
