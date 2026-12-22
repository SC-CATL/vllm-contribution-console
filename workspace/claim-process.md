# Issue 认领、理解与贡献流程（人主导 · AI 辅助 · 人工确认版）

> 版本：v2.0（2026-12-22）  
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

## 3. 标准流程（Gate 0–14）

每个 Gate 都包含：**AI 准备 → 人理解/决定 → 人工明确确认 → 执行 → 归档记录**。未确认则停在原地。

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

#### Gate 14：Review 他人 PR（长期贡献与 Committer 路径）

- 先独立阅读 diff 与关联 issue，写下自己的理解，再看 AI 解读；
- AI 帮助核对代码路径、测试覆盖、潜在回归与贡献规范；
- 评论草稿必须谦虚、具体、对事不对人（“I may be missing context, but...”），逐字经人审核后再发；
- 不抢 reviewer 工作、不重复刷评论、不站队；有分歧以维护者意见为准；
- 归档自己的 review 记录，积累领域判断力。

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
| 14 | Review 他人 PR | 持续 | | 单独流程，逐字审核 |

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
  4. 流程文档 v2.0 已按“人主导 + 100% 覆盖 + 社区语言红线 + 发布必审”更新，等待人工审阅确认。
- 等待期红线：不建分支、不改 vLLM 仓库代码、不 commit/push、不开 PR、不追加催促评论；任何 GitHub 写操作都需人工逐字审核并明确同意。

---

## 8. 模板与工具

- 认领评论模板：`templates/claim-comment.en.md`
- 接手确认模板：`templates/claim-confirm.en.md`
- PR 描述模板：`templates/pr-description.md`
- Review 回复模板：`templates/review-reply.en.md`
- 理解笔记模板：`templates/understanding/00-issue-brief.md` 至 `08-diff-walkthrough.md`
- 认领归档脚本：`scripts/archive_claim_snapshot.py <issue> <comment_id>`
- 版本差异脚本：`scripts/build_claim_diff.py <issue> <comment_id>`
