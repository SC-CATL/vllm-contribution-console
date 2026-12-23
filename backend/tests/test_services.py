from __future__ import annotations

import json
import os
from pathlib import Path

import pytest

from app.application.draft_service import (
    DraftNotFoundError,
    DraftService,
    InvalidDecisionError,
)
from app.application.gate_service import GateService, InvalidGateError
from app.application.language_service import LanguageService
from app.application.methodology_service import MethodologyService
from app.application.template_service import TemplateService
from app.infrastructure.state_store import StateStore
from app.infrastructure.workspace_repository import WorkspaceRepository


# ── WorkspaceRepository ─────────────────────────────────────────────────


def test_repository_reads_utf8_with_bom_and_returns_defaults(
    synthetic_workspace: Path,
) -> None:
    repo = WorkspaceRepository(synthetic_workspace)
    text = repo.read_text("claim-process.md")
    assert text.startswith("# 合成贡献流程")

    assert repo.read_text("does-not-exist.md", default="fallback") == "fallback"
    with pytest.raises(FileNotFoundError):
        repo.read_text("does-not-exist.md")

    assert repo.read_json("missing.json", default={"x": 1}) == {"x": 1}
    (synthetic_workspace / "broken.json").write_text("{not json", encoding="utf-8")
    assert repo.read_json("broken.json", default=None) is None


def test_repository_blocks_path_traversal(synthetic_workspace: Path) -> None:
    repo = WorkspaceRepository(synthetic_workspace)
    (synthetic_workspace.parent / "outside.txt").write_text("secret", encoding="utf-8")
    for bad in ("../outside.txt", "claims/../../outside.txt"):
        with pytest.raises(ValueError):
            repo.resolve(bad)
        assert repo.exists(bad) is False
    if os.name == "nt":
        with pytest.raises(ValueError):
            repo.resolve("..\\outside.txt")
    else:
        # On POSIX a backslash is a literal filename character, not a
        # separator; the path stays inside the workspace and does not exist.
        assert repo.exists("..\\outside.txt") is False
    with pytest.raises(ValueError):
        repo.resolve(synthetic_workspace / "claim-process.md")


def test_repository_lists_claim_dirs_and_templates(synthetic_workspace: Path) -> None:
    repo = WorkspaceRepository(synthetic_workspace)
    assert [p.name for p in repo.claim_dirs()] == ["74917"]

    (synthetic_workspace / "claims" / "not-a-claim").mkdir()
    (synthetic_workspace / "claims" / "42").mkdir()
    assert [p.name for p in repo.claim_dirs()] == ["42", "74917"]

    files = [p.relative_to(synthetic_workspace / "templates").as_posix() for p in repo.template_files()]
    assert files == ["claim-comment.md", "understanding/00-issue-brief.md"]


# ── MethodologyService ──────────────────────────────────────────────────


