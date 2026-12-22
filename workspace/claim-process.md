# Issue 认领、理解与贡献流程（人主导 · AI 辅助 · 人工确认版）

> 版本：v2.1（2026-12-22）  
> 适用对象：本仓库所有 vLLM 贡献活动（选题、认领、理解、设计、编码、测试、提交、PR、review、复盘）。  
> 核心原则：**这是一个人主导、AI 辅助的项目。解决问题的前提是：人在 AI 的帮助下理解问题、做出判断，然后 AI 在人的指导下执行修复与验证；AI 不代替人思考，不越权，不自主对外发布。**  
> 所有步骤都是人工确认 Gate；**“确认”不等于点同意，而等于“人能够用自己的话解释并愿意负责”。**

---

## 0. 四条不可协商的红线

### 红线 1：社区交流必须谦虚、克制、尊重，禁止任何冲突

适用于一切公开可见文字：issue 评论、issue 编辑、PR 标题/描述、review 回复、代码注释、commit message、Discord/Slack 等社区渠道。

必须做到：

- 语气谦虚、商量式、留有余地；多用“如果方便的话”“我可能理解有误”“欢迎指正”“不着急”“尊重您的决定”；
- 先感谢，再表达；先复述对方观点，再提出自己的疑问；
- 只陈述事实与自己的理解，不评价他人能力、动机或工作方式；
- 不确定就明说“不确定”，未验证就明说“尚未验证”；
- 不催促、不施压、不连续 @、不 @ 无关人员、不跨 issue 刷存在感；
- 不公开抱怨流程、维护者、其他贡献者或项目；不泄露任何人的隐私信息。

明确禁止的冲突性表达（包括但不限于）：

- 命令/强硬式：`I'll take this`、`Please assign me`、`You should...`、`This must be...`、`Fix this`；
- 催促/施压式：`ASAP`、`Any update?`（短时间内重复）、`Still waiting`、`Why hasn't this been merged?`；
- 对抗/否定式：`Actually...`（带纠正意味）、`That's wrong`、`Obviously`、`No offense, but...`、讽刺、反问、阴阳怪气；
- 争论输赢、引用规则压人、威胁升级、公开指责、拉人站队、情绪化表达；
- 在未理解问题前假装权威下结论。

遇到分歧或情绪时：

1. 立即暂停公开回复，交给人工决定；
2. AI 只读整理双方观点、事实依据和可选回应（附链接与原文）；
3. 人工选择：澄清、礼貌请教、表示理解并接受、暂时搁置或退出；
4. 若对方/维护者坚持其意见：**尊重并配合**，不争输赢；若自己确实做错，直接、简洁、诚恳道歉并改正；
5. 若讨论升温或出现人身/情绪化内容：不回应情绪，只回应事实；必要时由人工决定停止参与并请维护者裁决。

### 红线 2：任何对外发布必须先经人工逐字审核

对外发布包括但不限于：发评论、编辑评论、删除评论、开/改 PR、推送分支、回复 review、resolve conversation、发社区消息。

- AI 先把**最终完整文本/命令/目标文件**保存到本地草稿，交人工逐字审核；
- 人工必须明确说“可以发布 / 确认发布 / 批准这条”后，AI 才能执行；
- 发布前必须完成“发布前审核清单”（见第 4 节）；
- 禁止先发后补审核；禁止用“先发出去再说”的方式；
- 若已经发生未审核发布：立即停止后续动作，向人工如实报告并归档，由人工决定保留、编辑、删除或道歉。

### 红线 3：AI 不越权执行，本地自动化与环境变更同样需要确认

以下动作必须事先说明并获得人工确认：

- 任何 GitHub/社区写操作；
- 创建或删除分支、修改仓库代码、commit、push、开 PR；
- 安装/升级/卸载依赖、创建虚拟环境、启动长时间后台任务；
- 创建定时任务/提醒、写入仓库外文件（流程文档和归档草稿除外，但也需说明）。

只读调研、读取公开 issue/代码/文档、本地写草稿和归档，一般允许；但涉及耗时或大范围抓取时先说明。

### 红线 4：诚实、可核对、不虚构

- 不虚构“已读/已测试/已运行/已验证/已理解”；
- 所有技术结论尽量附一手依据：`file:line`、issue/PR 链接、命令输出、日志；
- 明确区分：**事实 / 推断 / 猜测 / 未验证项**；
- AI 辅助必须如实披露（PR 描述、commit trailer、必要时公开评论中说明）；但披露不等于把责任推给 AI——最终由人负责；
- 本地归档保留原貌；重建的历史版本必须标注 `reconstructed`，不得冒充原始版本。

---

## 1. 角色与职责

### 人（贡献者 / 决策者）

- 决定做哪个 issue、做到什么范围、何时停止；
- 阅读 AI 的讲解并主动提问，直到能用自己的话讲清问题与方案；
- 对技术方案、公开文字、最终 diff、测试结果做最终判断；
- 亲自运行关键测试，确认不是只看 AI 输出；
- 承担对外表达与提交责任。

### AI（讲解者 / 助手 / 执行者）

- 准备清晰、可核对、带来源的说明材料；
- 用提问、举例、画调用链、对比方案帮助人理解；
- 在人确认后按方案执行编码、测试、提交等操作；
- 如实报告失败、不确定和风险，不报喜不报忧；
- 主动提醒红线、过期状态和缺失的确认。

### “理解验收”标准（Definition of Understanding）

在进入编码前，人应能用自然语言回答/复述以下内容（可记录在 `understanding/05-human-summary.md`）：

1. 这个 issue 要解决什么问题？期望行为是什么？来源链接是什么？
2. 当前代码是怎么工作的？相关文件、函数、调用链在哪里？
3. 为什么会出问题 / 为什么现在不支持？根因是什么？
4. 打算怎么改？为什么选这个方案，而不是其他备选？
5. 会影响哪些现有行为？有哪些边界情况与回退路径？
6. 测试计划是什么？哪些测试应该先失败、为什么？
7. 哪些地方还不确定、需要后续验证？

未达到上述理解，不进入编码；若人有疑问，回到讲解与问答，不跳过。

---

## 2. 语言规范与可复用话术

### 认领/询问（谦虚、避免撞车）

```markdown
Hi @<person> — I saw your earlier comment about possibly working on this. Have you already started, or is there a branch/PR in progress?

If not, I'd be glad to help move this forward, if that's okay with you and the maintainers. I don't want to duplicate work, so please let me know if you'd prefer to take it yourself.

My initial, very rough idea (open to feedback):

- <point 1>
- <point 2>

I'll hold off on starting for a day to give you and others time to respond. If there are no objections by then, I'll check back here before beginning. Thanks!
```

