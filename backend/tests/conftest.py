from __future__ import annotations

import hashlib
import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.core.config import DEFAULT_WORKSPACE, Settings
from app.main import create_app

SYNTHETIC_METHODOLOGY = """# 合成贡献流程（测试用）

> 版本：v9.9（测试）
> 核心原则：**人主导、AI 辅助、人工确认。**

---

## 0. 四条不可协商的红线

### 红线 1：社区交流必须谦虚克制

公开文字必须谦虚克制。

### 红线 2：任何对外发布必须先经人工逐字审核

发布前必须逐字审核。

---

## 1. 角色与职责

### “理解验收”标准（Definition of Understanding）

1. 这个 issue 要解决什么问题？
2. 根因是什么？

---

## 2. 语言规范与可复用话术

### 认领/询问（谦虚、避免撞车）

说明文字。

```markdown
If that is okay with you, I would be glad to help.
```

---

## 3. 流程

### 阶段 A：理解

阶段 A 的说明。

#### Gate 1：只读理解

- [x] 已阅读相关源码
- [ ] 已能用自己的话复述

#### Gate 2：确认理解

- [ ] 已人工确认理解

### 阶段 B：实现

阶段 B 的说明。

#### Gate 3：编码与测试

- [ ] 测试已运行并通过

### 模块一 → 模块二 承接规则：复现是硬门槛（Issue → PR）

进入自己的 PR 之前必须先复现问题并留下可核对证据。

- [ ] 已有可重跑的复现脚本或失败测试
- [ ] 已保存真实输出、环境与 base commit

---

## 4. 发布前审核清单

- [ ] 语气谦虚克制
- [ ] 人工明确同意发布

---

## 5. 结构化归档规范

归档保存在 `claims/<issue>/`。

---

## 6. 确认记录表（Gate 台账）

| 字段 | 说明 |
| --- | --- |
| 确认人 | 人工 |

---

## 7. 当前 #74917 状态

等待冷静期结束。

## 9. 模块二：自己的 PR 完整流程（PR-0–PR-1）

> 适用于任何要向上游提交的 PR。

### PR 阶段 P：启动与去重

阶段 P 的说明。

#### PR-0：PR 类型判断与重复性检查

- [x] 已确认没有重复 PR
- [ ] 已阅读贡献规范

#### PR-1：范围、验收标准与风险确认

- [ ] 已能复述目标与非目标

### PR 阶段 R：提交与创建 PR

阶段 R 的说明。

#### PR-2：PR 标题与描述逐字审核

- [ ] 已逐字审核 PR 标题与描述

### PR 确认记录表（PR 台账）

| PR Gate | 动作 | 确认状态 |
|---|---|---|
| PR-0 | PR 类型判断与重复性检查 | 待确认 |

## 10. 模块三：审核他人 PR 与建议（RV-0–RV-1）

> RV 说明：先独立理解再写判断。

### RV 阶段 A：发现与选题

阶段 A 的说明。

#### RV-0：选择要 review 的 PR 与去重检查

- [ ] 已确认该 PR 值得且适合自己 review

#### RV-1：先独立理解 PR 与 issue

- [ ] 已写下独立理解，保存到 00-understanding.md

### RV 确认记录表（RV 台账）

| RV Gate | 动作 | 确认状态 |
|---|---|---|
| RV-0 | 选择要 review 的 PR 与去重检查 | 待确认 |
"""

SYNTHETIC_README = """# #74917 认领档案（合成）

| 项目 | 内容 |
| --- | --- |
| 标题 | 合成测试 issue |
| Issue | https://github.com/vllm-project/vllm/issues/74917 |
| 当前认领状态 | 已发布认领评论，等待 24 小时冷静期 |
| 冷静期检查时间 | 2026-12-23 21:31:09 +08:00 |

## 后续 Gate 状态

- [x] Gate 0：确认 issue 存在并完成首轮归档
- [ ] Gate 1：只读理解完成
- [x] Gate 2/3：完成认领与冷静期记录
- [ ] Gate 4：冷静期内只读复查
"""


def write_text(path: Path, text: str, encoding: str = "utf-8") -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding=encoding, newline="\n")