def test_methodology_parses_synthetic_document(synthetic_workspace: Path) -> None:
    data = MethodologyService(WorkspaceRepository(synthetic_workspace)).load()
    assert data["available"] is True
    assert data["title"] == "合成贡献流程（测试用）"
    assert data["version"] == "v9.9（测试）"
    assert "核心原则" in data["principles"]

    assert [line["number"] for line in data["red_lines"]] == [1, 2]
    assert data["red_lines"][0]["title"] == "社区交流必须谦虚克制"
    assert "公开文字必须谦虚克制" in data["red_lines"][0]["body"]

    assert [c["number"] for c in data["understanding"]["criteria"]] == [1, 2]
    assert data["understanding"]["criteria"][0]["text"] == "这个 issue 要解决什么问题？"

    assert [stage["id"] for stage in data["stages"]] == ["A", "B"]
    assert [stage["title"] for stage in data["stages"]] == ["理解", "实现"]
    assert [gate["number"] for gate in data["gates"]] == [1, 2, 3]
    gate1 = data["gates"][0]
    assert gate1["title"] == "只读理解"
    assert gate1["stage"] == "A"
    assert gate1["anchor"] == "gate-1"
    assert [box["checked"] for box in gate1["checkboxes"]] == [True, False]
    assert data["stages"][0]["intro"] == "阶段 A 的说明。"
    assert "阶段 B 的说明。" in data["stages"][1]["intro"]

    assert [guide["title"] for guide in data["language_guides"]] == [
        "认领/询问（谦虚、避免撞车）"
    ]
    assert (
        data["language_guides"][0]["example"]
        == "If that is okay with you, I would be glad to help."
    )
    assert [item["text"] for item in data["checklist"]] == [
        "语气谦虚克制",
        "人工明确同意发布",
    ]
    assert "语气谦虚克制" not in data["checklist_intro"]
    assert "claims/<issue>/" in data["archive_section"]["body"]
    assert data["ledger"]["title"].startswith("6. 确认记录表")
    assert data["current_state"] == "等待冷静期结束。"
    assert [s["number"] for s in data["sections"]] == [
        "0", "1", "2", "3", "4", "5", "6", "7", "9", "10",
    ]

    # Standalone PR track is parsed separately and never mixed into Gate 0-14.
    pr_flow = data["pr_flow"]
    assert pr_flow["available"] is True
    assert pr_flow["title"] == "模块二：自己的 PR 完整流程（PR-0–PR-1）"
    assert "适用于任何要向上游提交的 PR" in pr_flow["intro"]
    assert [stage["id"] for stage in pr_flow["stages"]] == ["P", "R"]
    assert [stage["title"] for stage in pr_flow["stages"]] == ["启动与去重", "提交与创建 PR"]
    assert [gate["id"] for gate in pr_flow["gates"]] == ["PR-0", "PR-1", "PR-2"]
    assert [gate["number"] for gate in pr_flow["gates"]] == [0, 1, 2]
    pr0 = pr_flow["gates"][0]
    assert pr0["title"] == "PR 类型判断与重复性检查"
    assert pr0["stage"] == "P"
    assert pr0["stage_title"] == "启动与去重"
    assert pr0["anchor"] == "pr-0"
    assert [box["checked"] for box in pr0["checkboxes"]] == [True, False]
    assert [g["id"] for g in pr_flow["stages"][0]["gates"]] == ["PR-0", "PR-1"]
    assert pr_flow["stages"][0]["intro"] == "阶段 P 的说明。"
    assert "已逐字审核 PR 标题与描述" in pr_flow["gates"][2]["body"]
    # The PR ledger table is not mistaken for another PR gate.
    assert len(pr_flow["gates"]) == 3

    # Reviewing-others track (module 3) is parsed the same way, with RV ids.
    rv_flow = data["rv_flow"]
    assert rv_flow["available"] is True
    assert rv_flow["title"] == "模块三：审核他人 PR 与建议（RV-0–RV-1）"
    assert "先独立理解再写判断" in rv_flow["intro"]
    assert [stage["id"] for stage in rv_flow["stages"]] == ["A"]
    assert rv_flow["stages"][0]["title"] == "发现与选题"
    assert rv_flow["stages"][0]["intro"] == "阶段 A 的说明。"
    assert [gate["id"] for gate in rv_flow["gates"]] == ["RV-0", "RV-1"]
    assert [gate["number"] for gate in rv_flow["gates"]] == [0, 1]
    rv0 = rv_flow["gates"][0]
    assert rv0["title"] == "选择要 review 的 PR 与去重检查"
    assert rv0["anchor"] == "rv-0"
    assert rv0["stage"] == "A"
    assert rv0["stage_title"] == "发现与选题"
    assert [box["checked"] for box in rv0["checkboxes"]] == [False]
    assert "00-understanding.md" in rv_flow["gates"][1]["body"]
    assert len(rv_flow["gates"]) == 2

    # Issue -> PR handoff rule (reproduction is a hard gate).
    handoff = data["handoff"]
    assert handoff["title"] == "模块一 → 模块二 承接规则：复现是硬门槛（Issue → PR）"
    assert "进入自己的 PR 之前必须先复现问题并留下可核对证据" in handoff["body"]
    assert "已有可重跑的复现脚本或失败测试" in handoff["body"]
    # The handoff rule must not leak into the Gate 3 body.
    gate3 = next(gate for gate in data["gates"] if gate["number"] == 3)
    assert "承接规则" not in gate3["body"]