### 24 小时后确认接手

```markdown
Thanks everyone — I haven't seen any objections or an existing PR, so I'll go ahead and start working on this. I'll keep the implementation scoped to <具体范围> and will share progress here. If anyone is already working on it, please let me know and I'll stop to avoid duplication.
```

### 收到不同意见 / 被质疑

```markdown
Thanks for pointing this out — I appreciate the feedback. I may be missing something here. If I understand correctly, you're saying <复述对方观点>. Could you help me understand <具体问题>? I'm happy to adjust or step back if this is not the right direction.
```

### 自己出错

```markdown
You're right, and thank you for catching this — I made a mistake in <具体点>. I've updated <改动/说明>. Sorry for the extra round trip.
```

### Review 回复

```markdown
Thanks for the review! I've updated <具体点> as suggested. For <未采纳的点>, I kept <当前做法> because <事实/依据>; happy to revisit if you'd prefer otherwise.
```

### 不催促地跟进

```markdown
Gentle bump when convenient — no rush at all. Please let me know if there is anything else you need from me.
```

> 以上话术仅为草稿，**每次使用前必须按具体语境改写并交人工逐字审核**。

---

## 3. 模块一：Issue 认领完整流程（Gate 0–14）

> **完整系统包含三个大模块**：
> - **模块一：Issue 认领**（第 3 节，Gate 0–14）——从选题、理解、认领、冷静期到实现、提交与 issue 收尾；
> - **模块二：自己的 PR 提交**（第 9 节，PR-0–PR-13）——从去重、分支、实现、逐字审核、创建 PR 到 CI、review 迭代、合并复盘；
> - **模块三：审核他人 PR 与建议**（第 10 节，RV-0–RV-11）——先独立理解、深度审查、起草与发布建议、跟进复审、复盘与持续贡献。
>
> 三个模块相对独立、可单独使用，也可并行；重叠的确认项只需做一次，但内容必须实际完成并记录。

每个 Gate 都包含：**AI 准备 → 人理解/决定 → 人工明确确认 → 执行 → 归档记录**。未确认则停在原地。

> 本节是「issue 认领」的完整路径（Gate 0–14）。如果要提交 PR（bug fix、feature、docs、测试、follow-up，或不经 issue 认领直接开 PR），请使用第 9 节《模块二：自己的 PR 完整流程（PR-0–PR-13）》；如果要审核他人的 PR，请使用第 10 节《模块三：审核他人 PR 与建议（RV-0–RV-11）》。

### 阶段 A：选题与理解（先理解，再认领）

#### Gate 0：选题与是否值得认领

**AI 准备（只读）：**

- issue 标题、正文、标签、assignee、状态、时间线；
- 是否有同仓库 PR cross-reference、是否已有现成 PR；
- 评论中是否有人明确表示要做或已贴分支/PR；
- 相关文件的 `AGENTS.md` 与贡献规范要点；
- 是否符合长期方向（例如 parser / tool calling / reasoning），以及预期难度与本地可验证性。

**人决定：**

- [ ] 确认目标 issue，确认当前无人认领/无现成 PR；
- [ ] 确认自己愿意投入并进入理解阶段。

#### Gate 1：问题理解与复现（认领前）

**AI 准备（只读）：**

- 用通俗语言拆解 issue：背景、现象、期望、验收标准；
- 相关代码地图（文件、函数、调用链，带 `file:line`）；
- 现有机制为什么不能满足该 issue；
- 初步根因假设，并标注哪些是事实、哪些是推断；
- 复现方式：失败测试、脚本或命令，以及实际输出（若环境暂不可用，如实说明并列出待验证项）；
- 术语表与备选方案概览（至少 2 个思路及取舍）；
- 写入 `claims/<issue>/understanding/` 的 00–04 草稿。

**人必须完成：**

- [ ] 阅读讲解并提问，AI 回答后记录到 `06-qa.md`；
- [ ] 用自己的话复述问题、现状、根因、期望，写入 `05-human-summary.md`；
- [ ] 确认理解验收清单（第 1 节 7 条）基本满足；
- [ ] 确认是否仍要认领。

**未经人确认理解，不进入认领与方案承诺。**

#### Gate 2：认领文案起草与人工逐字审核

**AI 准备：**

- 草稿保存到本地 `claims/<issue>/drafts/claim-comment-vN.en.md`（发布前不得直接上 GitHub）；
- 同时准备中文翻译与逐段对照，供人核对含义；
- 文案必须符合第 0、2 节：谦虚、商量式、不催促、不冲突；
- 若文案提到“我读了代码 / 我验证了”，必须真实由人知晓并可解释；否则改成“I've looked at...”须谨慎，最好不写未实际完成的动作；
- 若项目要求披露 AI 辅助，在此明确写出；
- 简单说明初步思路时，只写人已经理解并认可的内容。

**人工确认：**

- [ ] 逐字审核英文草稿；
- [ ] 核对中文翻译与原文一致；
- [ ] 确认受众（@ 的仅限相关人）、语气、事实、范围、时间承诺；
- [ ] 明确回复“可以发布”并记录到 `provenance.jsonl`。

#### Gate 3：发布认领评论

- 仅在人工逐字确认后执行；
- 发布前先把最终文本、SHA-256、时间、触发原因记录到本地；
- 发布后立即拉取 GitHub 当前正文、评论 ID、URL、创建/编辑时间，保存为 `comments/comment-<id>/vN-current.en.md`，并更新 `meta.json` 与 `provenance.jsonl`；
- 注意编码：正文文件统一 UTF-8 **无 BOM**；若已发出带 BOM 或异常字符，记录为已知瑕疵，是否编辑属新的对外发布，需人工确认。

### 阶段 B：冷静期与方案（等待期只读）

#### Gate 4：认领后 24 小时冷静期

- 从最终认领评论发布/最后编辑时间起算 24 小时；
- 等待期内**禁止**：建分支、改代码、提交、推送、开 PR、连续催促评论；
- **允许**：只读调研、整理 `understanding/` 笔记、准备方案草稿（不发布、不改代码）；
- 若出现有人表示正在做/已有 PR/维护者已有安排：立即停止推进并向人工报告；
- 提醒任务只可只读检查并汇报，需人工确认后创建，且本身不得做写操作。

#### Gate 5：满 24 小时后复查

**AI 只读检查并汇报：**

