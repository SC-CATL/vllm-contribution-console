from __future__ import annotations

import hashlib
import os
from pathlib import Path

import pytest

from app.application.claims_service import ClaimsService
from app.infrastructure.state_store import StateStore
from app.infrastructure.workspace_repository import WorkspaceRepository


def make_service(workspace: Path, tmp_path: Path) -> ClaimsService:
    return ClaimsService(
        WorkspaceRepository(workspace),
        StateStore(tmp_path / "data" / "console.db"),
    )


def test_list_claims_returns_summary(synthetic_workspace: Path, tmp_path: Path) -> None:
    service = make_service(synthetic_workspace, tmp_path)
    items = service.list_claims()
    assert len(items) == 1
    summary = items[0]
    assert summary["issue"] == "74917"
    assert summary["title"] == "合成上游标题"
    assert summary["author"] == "issue-author"
    assert summary["state"] == "open"
    assert summary["labels"] == ["feature request"]
    assert summary["claim_status"] == "已发布认领评论，等待 24 小时冷静期"
    assert summary["deadline"] == "2026-12-23 21:31:09 +08:00"
    assert summary["gate_progress"] == {"total": 15, "confirmed": 3, "pending": 12}
    assert summary["pr_gate_progress"] == {"total": 3, "confirmed": 0, "pending": 3}
    assert summary["understanding_count"] == 3
    assert summary["last_provenance"]["seq"] == 2
    assert summary["last_provenance"]["event"] == "claim_comment_posted"
    assert "readme" not in summary


def test_get_claim_builds_full_detail(synthetic_workspace: Path, tmp_path: Path) -> None:
    service = make_service(synthetic_workspace, tmp_path)
    detail = service.get_claim("74917")

    assert detail["html_url"] == "https://github.com/vllm-project/vllm/issues/74917"
    assert detail["source_commit"] == "abc1234"
    assert detail["metadata"]["标题"] == "合成测试 issue"

    upstream = detail["upstream"]
    assert upstream["issue"]["number"] == 74917
    assert upstream["issue"]["assignees"] == ["current-owner"]
    assert upstream["issue"]["labels"] == ["feature request"]
    assert upstream["issue"]["comments_count"] == 2
    assert [c["author"] for c in upstream["comments"]] == ["issue-author", "bot-user[bot]"]
    assert upstream["comments"][1]["is_bot"] is True
    assert upstream["comments"][0]["is_bot"] is False
    assert upstream["timeline"] == [
        {
            "event": "labeled",
            "actor": "maintainer",
            "created_at": "2026-12-03T00:00:00Z",
            "html_url": None,
            "label": "feature request",
        }
    ]
    assert upstream["claim_comment_snapshot"] is None
    assert upstream["snapshots"] == []

    gates = {g["gate"]: g for g in detail["gates"]}
    assert sorted(gates) == list(range(15))
    assert gates[0]["status"] == "confirmed_archive"
    assert gates[0]["checked_in_archive"] is True
    assert gates[0]["readme_text"] == "确认 issue 存在并完成首轮归档"
    assert gates[2]["status"] == "confirmed_archive"
    assert gates[3]["status"] == "confirmed_archive"
    assert gates[1]["status"] == "pending"
    assert gates[1]["checked_in_archive"] is False
    assert gates[4]["checked_in_archive"] is False
    assert gates[14]["status"] == "pending"
    assert detail["gate_progress"] == {"total": 15, "confirmed": 3, "pending": 12}

    # PR track is reported separately and does not alter Gate 0-14 progress.
    assert [g["id"] for g in detail["pr_gates"]] == ["PR-0", "PR-1", "PR-2"]
    assert detail["pr_gate_progress"] == {"total": 3, "confirmed": 0, "pending": 3}
    assert detail["pr_confirmations"] == []
    pr0 = detail["pr_gates"][0]
    assert pr0["title"] == "PR 类型判断与重复性检查"
    assert pr0["stage"] == "P"
    assert pr0["stage_title"] == "启动与去重"
    assert pr0["status"] == "pending"
    assert pr0["confirmed"] is False
    assert pr0["app_confirmed"] is False
    assert pr0["confirmations"] == []

    # Provenance: malformed line is skipped, valid lines are ordered by seq.
    assert [event["seq"] for event in detail["provenance"]] == [1, 2]
    assert detail["provenance"][1]["external_writes"] is True

    docs = {doc["name"]: doc for doc in detail["understanding"]}
    assert list(docs) == ["00-issue-brief.md", "05-ai-standard-answer.md", "06-filled.md"]
    assert docs["00-issue-brief.md"]["filled"] is True
    assert docs["00-issue-brief.md"]["human_required"] is False
    assert docs["00-issue-brief.md"]["title"] == "Issue 摘要"
    # The 05 document is the AI standard answer; it is flagged as requiring
    # human reading/confirmation and is "filled" once placeholder comments are gone.
    assert docs["05-ai-standard-answer.md"]["filled"] is False
    assert docs["05-ai-standard-answer.md"]["human_required"] is True
    assert docs["06-filled.md"]["filled"] is True

    assert len(detail["comments"]) == 1
    comment_set = detail["comments"][0]
    assert comment_set["directory"] == "comment-1"
    assert comment_set["meta"]["comment_id"] == 101
    files = {f["name"]: f for f in comment_set["files"]}
    assert files["v2-current.en.md"]["had_bom"] is True
    assert files["v2-current.en.md"]["content"] == "Hello from the claim comment."
    assert files["v2-current.zh.md"]["had_bom"] is False
    assert files["logo.png"]["binary"] is True
    assert files["logo.png"]["content"] == ""

    assert detail["local_drafts"] == [
        {
            "path": "wip.md",
            "title": "WIP 草稿",
            "content": "# WIP 草稿\n\n本地工作草稿。\n",
            "size": len("# WIP 草稿\n\n本地工作草稿。\n".encode("utf-8")),
        }
    ]
    file_paths = {f["path"] for f in detail["files"]}
    assert {"README.md", "provenance.jsonl", "upstream/issue.json", "comments/comment-1/logo.png"} <= file_paths
    assert all(not path.startswith(".") for path in file_paths)