def test_methodology_missing_file_is_reported_as_unavailable(empty_workspace: Path) -> None:
    data = MethodologyService(WorkspaceRepository(empty_workspace)).load()
    assert data["available"] is False
    assert data["gates"] == []
    assert data["red_lines"] == []
    assert data["checklist"] == []
    assert data["sections"] == []
    assert data["pr_flow"] == {
        "available": False,
        "title": "",
        "intro": "",
        "stages": [],
        "gates": [],
    }
    assert data["rv_flow"] == {
        "available": False,
        "title": "",
        "intro": "",
        "stages": [],
        "gates": [],
    }
    assert data["handoff"] == {"title": "", "body": ""}


# ── TemplateService ─────────────────────────────────────────────────────


def test_templates_listing_and_lookup(synthetic_workspace: Path) -> None:
    service = TemplateService(WorkspaceRepository(synthetic_workspace))
    items = service.list_templates()
    assert [item["path"] for item in items] == [
        "claim-comment.md",
        "understanding/00-issue-brief.md",
    ]
    assert items[0]["group"] == "general"
    assert items[0]["title"] == "认领评论模板"
    assert items[1]["group"] == "understanding"

    detail = service.get_template("claim-comment.md")
    assert detail["title"] == "认领评论模板"
    assert "正文" in detail["content"]

    with pytest.raises(ValueError):
        service.get_template("../claim-process.md")
    with pytest.raises(ValueError):
        service.get_template("understanding/../../claim-process.md")
    with pytest.raises(FileNotFoundError):
        service.get_template("missing.md")


def test_templates_missing_directory_returns_empty(empty_workspace: Path) -> None:
    service = TemplateService(WorkspaceRepository(empty_workspace))
    assert service.list_templates() == []
    with pytest.raises(FileNotFoundError):
        service.get_template("anything.md")


# ── StateStore / DraftService / GateService ─────────────────────────────


def test_settings_workspace_resolution(
    monkeypatch, tmp_path: Path, synthetic_workspace: Path
) -> None:
    from app.core import config

    monkeypatch.delenv("VC_WORKSPACE", raising=False)

    # Missing home workspace falls back to the bundled workspace.
    monkeypatch.setattr(config, "DEFAULT_WORKSPACE", tmp_path / "missing-default")
    monkeypatch.setattr(config, "BUNDLED_WORKSPACE", synthetic_workspace)
    settings = config.Settings.from_env(data_dir=tmp_path / "d1")
    assert settings.workspace == synthetic_workspace.resolve()

    # Existing home workspace wins over the bundled one.
    monkeypatch.setattr(config, "DEFAULT_WORKSPACE", synthetic_workspace)
    settings = config.Settings.from_env(data_dir=tmp_path / "d2")
    assert settings.workspace == synthetic_workspace.resolve()

    # VC_WORKSPACE wins over both.
    env_ws = tmp_path / "env-ws"
    env_ws.mkdir()
    monkeypatch.setenv("VC_WORKSPACE", str(env_ws))
    settings = config.Settings.from_env(data_dir=tmp_path / "d3")
    assert settings.workspace == env_ws.resolve()

    # Explicit argument wins over everything and data_dir is created.
    settings = config.Settings.from_env(workspace=synthetic_workspace, data_dir=tmp_path / "nested" / "d4")
    assert settings.workspace == synthetic_workspace.resolve()
    assert settings.data_dir.is_dir()
    assert settings.db_path == (tmp_path / "nested" / "d4" / "console.db").resolve()


def make_store(tmp_path: Path) -> StateStore:
    return StateStore(tmp_path / "data" / "console.db")


def test_state_store_creates_only_under_data_dir(tmp_path: Path) -> None:
    store = make_store(tmp_path)
    assert store.db_path.is_file()
    assert store.db_path.parent == (tmp_path / "data").resolve()
    assert store.list_audit() == []
    assert store.draft_counts() == {"total": 0, "draft": 0, "approved": 0, "rejected": 0}