- issue 是否仍 open、无 assignee/未被安排；
- timeline 是否有同仓库 PR cross-reference 或 assign；
- 新评论、新反应、是否有人反对或表示正在做；
- label 变化。

**人工决定：**

- [ ] 无异议，确认接手；
- [ ] 有异议/有人已在做：放弃或改选；
- [ ] 不明确：继续等或先询问（文案另走审核）。

#### Gate 6：确认接手并告知 issue

- AI 准备简短确认评论草稿（见第 2 节），按第 0/2 节完成逐字审核；
- 人工同时确认范围、明确不做、测试计划、预计提交方式；
- 人工明确“可以发布”后才发布并归档。

#### Gate 7：方案理解与设计选择

**AI 准备：**

- 至少 2 个可行方案，对比：改动面、风险、兼容性、测试成本、与上游设计一致性；
- 明确推荐方案与理由；标注不确定项；
- 对人讲解调用链与数据流，必要时用小例子或伪代码；
- 设计测试矩阵：正常、边界、回退、非严格输入、截断/未闭合、回归。

**人必须完成：**

- [ ] 提问并听懂每个方案的取舍；
- [ ] 亲自选择方案；用自己的话写出选择理由到 `05-human-summary.md`；
- [ ] 审阅测试计划，确认哪些测试应在基线失败；
- [ ] 确认“明确不做”的范围。

#### Gate 8：编码授权与环境准备

- AI 说明需要的环境/依赖/命令，以及为什么需要；
- 人工确认后才安装依赖、创建虚拟环境或启动后台任务；
- 若依赖安装失败，如实报告错误，先诊断并给选项，不静默重试或扩大安装；
- 人工明确说“可以开始改本地代码”后才动代码。

### 阶段 C：人在场修复与验证

#### Gate 9：实现、测试与人工审查

**原则：先看到失败，再修复；小步改动，每步解释。**

**AI 职责：**

1. 在 base commit 先写/运行失败测试或复现命令，把实际输出交给人工看（人工确认确实复现）；
2. 按已确认方案做最小、一致的改动；遵守 `AGENTS.md` 与目录约定；
3. 每处关键改动解释理由、影响与回退；
4. 运行相关测试与 `pre-commit`；报告真实输出与失败；不得修改测试预期来伪造通过；
5. 把完整 diff、测试命令、输出、风险写入 `understanding/08-diff-walkthrough.md` 与 `07-test-plan-and-log.md`；
6. 清理自己产生的临时文件；不删除或覆盖用户未确认的改动。

**人工职责（必须由人完成）：**

- [ ] 逐行阅读并理解每个改动，能解释每一处；
- [ ] 在本地亲自运行关键测试并确认通过；
- [ ] 确认失败测试先失败后通过；
- [ ] 确认无无关改动、无重复实现、不是 busywork；
- [ ] 接受 AI 辅助披露内容；
- [ ] 明确“diff 可以提交”。

### 阶段 D：提交与 PR

#### Gate 10：commit

- AI 准备 commit message（标题/正文）、DCO `Signed-off-by`（`git commit -s`）、AI 辅助 trailer、staged 文件列表；
- 人工逐项确认后才执行 `git commit -s`；
- 只提交已确认文件；不夹带草稿、缓存、敏感信息；
- 若 commit 后发现问题，不擅自 amend/force-push，按新的变更流程重新确认。

#### Gate 11：push 与创建 PR

- 只推送到 fork（`origin`），绝不推 `upstream`；
- AI 准备分支名、PR 标题（`[Type][Scope]`）、PR 描述草稿并存本地；
- PR 描述必须包含：关联 issue（如 `Closes #<n>`）、改动摘要、范围与非目标、AI 辅助披露、人工审查声明、测试命令与真实结果、风险与回退、无重复 PR 说明；
- 遵守 PR 模板与 checklist；
- 全部文本按第 4 节审核清单逐字由人确认，人工明确“可以 push / 可以开 PR”后才执行；
- 创建后归档 PR 快照与中英文对照到 `claims/<issue>/pr/`。

### 阶段 E：review 迭代、复盘与社区回馈

#### Gate 12：Review 与后续修改

每次收到 review：

1. 只读拉取全部评论与 thread 状态，保存快照到 `claims/<issue>/reviews/round-<n>/`；
2. AI 解释 reviewer 的意图、事实依据与潜在分歧，标注不确定；
3. 人先理解并用自己的话复述 review 要点，决定接受/讨论/不采纳；
4. AI 起草回复（遵循第 0/2 节语气）或修改方案，交人逐字审核；
5. 人工明确确认后才回复、改代码、提交、推送；
6. 任何代码修改重新走 Gate 9（含测试与人工审查）与 Gate 10–11；
7. 不擅自 resolve conversation、不擅自 force-push、不删除他人评论；
8. 有分歧按第 0 节分歧处理流程；遇到情绪化或冲突苗头，暂停并由人决定是否回应/退出。

#### Gate 13：合并/关闭后复盘

- 记录最终结果（merged/closed/abandoned）与原因；
- 复盘：哪些理解一开始有偏差、哪些 AI 输出需要人工核对、测试是否充分、review 中学到什么；
- 更新 `claims/<issue>/README.md` 与 `provenance.jsonl`；
- 整理可复用到下一次的经验（术语、代码地图、流程改进）。

#### Gate 14：Review 他人 PR 的启动确认（衔接模块三）

- 本 Gate 是进入**模块三「审核他人 PR 与建议（RV-0–RV-11）」**（第 10 节）的入口确认：确认已阅读第 10 节，并同意按 RV 流程执行——先独立阅读 diff 与关联 issue 并写下自己的理解，再看 AI 辅助；评论草稿谦虚、具体、对事不对人，逐字经人审核后再发；不抢 reviewer 工作、不重复刷评论、不站队；
- 完整步骤、归档与台账以第 10 节为准；Gate 14 的确认与 RV-0 的确认可以是同一次人工确认，但内容必须实际完成并记录。

---

## 4. 发布前审核清单（每次公开文字发布前必过）

- [ ] **红线语气**：谦虚、克制、尊重？无命令、催促、对抗、讽刺、情绪化？
- [ ] **受众**：@ 对象准确且必要？没有 @ 无关人员？
- [ ] **事实**：读过的代码/跑过的测试/验证结果真实？未虚构？
- [ ] **依据**：关键结论有链接、`file:line` 或命令输出？区分事实与推断？
- [ ] **范围**：只说已确认的范围与承诺？没有过度承诺时间或结果？
- [ ] **AI 披露**：需要披露的地方已如实披露？
- [ ] **链接与格式**：issue/PR 链接正确？markdown 正常？无敏感信息/本地路径/密钥？
- [ ] **人工审核**：最终文本已逐字由人审核，且人明确说“可以发布”？
- [ ] **归档**：发布前草稿已落盘并记录哈希；发布后立即归档上游版本与翻译？