def test_gate_confirmation_merges_with_archive(synthetic_workspace: Path, tmp_path: Path) -> None:
    service = make_service(synthetic_workspace, tmp_path)
    service.store.add_confirmation("74917", 1, "Alice", "已能复述根因")
    service.store.add_confirmation("74917", 7, "Alice", "理解测试计划")

    detail = service.get_claim("74917")
    gates = {g["gate"]: g for g in detail["gates"]}
    assert gates[1]["status"] == "confirmed_app"
    assert gates[1]["app_confirmed"] is True
    assert gates[1]["confirmed"] is True
    assert gates[1]["confirmations"][0]["confirmed_by"] == "Alice"
    assert gates[7]["status"] == "confirmed_app"
    assert gates[0]["status"] == "confirmed_archive"
    assert gates[0]["app_confirmed"] is False
    assert gates[0]["confirmed"] is True
    assert detail["gate_progress"] == {"total": 15, "confirmed": 5, "pending": 10}
    assert [c["gate"] for c in detail["confirmations"]] == [1, 7]

    summary = service.list_claims()[0]
    assert summary["gate_progress"] == {"total": 15, "confirmed": 5, "pending": 10}


def test_pr_gate_confirmations_merge_with_pr_ledger(
    synthetic_workspace: Path, tmp_path: Path
) -> None:
    service = make_service(synthetic_workspace, tmp_path)
    service.store.add_pr_confirmation("74917", "PR-0", "Alice", "已确认无重复 PR")
    service.store.add_pr_confirmation("74917", "PR-2", "Alice", "PR 描述已逐字审核")
    # Unknown PR gates (e.g. from another document version) are ignored.
    service.store.add_pr_confirmation("74917", "PR-99", "Alice", "stale")

    detail = service.get_claim("74917")
    pr_gates = {g["id"]: g for g in detail["pr_gates"]}
    assert list(pr_gates) == ["PR-0", "PR-1", "PR-2"]
    assert pr_gates["PR-0"]["status"] == "confirmed_app"
    assert pr_gates["PR-0"]["confirmations"][0]["note"] == "已确认无重复 PR"
    assert pr_gates["PR-1"]["status"] == "pending"
    assert pr_gates["PR-2"]["status"] == "confirmed_app"
    assert detail["pr_gate_progress"] == {"total": 3, "confirmed": 2, "pending": 1}
    # Numeric Gate 0-14 progress remains unchanged.
    assert detail["gate_progress"] == {"total": 15, "confirmed": 3, "pending": 12}
    assert [c["gate_id"] for c in detail["pr_confirmations"]] == ["PR-0", "PR-2", "PR-99"]

    summary = service.list_claims()[0]
    assert summary["pr_gate_progress"] == {"total": 3, "confirmed": 2, "pending": 1}
    assert summary["gate_progress"] == {"total": 15, "confirmed": 3, "pending": 12}