def build_synthetic_workspace(root: Path) -> Path:
    """Create a small, self-contained workspace that mirrors the real layout."""
    ws = root / "workspace"
    ws.mkdir(parents=True, exist_ok=True)
    write_text(ws / "claim-process.md", SYNTHETIC_METHODOLOGY, encoding="utf-8-sig")

    claim = ws / "claims" / "74917"
    write_text(claim / "README.md", SYNTHETIC_README)
    write_text(
        claim / "upstream" / "issue.json",
        json.dumps(
            {
                "number": 74917,
                "title": "合成上游标题",
                "body": "This is the upstream issue body.",
                "state": "open",
                "state_reason": None,
                "user": {"login": "issue-author"},
                "assignees": [{"login": "current-owner"}],
                "labels": [{"name": "feature request"}],
                "created_at": "2026-12-01T00:00:00Z",
                "updated_at": "2026-12-20T00:00:00Z",
                "comments": 2,
                "html_url": "https://github.com/vllm-project/vllm/issues/74917",
            }
        ),
    )
    write_text(
        claim / "upstream" / "comments.json",
        json.dumps(
            [
                {
                    "id": 1,
                    "user": {"login": "issue-author"},
                    "author_association": "NONE",
                    "body": "Human comment",
                    "html_url": "https://github.com/vllm-project/vllm/issues/74917#issuecomment-1",
                    "created_at": "2026-12-02T00:00:00Z",
                    "updated_at": "2026-12-02T00:00:00Z",
                },
                {
                    "id": 2,
                    "user": {"login": "bot-user[bot]"},
                    "author_association": "NONE",
                    "body": "Automated bot comment",
                    "html_url": "https://github.com/vllm-project/vllm/issues/74917#issuecomment-2",
                    "created_at": "2026-12-02T01:00:00Z",
                    "updated_at": "2026-12-02T01:00:00Z",
                },
            ]
        ),
    )
    write_text(
        claim / "upstream" / "timeline.json",
        json.dumps(
            [
                {
                    "event": "labeled",
                    "actor": {"login": "maintainer"},
                    "created_at": "2026-12-03T00:00:00Z",
                    "label": {"name": "feature request"},
                }
            ]
        ),
    )
    write_text(
        claim / "provenance.jsonl",
        "\n".join(
            [
                json.dumps(
                    {
                        "seq": 1,
                        "event": "issue_observed",
                        "observed_at_utc": "2026-12-20T00:00:00Z",
                        "actor": "human",
                        "summary": "first archive",
                        "external_writes": False,
                    }
                ),
                "this line is not valid json",
                json.dumps(
                    {
                        "seq": 2,
                        "event": "claim_comment_posted",
                        "observed_at_utc": "2026-12-22T13:31:09Z",
                        "actor": "human",
                        "summary": "posted claim comment",
                        "external_writes": True,
                        "source_commit": "abc1234",
                    }
                ),
            ]
        )
        + "\n",
    )
    write_text(
        claim / "understanding" / "00-issue-brief.md",
        "# Issue 摘要\n\n已填写的笔记，没有占位注释。\n",
    )
    write_text(
        claim / "understanding" / "05-ai-standard-answer.md",
        "# AI 标准答案\n\n<!-- PLACEHOLDER: 等待 AI 标准答案与人工理解确认 -->\n",
    )
    write_text(
        claim / "understanding" / "06-filled.md",
        "# 已填写\n\n没有注释。\n",
    )

    comment_dir = claim / "comments" / "comment-1"
    write_text(
        comment_dir / "meta.json",
        json.dumps(
            {
                "comment_id": 101,
                "author": "me",
                "comment_url": "https://github.com/vllm-project/vllm/issues/74917#issuecomment-101",
                "created_at": "2026-12-22T13:31:09Z",
                "note": "归档说明",
                "current_body_sha256": "0" * 64,
            },
            ensure_ascii=False,
        ),
    )
    (comment_dir / "v2-current.en.md").write_bytes(
        b"\xef\xbb\xbfHello from the claim comment."
    )
    write_text(comment_dir / "v2-current.zh.md", "认领评论中文翻译。\n")
    write_text(comment_dir / "bilingual.md", "对照\n")
    (comment_dir / "logo.png").write_bytes(b"\x89PNG\r\n\x1a\nbinary")

    write_text(claim / "drafts" / "wip.md", "# WIP 草稿\n\n本地工作草稿。\n")

    templates = ws / "templates"
    write_text(templates / "claim-comment.md", "# 认领评论模板\n\n正文\n")
    write_text(
        templates / "understanding" / "00-issue-brief.md",
        "# 理解笔记模板\n\n正文\n",
    )
    return ws


@pytest.fixture
def synthetic_workspace(tmp_path: Path) -> Path:
    return build_synthetic_workspace(tmp_path)


@pytest.fixture
def empty_workspace(tmp_path: Path) -> Path:
    ws = tmp_path / "empty-ws"
    ws.mkdir()
    return ws


@pytest.fixture
def app_for(tmp_path: Path):
    def _make(workspace: Path):
        settings = Settings.from_env(workspace=workspace, data_dir=tmp_path / "data")
        app = create_app(settings)
        return app, TestClient(app)

    return _make


@pytest.fixture
def client(synthetic_workspace: Path, app_for):
    app, test_client = app_for(synthetic_workspace)
    with test_client as c:
        yield c


@pytest.fixture
def empty_client(empty_workspace: Path, app_for):
    app, test_client = app_for(empty_workspace)
    with test_client as c:
        yield c


@pytest.fixture(scope="session")
def real_workspace() -> Path:
    path = DEFAULT_WORKSPACE
    if not (path / "claim-process.md").is_file() or not (path / "claims").is_dir():
        pytest.skip(f"real workspace not available at {path}")
    return path


def snapshot_tree(root: Path) -> dict[str, dict[str, object]]:
    result: dict[str, dict[str, object]] = {}
    for path in sorted(root.rglob("*")):
        if not path.is_file():
            continue
        raw = path.read_bytes()
        result[path.relative_to(root).as_posix()] = {
            "size": len(raw),
            "sha256": hashlib.sha256(raw).hexdigest(),
            "mtime_ns": path.stat().st_mtime_ns,
        }
    return result