---

## 5. 结构化归档规范

所有与贡献相关的材料保存在本目录（`vllm开源贡献之路/`）下，不依赖聊天记录或 GitHub 页面：

```text
claims/
├── README.md
└── <issue-number>/
    ├── README.md                     # 认领摘要、Gate 状态、索引、待办
    ├── provenance.jsonl              # 追加式事件日志，只增不改
    ├── upstream/
    │   ├── issue.json                # 首轮快照（保留）
    │   ├── comments.json
    │   ├── timeline.json
    │   └── snapshots/<utc-timestamp>/   # 后续复查的独立快照，不覆盖旧快照
    ├── comments/
    │   └── comment-<comment-id>/
    │       ├── meta.json
    │       ├── v1...en.md / .zh.md / .bilingual.md
    │       ├── v2-current.en.md / .zh.md / .bilingual.md
    │       └── diff-v1-v2.diff
    ├── drafts/                       # 发布前草稿（逐字审核用）
    │   ├── claim-comment-vN.en.md
    │   └── claim-comment-vN.zh.md
    ├── understanding/                # 理解链路（Gate 1/7/9 产物）
    │   ├── 00-issue-brief.md
    │   ├── 01-reproduction.md
    │   ├── 02-code-map.md
    │   ├── 03-root-cause.md
    │   ├── 04-design-options.md
    │   ├── 05-human-summary.md       # 人用自己的话复述（理解验收）
    │   ├── 06-qa.md
    │   ├── 07-test-plan-and-log.md
    │   └── 08-diff-walkthrough.md
    ├── pr/
    │   ├── pr-<number>.json
    │   └── description.en.md / .zh.md / .bilingual.md
    └── reviews/
        └── round-<n>/
            ├── threads.json
            ├── reply-vN.en.md / .zh.md / .bilingual.md
            └── decision-notes.md
reviews/                                  # 模块三：审核他人 PR 的独立归档
└── pr-<number>/
    ├── provenance.jsonl
    ├── 00-understanding.md               # 人先独立理解后的复述与初步疑点
    ├── snapshot/
    │   ├── pr.json
    │   ├── files.json
    │   └── comments.json
    ├── drafts/
    │   └── review-vN.en.md / .zh.md / .bilingual.md
    └── rounds/
        └── round-<n>/
            ├── comments.json
            ├── reply-vN.en.md / .zh.md
            └── decision-notes.md
```

归档规则：

1. **先落盘、后发布**；发布前保存草稿及 SHA-256，发布后立即归档 API 原文；
2. **永不覆盖旧版本**：每次编辑/复查另存新版本或带时间戳的快照；
3. **重建内容必须标注** `reconstructed`，并说明来源不是 API 原始版本；
4. 中文翻译与英文原文分开保存并逐段对照；中文不是发布内容，必须明确区分；
5. 不可见字符（如 BOM）原样保留并记录，是否修改需人工确认；
6. `provenance.jsonl` 每行一条 JSON，字段包含事件、时间（UTC/本地）、操作者、内容文件、SHA-256、是否经人工确认、备注；
7. 归档脚本只读 GitHub；任何外部写操作必须走人工审核 Gate。

模板位于根目录 `templates/`。

---

## 6. 确认记录表（Gate 台账）

| Gate | 动作 | 确认状态 | 确认时间 | 备注 |
|---|---|---|---|---|
| 0 | 选题 #74917 与去重检查 | 已确认（2026-12-22） | 2026-12-22 | 人工确认进入认领流程 |
| 1 | 问题理解与复现（Gate 1 新标准） | 待补 | | 等待期内可做只读理解笔记，需人工确认启动 |
| 2 | 认领评论人工逐字审核 | 事后追认 | 2026-12-22 | 评论在流程 v1 完成前已发布；人工追认已编辑版为正式认领评论 |
| 3 | 发布认领评论并归档 | 已确认 | 2026-12-22 21:31:09 +08:00 | 计时起点；评论已归档至 `claims/74917/` |
| 4 | 24h 冷静期（不开发、不写仓库） | 进行中 | 至 2026-12-23 21:31:09 +08:00 | 提醒任务 `aut_29df483df001oqG0w2NQGtlPI4` 只读检查 |
| 5 | 24h 后复查 | 待定 | 预计 2026-12-23 21:31 +08:00 | 结果汇报后等人工确认 |
| 6 | 确认接手并告知 issue | 待定 | | 文案需逐字审核 |
| 7 | 方案理解与设计选择 | 待定 | | 需完成 `understanding/` 并人工复述 |
| 8 | 编码授权与环境准备 | 待定 | | `.venv` 安装曾失败，需先诊断并确认 |
| 9 | 实现、测试、人工逐行审查 | 待定 | | 先看失败测试，人亲自跑测试 |
| 10 | commit（DCO + AI trailer） | 待定 | | 人工确认 message 与 staged 文件 |
| 11 | push 与 PR | 待定 | | 人工逐字审核 PR 标题/描述 |
| 12 | review 回复与迭代 | 待定 | | 每轮回复与代码修改均重新确认 |
| 13 | 合并/关闭后复盘 | 待定 | | |
| 14 | Review 他人 PR 的启动确认 | 持续 | | 衔接模块三（第 10 节 RV-0–RV-11），逐字审核 |

每次人工确认时，在备注或 `claims/<issue>/provenance.jsonl` 记录：**确认人、时间、确认的具体文本/哈希、人工用自己的话确认的要点**。

---

## 7. 当前 #74917 状态与待人工确认事项

- 目标：`#74917 [Feature]: Stream array-typed tool arguments element by element in the parser engine`
- 认领评论：https://github.com/vllm-project/vllm/issues/74917#issuecomment-7952768760
  - 创建 `2026-12-22T13:30:00Z`，最后编辑 `2026-12-22T13:31:09Z`
  - 已归档：`claims/74917/comments/comment-7952768760/`
