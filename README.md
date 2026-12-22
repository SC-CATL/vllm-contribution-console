# vLLM Contribution Console

一个本地运行的 B/S 贡献工作台，把本地贡献工作区里的方法论、模板与认领档案沉淀成可视化、可操作的应用：

- **方法论中心**：从 `claim-process.md` 实时解析四条红线、理解验收标准、阶段与 Gate 0–14、语言规范、发布前审核清单、归档规范、Gate 台账与当前状态。不复制第二份事实来源。
- **认领工作台**：只读展示 `claims/<issue>/` 档案（README、上游 issue/评论/时间线快照、认领评论中英文与 diff、理解笔记 00–08、溯源日志 `provenance.jsonl`），并提供 Gate 人工确认表单。
- **草稿审核**：本地创建/编辑草稿，自动运行红线语言检查（命令/催促/对抗/情绪化、过度断言、敏感信息），生成发布前审核清单，并记录人工「批准 / 退回 / 重置」决定。
- **模板库**：只读浏览并复制 `templates/` 下的沟通与理解笔记模板。

## 边界（最重要）

| 范围 | 行为 |
| --- | --- |
| `claim-process.md`、`templates/`、`claims/`（含仓库内置的 `workspace/`） | **只读**。应用不会修改、追加或删除其中任何文件 |
| 应用私有状态 | 只写入 `backend/data/console.db`（SQLite）：Gate 确认、草稿、审计日志 |
| GitHub | **不连接、不写入**。不提供任何发评论、开 PR、push 的能力 |
| 自动检查 | 只是人工审核的辅助，可能漏报或误报；**自动检查通过 ≠ 可以发布** |
| 最终发布 | 必须由人逐字审核最终文本，并明确说「可以发布」后，由人自行通过 GitHub 等渠道发布 |

真实工作区中的 Gate 确认勾选只反映档案现状；在应用里记录的确认只写应用自己的数据库，不会回写档案或 GitHub。若需要同步到档案，仍按 `claim-process.md` 的人工流程处理。

## 技术栈

- 后端：FastAPI + Pydantic + SQLite（Python 3.11+）
- 前端：React 18 + React Router + Vite + TypeScript（无额外 UI 库）

## 目录结构

```text
vllm-contribution-console/
├─ backend/
│  ├─ app/
│  │  ├─ main.py                 # FastAPI 入口、SPA 静态服务
│  │  ├─ core/                   # 配置与依赖容器
│  │  ├─ domain/                 # Pydantic 请求模型
│  │  ├─ application/            # 方法论/认领/语言检查/草稿/Gate/模板服务
│  │  ├─ infrastructure/         # 工作区只读仓库、SQLite 状态存储
│  │  └─ api/routes/             # REST API 路由
│  ├─ tests/                     # pytest（单元 + API + 真实工作区只读集成）
│  ├─ data/                      # 运行时生成：console.db（应用私有状态）
│  └─ pyproject.toml
├─ frontend/
│  ├─ src/                       # 页面、组件、API 客户端、样式
│  ├─ dist/                      # 构建产物，由后端直接托管
│  └─ package.json
├─ workspace/                    # 随仓库分发的只读示例工作区
│  ├─ claim-process.md           # 贡献流程方法论 v2.0（应用实时解析）
│  ├─ templates/                 # 4 个沟通模板 + 9 个理解笔记模板
│  └─ README.md
└─ README.md
```

## 内置示例工作区

仓库自带 `workspace/` 目录，包含流程文档 `claim-process.md` 与 `templates/` 模板，让你克隆后无需额外配置即可体验方法论中心与模板库：

- 只包含方法论与模板，**不包含**作者本地工作区中的 `claims/<issue>/` 认领档案（其中含本机路径与进行中的个人笔记）。
- 应用按以下顺序确定只读工作区：`VC_WORKSPACE` 环境变量 → `~/Desktop/vllm开源贡献之路`（若存在）→ 仓库内置 `workspace/`。
- 在默认示例工作区下，认领工作台为空属于预期行为；想看认领档案，把自己的工作区路径通过 `VC_WORKSPACE` 传进来即可。

`workspace/claim-process.md` 第 7 节记录了发布时 `#74917` 的认领状态，是当时的事实快照，不代表实时状态。

## 安装方式

环境要求：Python 3.11+（依赖 `fastapi`、`uvicorn`、`pydantic`；运行测试另需 `pytest`、`httpx`）以及 Node.js 18+。

```powershell
# 后端依赖（二选一：pip 直接安装，或使用你习惯的虚拟环境）
cd backend
pip install fastapi uvicorn pydantic
# 运行测试所需：pip install pytest httpx

# 前端依赖
cd ..\frontend
npm install --no-audit --no-fund
```

### 1. 构建前端（首次或前端改动后）

```powershell
cd frontend
npm install --no-audit --no-fund
npm run build
```

### 2. 启动后端（同时托管已构建的前端）

```powershell
cd backend
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

打开 <http://127.0.0.1:8000> 即可使用。API 文档在 <http://127.0.0.1:8000/docs>。

也可以直接使用根目录脚本 `start.ps1`（先构建前端再启动）或 `dev.ps1`（同时启动后端热重载与 Vite 开发服务器）。

### 开发模式（前端热更新）

```powershell
# 终端 1：后端
cd backend
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload

# 终端 2：前端
cd frontend
npm run dev
```

Vite 默认运行在 <http://127.0.0.1:5173>，并把 `/api` 代理到 `http://127.0.0.1:8000`。

## 配置

| 环境变量 | 默认值 | 说明 |
| --- | --- | --- |
| `VC_WORKSPACE` | 未设置时依次取 `~/Desktop/vllm开源贡献之路`（若存在）或仓库内置 `workspace/` | 只读贡献工作区路径（需包含 `claim-process.md`、`templates/`，可选 `claims/<issue>/`） |
| `VC_DATA_DIR` | `backend/data` | 应用私有状态目录，存放 `console.db` |
| `VITE_API_BASE` | 空（同源 `/api`） | 前端单独部署时的 API 前缀 |

## 使用示例

1. 打开 <http://127.0.0.1:8000>，在**总览**查看当前认领、冷静期倒计时与 Gate 进度。
2. 进入**方法论**，按目录查看四条红线、理解验收标准与 Gate 0–14 的具体检查项。
3. 进入**认领工作台**。如果你的工作区里有 `claims/<issue>/` 档案，可以打开对应 issue（例如作者本地工作区的 `#74917`）：在「理解笔记」中阅读 `00`–`08` 文档；在「概览与 Gate 台账」中点击「记录人工确认」，填写确认人、用自己的话写下确认要点，确认记录会追加到应用自己的 `data/console.db`。默认示例工作区没有认领档案，列表为空。
4. 进入**草稿审核**，点击「新建草稿」，粘贴要发布的文本。页面会自动运行红线检查并列出问题位置、修改建议与发布前审核清单；保存后可记录人工「批准 / 退回修改 / 重置为草稿」。
5. 进入**模板库**，挑选认领评论、PR 描述、review 回复或理解笔记模板，复制后按具体语境改写并人工逐字审核。

> 应用不会替你发布任何内容：草稿「批准」只是本地审核记录，最终仍需你本人逐字审核并明确同意后，自行在 GitHub 上发布。

## 测试

```powershell
cd backend
python -m pytest -q
```

测试使用临时数据目录，不会污染 `backend/data/`。其中：

- `test_language_service.py`：红线语言检查规则（命令/催促/对抗/情绪化/过度断言/敏感信息、披露建议、位置定位）。
- `test_services.py` / `test_claims_service.py`：在临时合成工作区上验证方法论解析、模板读取、认领档案解析、路径越界保护、草稿 CRUD/审核、Gate 确认与审计。
- `test_api.py`：端到端 API 行为，并断言所有写操作执行后合成工作区文件逐字节未变化。
- `test_real_workspace.py`：当本机存在 `~/Desktop/vllm开源贡献之路` 时，对其做只读集成校验（解析数量与档案一致性），并断言读取前后真实工作区快照未变化；不存在时自动跳过（CI 上即跳过）。

仅跑不依赖真实工作区的测试：

```powershell
python -m pytest -q -m "not integration"
```

## 主要 API

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/health` | 健康检查与边界声明 |
| GET | `/api/overview` | 首页聚合数据 |
| GET | `/api/methodology` | 解析后的 `claim-process.md` |
| GET | `/api/claims` | 认领列表摘要 |
| GET | `/api/claims/{issue}` | 单个认领完整档案（含 Gate 台账与确认合并） |
| GET | `/api/claims/{issue}/file?path=...` | 只读读取档案内文件（含 SHA-256 与 BOM 标记） |
| POST | `/api/claims/{issue}/gates/{gate}/confirm` | 记录 Gate 人工确认（仅应用数据库） |
| GET | `/api/templates`、`/api/templates/item?path=...` | 模板列表与详情 |
| POST | `/api/language/check` | 红线语言检查 |
| GET/POST | `/api/drafts` | 草稿列表 / 新建 |
| GET/PUT | `/api/drafts/{id}` | 草稿详情 / 更新（更新会重置审核状态为草稿） |
| POST | `/api/drafts/{id}/decision` | 记录人工审核决定：`approved` / `rejected` / `draft` |
| GET | `/api/audit?limit=30` | 应用内审计日志 |

## 设计说明与已知限制

- 红线检查是正则/启发式实现，英文与中文规则覆盖常见禁用表达，但不能理解语义；**任何结果都必须由人复核**。
- 自动检查通过不代表内容真实、范围恰当或可以发布；清单中「人工审核」「归档」始终为 `manual`。
- 应用没有账号体系，默认只监听 `127.0.0.1` 供本机使用；不要直接暴露到公网。
- 在应用里「批准」草稿只更新本地状态，不会发布任何内容。
- 归档中的评论文件按原字节只读保留（可能含 BOM），页面显示时去掉 BOM 前缀；是否编辑去除属于新的对外发布，需人工确认。
- 示例数据与工作区内容来自使用者本地的贡献工作区，仓库本身不包含任何真实 issue 归档或个人数据。

## 许可证

本项目基于 [MIT License](LICENSE) 开源。Copyright (c) 2026 SC-CATL。
