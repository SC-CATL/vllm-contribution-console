# vLLM Contribution Console

一个本地运行的 B/S 贡献工作台，把本地贡献工作区里的方法论、模板与认领档案沉淀成可视化、可操作的应用：

- **方法论中心**：从 `claim-process.md` 实时解析四条红线、理解验收标准与**三大模块**——**模块一 Issue 认领**（5 个阶段、Gate 0–14）、**模块二 自己的 PR 提交**（5 个阶段、PR-0–PR-13）、**模块三 审核他人 PR 与建议**（5 个阶段、RV-0–RV-11）——以及语言规范、发布前审核清单、归档规范、台账与当前状态。不复制第二份事实来源。
- **流程链模块（三大模块统一交互）**：左侧导航按三大模块展开为可交互流程链（阶段 → Gate），每个阶段与 Gate 都有对应页面；页面按上下文（认领 `issue` / 自己的 PR `pr_ref` / 待审核 PR `pr_ref`）展示方法论原文、进度、人工确认记录，并提供只追加的人工确认。
- **认领工作台（模块一）**：按 `claims/<issue>/` 档案上下文记录 Gate 0–14 人工确认；完整档案（README、上游快照、认领评论、理解笔记、溯源日志）在模块一的档案页只读展示。
- **自己的 PR（模块二）**：独立 PR 跟踪，不依赖 issue 认领；按 `pr_ref` 记录 PR-0–PR-13 人工确认与进度。
- **审核他人 PR（模块三）**：按 `pr_ref` 记录 RV-0–RV-11 人工确认与进度；只写应用自己的数据库，不访问 GitHub、不发布任何 review 评论。
- **草稿审核**：本地创建/编辑草稿，自动运行红线语言检查（命令/催促/对抗/情绪化、过度断言、敏感信息），生成发布前审核清单，并记录人工「批准 / 退回 / 重置」决定。
- **模板库**：只读浏览并复制 `templates/` 下的沟通、PR、Review 与理解笔记模板（共 16 个）。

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
│  ├─ claim-process.md           # 贡献流程方法论 v2.1：Gate 0–14 + PR-0–PR-13 + RV-0–RV-11（应用实时解析）
│  ├─ templates/                 # 7 个沟通/PR/Review 模板 + 9 个理解笔记模板
│  └─ README.md
├─ center控制.bat                # Windows 一键控制：启动 / 停止 / 重启 / 状态 / 打开浏览器
├─ start.ps1                     # 构建前端并启动服务（PowerShell）
├─ dev.ps1                       # 后端热重载 + Vite 开发服务器
└─ README.md
```

## 内置示例工作区

仓库自带 `workspace/` 目录，包含流程文档 `claim-process.md` 与 `templates/` 模板，让你克隆后无需额外配置即可体验方法论中心与模板库：

- 方法论文档 v2.1 包含三大模块：**模块一 Issue 认领（Gate 0–14）**、**模块二 自己的 PR 提交（PR-0–PR-13）**、**模块三 审核他人 PR 与建议（RV-0–RV-11）**；模板共 16 个（4 个沟通模板 + 2 个 PR 模板 + 1 个 Review 模板 + 9 个理解笔记模板）。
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

### 3. 一键控制脚本（Windows：`center控制.bat`）

根目录的 `center控制.bat` 提供启动、停止、重启、状态与打开浏览器功能（文件编码为 GBK + CRLF，适配中文 Windows 的 cmd）：

```powershell
.\center控制.bat            # 交互菜单：启动 / 停止 / 重启 / 状态 / 打开浏览器 / 退出
.\center控制.bat start      # 后台启动服务；缺少 frontend/dist 时会先自动构建前端
.\center控制.bat stop       # 停止由脚本启动的服务并清理 PID 文件
.\center控制.bat restart    # 重启服务
.\center控制.bat status     # 查看运行状态与 PID
.\center控制.bat open       # 在默认浏览器打开 http://127.0.0.1:8000
```

- 也可以直接在资源管理器中双击 `center控制.bat` 打开交互菜单。
- 服务以隐藏窗口在后台运行，日志写入 `backend/data/server.out.log` 与 `server.err.log`，PID 记录在 `backend/data/center.pid`（均位于被 `.gitignore` 忽略的 `backend/data/`）。
- 启动后会等待 `/api/health` 返回 200 再报告成功；若 8000 端口被其他程序占用，会提示对应 PID 并拒绝启动，不会误杀非本脚本管理的进程。
- 提示：脚本通过后台进程启动服务，建议在普通终端或双击运行；如果把它接入管道并等待命令退出（例如 `.\center控制.bat start | Out-File log.txt`），后台服务会持有管道句柄，可能让管道保持不关闭。

## 配置

| 环境变量 | 默认值 | 说明 |
| --- | --- | --- |
| `VC_WORKSPACE` | 未设置时依次取 `~/Desktop/vllm开源贡献之路`（若存在）或仓库内置 `workspace/` | 只读贡献工作区路径（需包含 `claim-process.md`、`templates/`，可选 `claims/<issue>/`） |
| `VC_DATA_DIR` | `backend/data` | 应用私有状态目录，存放 `console.db` |
| `VITE_API_BASE` | 空（同源 `/api`） | 前端单独部署时的 API 前缀 |

## 使用示例

1. 打开 <http://127.0.0.1:8000>，在**总览**查看当前认领、冷静期倒计时与 Gate 进度。
2. 进入**方法论**，先看「三大模块」总览卡片，再按目录查看四条红线、理解验收标准与三条流程：
   - **模块一 Issue 认领（Gate 0–14）**：选题与理解、认领与冷静期、方案与实现、commit / PR 衔接、复盘；
   - **模块二 自己的 PR 提交（PR-0–PR-13）**：去重与范围、分支与实现、测试先行与本地验证、commit 与 PR 文本逐字审核、push 与创建 PR、CI 与 review 迭代、合并前确认与合并后复盘，适用于任何要提交的 PR（无论是否经过 issue 认领）；
   - **模块三 审核他人 PR 与建议（RV-0–RV-11）**：挑选 PR 与去重、先独立理解、代码与测试审查、审查结论、评论草稿逐字审核、发布与归档、跟进分歧、增量复审、复盘与持续贡献；
   - **模块一 → 模块二 承接硬门槛（复现）**：从 issue 认领进入自己的 PR / 实现之前，必须先复现问题并留下可核对证据（可重跑的复现脚本或失败测试 + 未经修饰的真实输出 + 环境与 base commit）；只有静态分析、AI 推断或“看起来如此”不算复现，未复现不得进入编码或 PR（确因条件限制无法复现时须维护者明确同意并如实披露）。方法论页以独立卡片展示完整规则。
3. 进入**认领工作台**。如果你的工作区里有 `claims/<issue>/` 档案，可以打开对应 issue（例如作者本地工作区的 `#74917`）：在「理解笔记」中阅读 `00`–`08` 文档——其中 `05-ai-standard-answer.md` 是 AI 针对 7 个理解问题给出的标准答案（附依据，区分事实 / 推断 / 未验证），请阅读核对、有疑问先提出，理解后在 Gate 1 记录人工理解确认（不再要求撰写复述稿）；在「概览与 Gate 台账」中分别记录模块一的 Gate 0–14 与模块二的 PR-0–PR-13 人工确认——填写确认人、写下确认要点（可引用或概括 AI 标准答案，也欢迎用自己的话），确认记录会追加到应用自己的 `data/console.db`，两部分进度分开统计。默认示例工作区没有认领档案，列表为空。
4. 进入**审核他人 PR**，输入 PR 编号或简短标识（如 `75001`、`pr-75001`），打开后即可看到 RV-0–RV-11 审核清单并按阶段记录人工确认与要点；左侧会列出所有跟踪中的 PR 及各自进度。该页面不会访问 GitHub，也不会发布任何 review 评论。
5. 进入**草稿审核**，点击「新建草稿」，粘贴要发布的文本。页面会自动运行红线检查并列出问题位置、修改建议与发布前审核清单；保存后可记录人工「批准 / 退回修改 / 重置为草稿」。
6. 进入**模板库**，挑选认领评论、PR 描述、PR 提交前自查清单、review 回复、review 轮次记录、审核他人 PR 的评论模板或理解笔记模板，复制后按具体语境改写并人工逐字审核。