- 冷静期截止/复查时间：`2026-12-23 21:31:09 +08:00`（只读检查，之后等人工确认）
- 已知待处理：
  1. 评论正文开头有 BOM（`U+FEFF`），是否编辑去除需人工确认（属于新的对外发布）；
  2. `.venv` 安装曾失败，等待期内不处理，后续需人工确认后诊断；
  3. #74917 的 `understanding/` 尚未创建；等待期内可只读补 Gate 1 理解笔记，但需人工确认后才开始；
  4. 流程文档 v2.1 已按“人主导 + 100% 覆盖 + 社区语言红线 + 发布必审”更新，并新增第 9 节 PR 完整流程（PR-0–PR-13）；等待人工审阅确认。
- 等待期红线：不建分支、不改 vLLM 仓库代码、不 commit/push、不开 PR、不追加催促评论；任何 GitHub 写操作都需人工逐字审核并明确同意。

---

## 8. 模板与工具

- 认领评论模板：`templates/claim-comment.en.md`
- 接手确认模板：`templates/claim-confirm.en.md`
- PR 描述模板：`templates/pr-description.md`
- PR 自查清单模板：`templates/pr-self-review-checklist.md`
- Review 回复模板（回复对自己 PR 的 review）：`templates/review-reply.en.md`
- Review 轮次记录模板（自己的 PR）：`templates/review-round-notes.md`
- 审核他人 PR 的评论模板：`templates/pr-review-comment.en.md`
- 理解笔记模板：`templates/understanding/00-issue-brief.md` 至 `08-diff-walkthrough.md`
- 认领归档脚本：`scripts/archive_claim_snapshot.py <issue> <comment_id>`
- 版本差异脚本：`scripts/build_claim_diff.py <issue> <comment_id>`

---

## 9. 模块二：自己的 PR 完整流程（PR-0–PR-13）

> 适用：任何要向上游提交的 PR，包括 bug fix、feature、docs、测试、refactor 与 follow-up，以及不经过 issue 认领直接提交的 PR。本模块是「自己的 PR 提交」的完整流程（5 个阶段、PR-0–PR-13）；只涉及 issue 认领的流程见第 3 节（模块一），审核他人 PR 见第 10 节（模块三）。
>
> 若同时走第 3 节的 issue 认领路径：PR-2 与 Gate 8、PR-3/4/5 与 Gate 9、PR-6 与 Gate 10、PR-7/8 与 Gate 11、PR-9/10/11 与 Gate 12、PR-13 与 Gate 13 对应重叠——不重复确认，但每项确认内容必须实际完成并记录。
>
> 每个 PR Gate 都包含：**AI 准备 → 人理解/决定 → 人工明确确认 → 执行 → 归档记录**。未确认则停在原地。
>
> 铁的纪律：只推送到 fork（`origin`），绝不推 `upstream`；所有对外文字（PR 标题/描述、review 回复、issue 评论）发布前必须人工逐字审核并明确说“可以发布”；不擅自 force-push、merge、关闭 PR、resolve conversation 或请求他人 review；不催促、不施压、不争论输赢。
>
> 归档：与 issue 关联的 PR 归档到 `claims/<issue>/pr/` 与 `claims/<issue>/reviews/round-<n>/`（见第 5 节）；不经过 issue 认领的 PR 可用 `claims/pr-<topic>/` 归档（应用只索引数字目录，这类目录需人工查阅）。

### PR 阶段 P：启动与去重（先确认值得开 PR，再投入实现）

#### PR-0：PR 类型判断与重复性检查

**AI 准备（只读）：**

- 明确 PR 类型（bug fix / feature / docs / tests / refactor / follow-up）与目标分支（通常为 `upstream/main`）；
- 搜索同仓库 open/closed PR、issue cross-reference、相关分支与 commit，确认没有重复或已被他人接手的 PR；
- 阅读仓库贡献规范：`CONTRIBUTING.md`、`AGENTS.md`（如存在）、PR 模板、DCO/Sign-off 要求、PR/commit 标题格式、测试与 lint 命令；
- 核对 fork 与 upstream 的同步状态、本地工作区是否干净、是否有未确认的改动；
- 判断是否需要先开 issue 或 design discussion（例如较大的 feature、行为变更、公共 API 变更）。

**人决定（必须由人完成）：**

- [ ] 确认 PR 类型、目标分支与关联 issue（有则用 `Closes #<n>`；没有则确认先讨论或说明原因）；
- [ ] 确认没有重复 PR/分支，且当前无人正在做同一件事；
- [ ] 确认已阅读并接受仓库贡献规范与 DCO 要求。

**执行与归档：**

- 准备或创建 `claims/<issue>/pr/` 归档目录；
- 在 `provenance.jsonl` 记录本次只读检查的时间、去重结果、目标 base commit 与仓库 HEAD。

#### PR-1：范围、验收标准与风险确认

**AI 准备：**

- 用通俗语言写清：要解决什么问题、为什么现在要改、期望行为与验收标准；
- 明确本 PR「做什么 / 不做什么（non-goals）」，防止范围膨胀；
- 列出受影响模块、公共接口、兼容性与回退路径、可能的风险；
- 若改动较大：给出至少 2 个方案对比及取舍，并准备测试矩阵（正常、边界、回退、回归）。

**人必须完成：**

- [ ] 能用自己的话复述问题、目标、非目标与验收标准（写入 `understanding/05-human-summary.md` 或 PR 笔记）；
- [ ] 亲自选择方案（如有备选），确认测试计划与回退路径；
- [ ] 明确回复「可以进入分支与实现准备」。

### PR 阶段 Q：分支、实现与本地验证

#### PR-2：分支与环境准备

**AI 准备（只读说明）：**

- 目标 base commit 与 upstream 同步状态、拟用分支名（如 `fix/<scope>-<topic>`、`feat/<scope>-<topic>`，以仓库规范为准）；
- 所需的依赖、虚拟环境、命令与原因；
- 从最新 upstream 目标分支切出，不改写已有共享分支。

**人工确认：**

- [ ] 确认分支名、base commit 与本地工作区干净；
- [ ] 确认环境/依赖变更与将执行的命令；
- [ ] 明确「可以创建分支并开始准备」。

**执行要求：** 人工确认后才创建/切换分支、同步 upstream、安装依赖、创建虚拟环境或启动后台任务；安装失败如实报告并给选项，不静默重试或扩大安装。

#### PR-3：测试先行与复现

**AI 准备：**

- 在修改实现前，先编写/运行会失败的测试或最小复现命令；
- 保存基线输出：commit、命令、完整实际输出（环境受限无法复现时如实标注「未验证」并列出待验证项，不假装看过失败输出）；
- 把基线结果写入 `understanding/07-test-plan-and-log.md`。

**人工确认：**

- [ ] 人工查看基线输出，确认测试确实先失败或问题确实复现；
- [ ] 确认哪些测试/行为是本 PR 的验收标准。

