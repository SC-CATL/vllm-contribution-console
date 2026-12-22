# 贡献指南

感谢你愿意改进 vLLM Contribution Console！这是一个本地运行的贡献工作台，核心理念是**人主导、AI 辅助、每一步人工确认**。请让你的贡献也遵循同样的原则。

## 报告问题

- 使用 GitHub Issues 报告 bug 或功能建议，并尽量附上：复现步骤、期望行为、实际行为、操作系统与 Python/Node 版本、相关日志或截图。
- 提交日志或截图前，请删除本地路径、用户名、令牌、邮箱等隐私信息。
- 安全漏洞请不要公开开 issue，按 [SECURITY.md](SECURITY.md) 的方式私下报告。

## 开发环境

```powershell
# 后端依赖
cd backend
pip install fastapi uvicorn pydantic pytest httpx
python -m pytest -q

# 前端
cd ..\frontend
npm install --no-audit --no-fund
npm run build
npm run dev
```

完整启动方式见 [README.md](README.md)。

## 提交 Pull Request

1. 先开 issue 或确认已有 issue，说明你打算解决的问题与范围。
2. 保持改动聚焦，一个 PR 解决一个问题；不要顺手重排无关代码。
3. 后端改动请补充或更新 `backend/tests/` 中的 pytest 用例，并确认 `python -m pytest -q` 通过。
4. 前端改动请确认 `npm run build`（含 TypeScript 检查）通过。
5. **保持只读边界**：不得让应用写入贡献工作区（`claim-process.md`、`templates/`、`claims/`），不得加入向 GitHub 自动发布内容的能力。
6. 如实说明是否使用了 AI 辅助以及人工验证了什么；最终内容由提交者负责。
7. 对外文案（README、界面提示、issue/PR 回复）请保持谦虚、克制、尊重，不夸大功能，不承诺未经验证的结果。
8. 首次贡献者请在 PR 描述中说明是否愿意接受 MIT 许可证下的贡献。

## 提交信息

使用清晰、简洁的祈使句说明改了什么，例如：

```text
Add draft language check for repeated punctuation
```

请使用 `git commit -s` 添加 Signed-off-by 行，表明你有权按项目许可证提交该贡献。

## 代码风格

- 后端：Python 3.11+ 类型注解，分层保持 `api → application → infrastructure`，不要把读写工作区的逻辑放进路由。
- 前端：函数组件 + TypeScript 严格模式，不引入额外 UI 库；样式集中在 `src/styles/`。
- 不提交 `node_modules/`、`frontend/dist/`、`backend/data/`、`.env` 等本地产物或私有状态（已在 `.gitignore` 中忽略）。

## 行为准则

参与本项目即表示你同意遵守 [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)。