def test_draft_service_crud_and_language_check(tmp_path: Path) -> None:
    service = DraftService(make_store(tmp_path), LanguageService())
    created = service.create(
        issue="74917",
        kind="comment",
        title="  认领评论  ",
        body="ASAP fix this",
    )
    assert created["id"] == 1
    assert created["issue"] == "74917"
    assert created["title"] == "认领评论"
    assert created["status"] == "draft"
    assert created["language_check"]["verdict"] == "block"
    assert created["language_check"]["manual_review_required"] is True
    assert created["reviewed_at"] is None

    assert [d["id"] for d in service.list_drafts()] == [1]
    assert [d["id"] for d in service.list_drafts("74917")] == [1]
    assert service.list_drafts("99999") == []

    updated = service.update(
        1,
        title=None,
        body="Thanks for the report. If I may ask, would it make sense to check x.py:10?",
        kind=None,
    )
    assert updated["title"] == "认领评论"
    assert updated["kind"] == "comment"
    assert updated["language_check"]["verdict"] == "clear"

    approved = service.decide(1, decision="approved", reviewer=" Alice ", note="逐字审核通过")
    assert approved["status"] == "approved"
    assert approved["reviewer"] == "Alice"
    assert approved["review_note"] == "逐字审核通过"
    assert approved["reviewed_at"] is not None

    # Editing an approved draft resets it to draft and clears the review trail.
    edited = service.update(1, title="新标题", body="Thanks again!", kind="pr")
    assert edited["title"] == "新标题"
    assert edited["kind"] == "pr"
    assert edited["status"] == "draft"
    assert edited["reviewer"] == ""
    assert edited["review_note"] == ""
    assert edited["reviewed_at"] is None

    rejected = service.decide(1, decision="rejected", reviewer="Alice", note="太强硬")
    assert rejected["status"] == "rejected"
    reset = service.decide(1, decision="draft", reviewer="", note="")
    assert reset["status"] == "draft"
    assert reset["reviewed_at"] is None

    counts = service.store.draft_counts()
    assert counts["total"] == 1
    assert counts["draft"] == 1
    assert counts["approved"] == 0

    with pytest.raises(DraftNotFoundError):
        service.get_draft(999)
    with pytest.raises(DraftNotFoundError):
        service.update(999, title="x")
    with pytest.raises(DraftNotFoundError):
        service.decide(999, decision="approved", reviewer="a", note="")
    with pytest.raises(InvalidDecisionError):
        service.decide(1, decision="published", reviewer="a", note="")


def test_draft_audit_trail_is_appended(tmp_path: Path) -> None:
    store = make_store(tmp_path)
    service = DraftService(store, LanguageService())
    draft = service.create(issue="74917", kind="comment", title="T", body="Hello")
    service.update(draft["id"], body="Hello again")
    service.decide(draft["id"], decision="approved", reviewer="Alice", note="ok")

    audit = store.list_audit()
    assert [entry["action"] for entry in audit] == [
        "draft_decision",
        "draft_updated",
        "draft_created",
    ]
    assert all(entry["issue"] == "74917" for entry in audit)
    assert audit[0]["detail"]["decision"] == "approved"
    assert audit[0]["detail"]["reviewer"] == "Alice"
    assert audit[2]["detail"] == {"draft_id": draft["id"]}
    json.dumps(audit)  # detail must already be decoded JSON, not raw strings


def test_gate_service_validation_and_persistence(tmp_path: Path) -> None:
    store = make_store(tmp_path)
    gates = GateService(store)
    first = gates.confirm("74917", 1, "  Alice ", " 我确认已理解调用链 ")
    assert first["gate"] == 1
    assert first["confirmed_by"] == "Alice"
    assert first["note"] == "我确认已理解调用链"
    second = gates.confirm("74917", 1, "Bob", "复核")
    assert second["id"] == first["id"] + 1

    for bad_gate in (-1, 15, 100):
        with pytest.raises(InvalidGateError):
            gates.confirm("74917", bad_gate, "Alice", "n")
    with pytest.raises(InvalidGateError):
        gates.confirm("74917", 1, "   ", "n")

    confirmations = gates.list_confirmations("74917")
    assert [c["confirmed_by"] for c in confirmations] == ["Alice", "Bob"]
    assert gates.list_confirmations("99999") == []

    audit = gates.list_audit()
    assert [entry["action"] for entry in audit] == ["gate_confirmed", "gate_confirmed"]
    assert audit[0]["detail"]["gate"] == 1
    assert audit[0]["detail"]["confirmed_by"] == "Bob"

    # Confirmations survive a fresh store instance over the same database file.
    reopened = GateService(StateStore(tmp_path / "data" / "console.db"))
    assert len(reopened.list_confirmations("74917")) == 2