def test_issue_validation_and_missing_claim(synthetic_workspace: Path, tmp_path: Path) -> None:
    service = make_service(synthetic_workspace, tmp_path)
    for bad in ("../74917", "abc", "", "74917/..", "74917\\x"):
        with pytest.raises(ValueError):
            service.get_claim(bad)
    with pytest.raises(FileNotFoundError):
        service.get_claim("99999")
    assert service.list_claims() == [service.list_claims()[0]]  # only 74917 exists


def test_read_file_returns_content_hash_and_bom(synthetic_workspace: Path, tmp_path: Path) -> None:
    service = make_service(synthetic_workspace, tmp_path)
    expected_bytes = b"\xef\xbb\xbfHello from the claim comment."
    result = service.read_file("74917", "comments/comment-1/v2-current.en.md")
    assert result["issue"] == "74917"
    assert result["path"] == "comments/comment-1/v2-current.en.md"
    assert result["content"] == "Hello from the claim comment."
    assert result["had_bom"] is True
    assert result["size"] == len(expected_bytes)
    assert result["sha256"] == hashlib.sha256(expected_bytes).hexdigest()

    readme = service.read_file("74917", "README.md")
    assert readme["had_bom"] is False
    assert readme["sha256"] == hashlib.sha256(
        (synthetic_workspace / "claims" / "74917" / "README.md").read_bytes()
    ).hexdigest()


def test_read_file_blocks_escape_and_missing(synthetic_workspace: Path, tmp_path: Path) -> None:
    service = make_service(synthetic_workspace, tmp_path)
    for bad in ("../README.md", "../../claim-process.md"):
        with pytest.raises(ValueError):
            service.read_file("74917", bad)
    if os.name == "nt":
        with pytest.raises(ValueError):
            service.read_file("74917", "..\\..\\claim-process.md")
    else:
        # On POSIX a backslash is not a path separator; the path stays inside
        # the claim directory and therefore cannot escape (it simply misses).
        with pytest.raises(FileNotFoundError):
            service.read_file("74917", "..\\..\\claim-process.md")
    with pytest.raises(ValueError):
        service.read_file("74917", str(synthetic_workspace / "claim-process.md"))
    with pytest.raises(ValueError):
        service.read_file("../74917", "README.md")
    with pytest.raises(FileNotFoundError):
        service.read_file("74917", "nope.md")
    with pytest.raises(FileNotFoundError):
        service.read_file("74917", "understanding")


def test_missing_claim_directory_is_tolerated(empty_workspace: Path, tmp_path: Path) -> None:
    service = make_service(empty_workspace, tmp_path)
    assert service.list_claims() == []
    assert service.list_claim_numbers() == []