#### PR-4：实现与人工逐行审查

**AI 职责：**

1. 按已确认方案做最小、一致的改动，遵守仓库目录结构与 `AGENTS.md`；
2. 不夹带无关重构、格式化或调试输出；不覆盖用户未确认的改动；清理自己产生的临时文件；
3. 每处关键改动解释理由、影响与回退；
4. 发现方案需要调整时停下来重新确认，不自行扩大范围。

**人工职责（必须由人完成）：**

- [ ] 逐行阅读并理解每个改动，能解释每一处；
- [ ] 确认无无关改动、无重复实现、无越过确认范围的行为；
- [ ] 明确「实现可以进入本地验证」。

#### PR-5：本地验证与 diff 冻结

**AI 准备：**

- 运行相关测试、回归测试、lint / type check / pre-commit（按仓库要求）；
- 报告真实输出与失败；不通过修改测试预期、跳过检查或删除测试来伪造通过；
- 完成 `understanding/07-test-plan-and-log.md` 与 `understanding/08-diff-walkthrough.md`：最终 diff、命令、真实输出、风险与回退方案；
- 检查 diff：无敏感信息、本地路径、密钥、调试残留或无关文件。

**人工确认：**

- [ ] 在本地亲自运行关键测试并确认通过；
- [ ] 确认失败测试先失败后通过；
- [ ] 审阅最终 diff 与风险/回退说明；
- [ ] 明确「diff 已冻结，可以提交」。

### PR 阶段 R：提交与创建 PR

#### PR-6：commit 审核

- AI 准备 commit message（标题/正文，说明 what & why，遵循仓库格式）、DCO `Signed-off-by`（`git commit -s`）、AI 辅助 trailer、staged 文件清单；
- 人工逐项确认后才执行 `git commit -s`；
- 只提交已确认文件；不夹带草稿、缓存、敏感信息；
- 若 commit 后发现问题，不擅自 amend/force-push 已确认或已推送的 commit，按新的增量流程重新确认。

#### PR-7：PR 标题与描述逐字审核

- AI 按模板准备英文 PR 标题（以仓库规范为准，如 `[Type][Scope]`）与完整描述草稿，保存到 `claims/<issue>/pr/description.en.md`，同时准备中文翻译与逐段对照供人核对；
- 描述必须包含：关联 issue（`Closes #<n>`，没有则说明原因）、Summary / Changes / Non-goals、Tests（人工实际运行的命令与真实结果）、AI 辅助披露、人工审查声明、风险与回退、Notes for reviewers、无重复 PR 说明；
- 按第 4 节发布前审核清单逐字审核：语气谦虚克制、事实真实、无本地路径/敏感信息、Markdown 与链接正确；
- 人工明确回复「可以 push / 可以开 PR」，并记录到 `provenance.jsonl`。

#### PR-8：push fork、创建 PR 与归档

- 只推送到 fork（`origin`），绝不推 `upstream`；不 force-push 未经确认的内容；
- 创建前确认分支、base/head 分支、是否 draft、label / reviewer 是否符合仓库约定；创建后不擅自转为 ready、关闭或改写 PR 标题/描述；
- 仅在人工逐字确认后执行 `git push` 与创建 PR；
- 发布后立即拉取并归档：PR 快照 `pr-<number>.json`、描述中英文与对照、PR 编号/URL/创建时间、HEAD SHA 与初始 CI 状态，写入 `claims/<issue>/pr/` 与 `provenance.jsonl`；
- 如实汇报创建后与草稿的任何差异。

### PR 阶段 S：CI 与 review 迭代

#### PR-9：CI、机器人与合并冲突处理

- 只读拉取 CI / 机器人输出与失败日志，逐条解释失败根因、是否与本 PR 相关、需要改什么；
- 不通过跳过检查、删除测试、放宽断言或修改无关文件来「变绿」；若怀疑是 flaky 或环境问题，给出证据并由人决定；
- 修复改动按 PR-4 / PR-5 / PR-6 的增量流程重新确认，并更新 PR 描述中的测试结果（更新描述同样属于对外发布，需人工确认）；
- 合并冲突只读分析原因；rebase / merge 方案由人选择后再执行，不擅自 force-push；推送前人工确认。

#### PR-10：Review 轮次：理解、复述与决策

1. 每轮收到 review：只读拉取全部评论、thread 状态与关联代码，保存到 `claims/<issue>/reviews/round-<n>/threads.json`；
2. AI 解释 reviewer 的意图、依据与潜在分歧，标注确定与不确定；
3. 人先独立阅读并用自己的话复述 review 要点，记录到 `decision-notes.md`（可用 `templates/review-round-notes.md`），再决定接受 / 讨论 / 不采纳及理由；
4. 回复草稿遵循第 0、2 节语气，逐字经人审核后才可发布；
5. 不擅自 resolve conversation、不删除或编辑他人评论、不 @ 无关人员、不重复刷评论；
6. 有分歧按红线 1 处理：先复述、请教、尊重维护者决定；出现情绪或冲突苗头时立即暂停公开回复，由人决定是否回应或退出。

#### PR-11：修改后的再提交与重新请求 review

- 每轮修改重新走 PR-4 / PR-5 / PR-6，形成清晰的小 commit 或按维护者要求整理提交历史；推送前人工确认；
- 给 reviewer 的更新说明简洁具体：改了什么、对应哪条意见、如何验证、还有哪些不确定；
- 不催促、不刷评论、不重复 @；只有人工确认后才 re-request review；
- 合理间隔后如确需跟进，仅使用一次温和的 bump（第 2 节），仍需要人工逐字审核；
- 每轮更新 `provenance.jsonl`、PR 描述与测试结果，保持归档与 GitHub 实际状态一致。

### PR 阶段 T：合并、关闭与复盘

#### PR-12：合并前最终确认

- 逐项核对：所有 review 意见已回复或已解决；CI 全绿；无新增冲突；PR 描述与实际改动一致；无未确认文件或敏感信息；
- 合并操作由维护者执行；贡献者不擅自 merge、close 或 force-push；
- 维护者要求的 rebase / squash / 重命名等操作属于新的变更，需先解释影响并经人工确认后执行；
- 若 PR 被关闭或不再推进：先理解原因，礼貌致谢，不争辩、不催促；由人决定是否重新提交或放弃。

#### PR-13：合并/关闭后验证与复盘