def test_pr_gate_confirmations_are_separate_from_numeric_gates(tmp_path: Path) -> None:
    store = make_store(tmp_path)
    gates = GateService(store)
    first = gates.confirm_pr("74917", "PR-0", " Alice ", " 已确认没有重复 PR ")
    assert first["gate_id"] == "PR-0"
    assert first["confirmed_by"] == "Alice"
    assert first["note"] == "已确认没有重复 PR"
    second = gates.confirm_pr("74917", "PR-10", "Bob", "review 轮次已理解")
    assert second["id"] == first["id"] + 1

    # Numeric ledger is untouched by PR confirmations.
    gates.confirm("74917", 1, "Alice", "Gate 1")
    assert [c["gate"] for c in gates.list_confirmations("74917")] == [1]
    pr_list = gates.list_pr_confirmations("74917")
    assert [c["gate_id"] for c in pr_list] == ["PR-0", "PR-10"]
    assert gates.list_pr_confirmations("99999") == []

    for bad in ("15", "PR", "PR-", "pr-1", "PR-X", "PR-100", "", "../PR-0"):
        with pytest.raises(InvalidGateError):
            gates.confirm_pr("74917", bad, "Alice", "n")
    with pytest.raises(InvalidGateError):
        gates.confirm_pr("74917", "PR-0", "  ", "n")

    audit = gates.list_audit()
    assert [entry["action"] for entry in audit[:3]] == [
        "gate_confirmed",
        "pr_gate_confirmed",
        "pr_gate_confirmed",
    ]
    assert audit[1]["detail"]["gate_id"] == "PR-10"
    assert audit[1]["detail"]["confirmed_by"] == "Bob"
    assert audit[1]["issue"] == "74917"

    reopened = GateService(StateStore(tmp_path / "data" / "console.db"))
    assert [c["gate_id"] for c in reopened.list_pr_confirmations("74917")] == [
        "PR-0",
        "PR-10",
    ]


def test_rv_gate_confirmations_are_keyed_by_pr_reference(tmp_path: Path) -> None:
    store = make_store(tmp_path)
    gates = GateService(store)
    first = gates.confirm_rv("pr-75001", "RV-0", " Alice ", " 已确认与作者无利益冲突 ")
    assert first["pr_ref"] == "pr-75001"
    assert first["gate_id"] == "RV-0"
    assert first["confirmed_by"] == "Alice"
    assert first["note"] == "已确认与作者无利益冲突"
    gates.confirm_rv("pr-75001", "RV-6", "Bob", "评论草稿已逐字审核")
    gates.confirm_rv("75002", "RV-0", "Alice", "第二个 PR")

    assert [c["gate_id"] for c in gates.list_rv_confirmations("pr-75001")] == [
        "RV-0",
        "RV-6",
    ]
    assert [c["gate_id"] for c in gates.list_rv_confirmations("75002")] == ["RV-0"]
    assert gates.list_rv_confirmations("unknown") == []
    assert len(gates.list_rv_confirmations()) == 3
    # RV ledger is independent from the PR and Gate ledgers.
    assert gates.list_pr_confirmations("pr-75001") == []
    assert gates.list_confirmations("pr-75001") == []

    for bad in ("0", "RV", "RV-", "rv-1", "RV-X", "RV-100", "", "../RV-0", "PR-1"):
        with pytest.raises(InvalidGateError):
            gates.confirm_rv("pr-75001", bad, "Alice", "n")
    with pytest.raises(InvalidGateError):
        gates.confirm_rv("pr-75001", "RV-0", "   ", "n")

    audit = gates.list_audit()
    assert [entry["action"] for entry in audit[:3]] == ["rv_gate_confirmed"] * 3
    assert audit[0]["detail"]["pr_ref"] == "75002"
    assert audit[1]["detail"]["gate_id"] == "RV-6"
    assert audit[1]["detail"]["confirmed_by"] == "Bob"
    assert audit[1]["issue"] == "pr-75001"

    reopened = GateService(StateStore(tmp_path / "data" / "console.db"))
    assert [
        c["gate_id"] for c in reopened.list_rv_confirmations("pr-75001")
    ] == ["RV-0", "RV-6"]


def test_audit_limit_is_bounded(tmp_path: Path) -> None:
    store = make_store(tmp_path)
    for i in range(5):
        store.add_audit("draft_created", "74917", {"draft_id": i})
    assert len(store.list_audit(2)) == 2
    assert len(store.list_audit(0)) == 1
    assert len(store.list_audit(9999)) == 5
