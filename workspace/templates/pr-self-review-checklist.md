# PR 提交前自查清单（PR-5 / PR-6 / PR-7）

> 用途：push 与创建 PR 之前的最后一道自查。逐项确认后才进入 PR-7 逐字审核；任何一项不满足都先停下来处理。

## 去重与范围（PR-0 / PR-1）

- [ ] 已搜索 open/closed PR 与相关 issue，确认没有重复 PR 或已被他人接手
- [ ] PR 关联 issue（`Closes #<n>`）或已说明为何没有 issue
- [ ] 范围与非目标已写清，没有夹带无关改动

## 分支与本地验证（PR-2 / PR-3 / PR-5）

- [ ] 分支从最新目标分支切出，工作区只包含本 PR 改动
- [ ] 先看到失败测试/复现输出，再完成修复
- [ ] 相关测试、回归测试、lint / type check / pre-commit 已真实运行并通过
- [ ] 关键测试已由人亲自运行，测试输出已记录到 `understanding/07-test-plan-and-log.md`
- [ ] diff 已逐行审阅，无调试残留、无注释掉的代码、无测试跳过

## 安全与规范（PR-5 / PR-6）

- [ ] diff 中无本地路径、用户名、令牌、密钥、邮箱、手机号等敏感信息
- [ ] commit message 说明 what & why，使用 `git commit -s`（Signed-off-by）
- [ ] AI 辅助已如实披露，Co-authored-by / trailer 已确认
- [ ] 只 staged 了已确认的文件，没有草稿、缓存、构建产物

## PR 文本（PR-7）

- [ ] 标题符合仓库格式（如 `[Type][Scope]`）
- [ ] 描述包含 Summary / Changes / Non-goals / Tests / AI disclosure / Notes for reviewers
- [ ] Tests 中写的是实际运行过的命令与真实结果
- [ ] 语气谦虚、克制、无催促与对抗表达
- [ ] 中英文对照已核对，链接与 Markdown 格式正确

## 人工确认

- [ ] 人已逐字审核最终 PR 标题与描述，并明确说「可以 push / 可以开 PR」
- [ ] 确认人 / 时间 / 文本 SHA-256 已记录到 `provenance.jsonl`

<!--
Rules:
- 本清单是人工审阅的辅助，勾选不等于可以发布；最终必须由人逐字审核并明确同意。
- 任何未验证项如实标注「未验证」，不要勾选。
-->