- 记录最终结果（merged / closed / abandoned）、合并 commit 或关闭原因与链接，更新 `claims/<issue>/README.md` 与 `provenance.jsonl`；
- 合并后在可行范围内验证主分支相关测试/行为（或跟进 CI 结果）；发现回归立即评估并报告，不擅自 revert；
- 复盘：哪些理解一开始有偏差、哪些 AI 输出需要人工核对、测试是否充分、review 中学到了什么、流程如何改进；
- 后续 follow-up issue / PR 另起流程（回到 PR-0），不把未确认的后续改动夹带进已合并的 PR。

### PR 确认记录表（PR 台账）

| PR Gate | 动作 | 确认状态 | 确认时间 | 备注 |
|---|---|---|---|---|
| PR-0 | PR 类型判断与重复性检查 | 待确认 | | |
| PR-1 | 范围、验收标准与风险确认 | 待确认 | | |
| PR-2 | 分支与环境准备 | 待确认 | | |
| PR-3 | 测试先行与复现 | 待确认 | | |
| PR-4 | 实现与人工逐行审查 | 待确认 | | |
| PR-5 | 本地验证与 diff 冻结 | 待确认 | | |
| PR-6 | commit 审核（DCO + AI trailer） | 待确认 | | |
| PR-7 | PR 标题与描述逐字审核 | 待确认 | | |
| PR-8 | push fork、创建 PR 与归档 | 待确认 | | |
| PR-9 | CI、机器人与合并冲突处理 | 待确认 | | |
| PR-10 | Review 轮次理解、复述与决策 | 待确认 | | |
| PR-11 | 修改后再提交与重新请求 review | 待确认 | | |
| PR-12 | 合并前最终确认 | 待确认 | | |
| PR-13 | 合并/关闭后验证与复盘 | 待确认 | | |

每次人工确认 PR Gate 时，记录：**确认人、时间、确认的具体文本/哈希、人工用自己的话确认的要点**；在本应用内确认只写入应用自己的 `data/console.db`（PR 台账），不回写档案或 GitHub。

---

## 10. 模块三：审核他人 PR 与建议（RV-0–RV-11）

> 适用：以贡献者 / reviewer 身份阅读他人的 PR，给出具体、可操作、对事不对人的建议；也是长期贡献与 Committer 路径的核心训练。本模块与模块二（自己的 PR）相互独立，可单独使用，也可并行。
>
> 每个 RV Gate 都包含：**AI 准备 → 人理解/决定 → 人工明确确认 → 执行 → 归档记录**。未确认则停在原地。
>
> 铁的纪律：**先独立读代码，再写判断**；只评论自己确实理解并有依据的部分；不确定就写成问题，而不是结论；不替维护者做决定、不抢其他 reviewer 的工作、不重复刷评论、不站队、不索要身份或权限；所有评论发布前必须人工逐字审核并明确说“可以发布”；出现情绪或冲突苗头立即暂停公开回复，由人决定是否继续。
>
> 归档：审核记录保存到 `reviews/pr-<number>/`（见第 5 节）；若该 PR 来自你正在跟进的 issue，也可在 `claims/<issue>/` 中交叉引用。

### RV 阶段 A：发现与选题（先确认值得审、适合自己审）

#### RV-0：选择要 review 的 PR 与去重检查

**AI 准备（只读）：**

- PR 标题、描述、状态（open / draft）、作者、关联 issue、目标分支、改动文件与规模；
- CI 状态、mergeable 状态、已有 review 与评论：是否已有维护者或其他 reviewer 深度参与，是否已有人指出相同问题；
- 是否存在利益冲突：自己参与过该 issue/PR、与作者有未解决分歧、或正在做竞争性实现；
- 是否与自己的领域匹配（例如 parser / tool calling / reasoning / 文档），能否给出具体、可验证的帮助。

**人决定（必须由人完成）：**

- [ ] 确认这个 PR 值得且适合自己 review（能给出具体帮助，而不是刷存在感）；
- [ ] 确认没有利益冲突，不抢他人正在进行的 review；
- [ ] 确认遵守「先独立读代码、再看 AI 辅助」的顺序。

**执行与归档：** 建立 `reviews/pr-<number>/`，在 `provenance.jsonl` 记录 PR 链接、目标 commit SHA、去重检查结果与选择理由。

#### RV-1：先独立理解 PR 与 issue

**人先完成（不可跳过）：**

- [ ] 独立阅读 PR 描述、关联 issue 与 diff，用自己的话写下：这个 PR 要解决什么问题？核心改动是什么？期望行为与验收标准是什么？
- [ ] 写下自己第一印象的疑点、边界情况与想验证的行为，保存到 `reviews/pr-<number>/00-understanding.md`。

**AI 随后辅助：**

- 提供 diff 概览、相关代码调用链、测试变更清单与贡献规范要点（带 `file:line`）；
- 帮助核对人写下的理解与疑点，标出「被纠正 / 被补充」之处；不得代替人先下结论；
- reviewer 的最终观点必须来自人真正理解的内容。

### RV 阶段 B：深度审查（代码、测试、规范与结论）

#### RV-2：代码路径与正确性审查

**AI 准备：**

- 逐文件核对 diff 的调用链与数据流、边界条件、错误处理、并发/流式/截断/空值、向后兼容与公共 API 影响；
- 每条发现附 `file:line` 或代码片段，并区分事实 / 推断 / 不确定；
- 主动寻找反例或现有测试未覆盖的场景，同时记录写得好的地方。

**人复核：**

- [ ] 亲自阅读关键 diff 与调用链，确认每条发现是否真实成立；
- [ ] 删除或降级自己不确定、无法验证的「发现」；
- [ ] 把确认后的发现按性质分类：blocking（必须改）/ non-blocking（建议）/ question（提问）/ praise（值得肯定）。

#### RV-3：测试覆盖与本地验证

**AI 准备：**

- 检查新增/修改测试是否覆盖正常、边界、回退与回归场景，是否真的能捕获所声称的 bug；
- 如需本地验证：说明需要拉取的分支/commit、依赖与命令，以及为什么需要；在真正运行前不得声称「已运行 / 已验证」。

**人决定：**

- [ ] 确认测试覆盖是否充分，或指出缺少哪些关键用例；
- [ ] 确认是否需要以及授权在本地只读拉取该 PR 分支并运行相关测试（命令与依赖需先经人工确认）；
- [ ] 如本地运行：记录真实命令与输出；如未运行：明确标注「仅静态审查，未运行测试」，不猜测测试结果。

#### RV-4：规范、风险与贡献者体验

**AI 准备：**