> 应用不会替你发布任何内容：草稿「批准」只是本地审核记录，最终仍需你本人逐字审核并明确同意后，自行在 GitHub 上发布。

## 测试

```powershell
cd backend
python -m pytest -q
```

测试使用临时数据目录，不会污染 `backend/data/`。其中：

- `test_language_service.py`：红线语言检查规则（命令/催促/对抗/情绪化/过度断言/敏感信息、披露建议、位置定位）。
- `test_services.py` / `test_claims_service.py`：在临时合成工作区上验证方法论解析（含 PR 与 RV 流程）、模板读取、认领档案解析、路径越界保护、草稿 CRUD/审核、Gate / PR Gate / RV Gate 确认及审计。
- `test_api.py`：端到端 API 行为（含 `/api/reviews` 的新建、确认、列表与非法输入校验），并断言所有写操作执行后合成工作区文件逐字节未变化。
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
| GET | `/api/claims/{issue}` | 单个认领完整档案（含 Gate 0–14 与 PR 流程台账及确认合并） |
| GET | `/api/claims/{issue}/file?path=...` | 只读读取档案内文件（含 SHA-256 与 BOM 标记） |
| POST | `/api/claims/{issue}/gates/{gate}/confirm` | 记录 Gate 0–14 人工确认（仅应用数据库） |
| POST | `/api/claims/{issue}/pr-gates/{gate_id}/confirm` | 记录与认领档案关联的 PR-0–PR-13 人工确认（兼容旧档案） |
| GET | `/api/prs` | 独立跟踪中的自己的 PR 列表与进度摘要 |
| GET | `/api/prs/{pr_ref}` | 某个自己的 PR 的 PR-0–PR-13 台账（无确认时返回预览） |
| POST | `/api/prs/{pr_ref}/gates/{gate_id}/confirm` | 记录独立 PR 的 PR-0–PR-13 人工确认（仅应用数据库） |
| GET | `/api/reviews` | 跟踪中的 Review 他人 PR 列表与进度摘要 |
| GET | `/api/reviews/{pr_ref}` | 某个 PR 标识的 RV-0–RV-11 审核台账（无确认时返回预览） |
| POST | `/api/reviews/{pr_ref}/gates/{gate_id}/confirm` | 记录 RV-0–RV-11 人工确认（仅应用数据库） |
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