- 检查 DCO/Sign-off、commit 质量、PR 描述完整性、AI 辅助披露、测试记录、是否夹带无关改动；
- 检查性能 / 安全 / 隐私风险、文档与注释是否同步；
- 识别值得肯定之处（清晰的测试、良好的边界处理、克制的改动范围等）。

**人复核：**

- [ ] 确认意见对事不对人，不把个人风格偏好当作 blocking；
- [ ] 确认每条建议都给出具体理由、影响与可操作选项，而不是命令式要求；
- [ ] 区分「必须改」与「可以以后再改」，并决定哪些内容值得写进评论。

#### RV-5：审查结论与人工复核

**AI 准备：**

- 汇总全部发现与证据，草拟结论建议（approve / request changes / comment；仅在人有权限时，否则作为评论建议）；
- 列出建议**不**写入评论的条目及原因（不确定、可能误导、超出自己理解范围、与 PR 无关的风格偏好）。

**人决定：**

- [ ] 逐条复核发现的事实准确性，确认没有替维护者做决定；
- [ ] 确认最终结论、优先级与最关键的 1–3 条意见；
- [ ] 确认没有超出自己理解范围的断言。

### RV 阶段 C：起草与发布 review 建议

#### RV-6：Review 评论草稿与逐字审核

**AI 准备：**

- 使用 `templates/pr-review-comment.en.md` 起草英文评论，保存到 `reviews/pr-<number>/drafts/review-vN.en.md`，并附中文翻译与逐段对照供人核对；
- 评论结构：先感谢与肯定 → 按文件/行号引用具体代码 → 说明观察到的事实、影响与依据 → 给出可操作建议或提问；blocking 与 nit 明确区分；
- 疑问用提问句（如 “I may be missing context, but would it make sense to ...?”），不代替维护者做决定、不 @ 无关人员、不催促。

**人工确认：**

- [ ] 逐字审核英文草稿，并核对中文翻译与原文含义一致；
- [ ] 核对每条代码引用与事实真实，语气谦虚克制、留有余地；
- [ ] 确认不重复已有评论、不在多个位置重复同一意见、不替维护者做决定；
- [ ] 明确回复「可以发布」并记录到 `provenance.jsonl`。

#### RV-7：发布 Review 建议并归档

- 仅在人工明确确认后，将评论发布到对应的文件/行或 thread；
- 发布后立即拉取并归档：PR 快照（`snapshot/pr.json`、`files.json`、`comments.json`）、评论 ID/URL/时间/正文与 SHA-256，写入 `reviews/pr-<number>/` 与 `provenance.jsonl`；
- 不擅自 resolve conversation、不编辑或删除他人评论、不站队、不替维护者批准或合并；
- 若评论发错位置或出现笔误：记录为已知瑕疵，由人决定是否补充说明或编辑（属于新的对外发布，需重新审核）。

### RV 阶段 D：跟进讨论与复审

#### RV-8：回复、分歧与作者互动

1. 作者或维护者回复后，只读拉取全部评论与 thread 状态，保存到 `reviews/pr-<number>/rounds/round-<n>/comments.json`；
2. AI 帮助理解对方的观点与依据，标注分歧属于事实、理解差异还是风格偏好；
3. 人先复述对方观点，再决定澄清、接受、收回建议或保留意见，并记录到 `decision-notes.md`；
4. 回复草稿遵循第 0、2 节语气，逐字人工审核后才可发布；
5. 不争输赢、不情绪化、不催促；若维护者或作者坚持其方案，尊重并配合；若自己判断有误，简洁、诚恳地承认并撤回建议；
6. 出现人身或情绪化内容时，不回应情绪、只回应事实；必要时暂停公开回复，由人决定是否继续或退出。

#### RV-9：增量复审与更新结论

- 作者推送新 commit 后只读拉取增量 diff，逐条核对：之前的意见是否已解决？是否引入新问题？测试是否同步更新？
- 必要时经人确认后在本地复跑相关测试，并记录真实命令与输出；
- 人确认是否更新结论（approve / 保持 / 追加 comment）以及回复文案，逐字审核后发布；
- 每轮更新 `reviews/pr-<number>/` 归档与 `provenance.jsonl`；
- 不把「approve」当人情，也不把「request changes」当胜负；结论只基于事实与 PR 是否达到可合并标准。

### RV 阶段 E：收尾、学习与 Committer 路径

#### RV-10：PR 合并/关闭后复盘

- 记录最终结果（merged / closed / abandoned）、自己的建议被采纳 / 未被采纳的情况与原因；
- 复盘：哪些判断准确、哪些是误报或漏看、对领域（如 parser / tool calling）有什么新认识、与维护者/作者沟通有什么收获；
- 更新 `reviews/pr-<number>/` 与个人领域笔记；不公开抱怨维护者决定或他人代码质量。

#### RV-11：持续贡献与维护者信任

- 规律参与 triage、问题复现、review、测试与文档改进，质量优先而非数量；不刷评论、不刷存在感；
- 遵守维护者流程与 vLLM 社区规范（如 committer 提名标准）：先有长期稳定的高质量贡献与 review，再谈身份；
- 不公开索要身份、权限或头衔；保持谦虚：先理解再判断，尊重维护者最终决定；
- 是否接受提名、是否继续投入由人自己决定，AI 不替人做职业决定。

### RV 确认记录表（RV 台账）

| RV Gate | 动作 | 确认状态 | 确认时间 | 备注 |
|---|---|---|---|---|
| RV-0 | 选择要 review 的 PR 与去重检查 | 待确认 | | |
| RV-1 | 先独立理解 PR 与 issue | 待确认 | | |
| RV-2 | 代码路径与正确性审查 | 待确认 | | |
| RV-3 | 测试覆盖与本地验证 | 待确认 | | |
| RV-4 | 规范、风险与贡献者体验 | 待确认 | | |
| RV-5 | 审查结论与人工复核 | 待确认 | | |
| RV-6 | Review 评论草稿与逐字审核 | 待确认 | | |
| RV-7 | 发布 review 建议并归档 | 待确认 | | |
| RV-8 | 回复、分歧与作者互动 | 待确认 | | |
| RV-9 | 增量复审与更新结论 | 待确认 | | |
| RV-10 | PR 合并/关闭后复盘 | 待确认 | | |
| RV-11 | 持续贡献与维护者信任 | 待确认 | | |

每次人工确认 RV Gate 时，记录：**确认人、时间、确认的具体文本/哈希、人工用自己的话确认的要点**；在本应用内确认只写入应用自己的 `data/console.db`（RV 台账，按 PR 标识归档），不回写档案或 GitHub。
