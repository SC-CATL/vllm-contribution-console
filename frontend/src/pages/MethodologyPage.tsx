import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { api } from "../api/client";
import type { MethodologyData } from "../api/types";
import { CopyButton } from "../components/CopyButton";
import { ErrorBlock, LoadingBlock } from "../components/Feedback";
import { Icon } from "../components/Icon";
import { MarkdownView } from "../components/MarkdownView";

const TOC = [
  { id: "red-lines", label: "四条红线", icon: "shield" },
  { id: "understanding", label: "理解验收", icon: "eye" },
  { id: "gates", label: "Issue 认领", icon: "flag" },
  { id: "handoff", label: "Issue→PR 承接", icon: "arrowRight" },
  { id: "pr-flow", label: "自己的 PR", icon: "git" },
  { id: "rv-flow", label: "审核他人 PR", icon: "eye" },
  { id: "language", label: "语言规范", icon: "message" },
  { id: "checklist", label: "发布前清单", icon: "list" },
  { id: "archive", label: "归档规范", icon: "files" },
  { id: "ledger", label: "确认记录", icon: "clipboard" },
] as const;

export function MethodologyPage() {
  const location = useLocation();
  const [data, setData] = useState<MethodologyData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  // Keys are anchors: "gate-<n>" for Gate 0-14, "pr-<n>" for PR-0..PR-13.
  const [openGates, setOpenGates] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await api.methodology());
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载方法论失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!data) return;
    const hash = location.hash;
    if (!hash) return;
    const id = decodeURIComponent(hash.slice(1));
    if (/^(?:gate|pr|rv)-\d+$/.test(id)) {
      setOpenGates((current) => new Set(current).add(id));
    }
    const timer = window.setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
    return () => window.clearTimeout(timer);
  }, [data, location.hash]);

  const allGateKeys = useMemo(
    () =>
      data
        ? [
            ...data.gates.map((gate) => `gate-${gate.number}`),
            ...data.pr_flow.gates.map((gate) => gate.anchor),
            ...data.rv_flow.gates.map((gate) => gate.anchor),
          ]
        : [],
    [data],
  );

  function scrollTo(id: string) {
    if (/^(?:gate|pr|rv)-\d+$/.test(id)) {
      setOpenGates((current) => new Set(current).add(id));
    }
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function toggleGate(key: string) {
    setOpenGates((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  if (loading && !data) return <LoadingBlock label="正在读取 claim-process.md…" />;
  if (error && !data) return <ErrorBlock message={error} onRetry={load} />;
  if (!data) return null;
  if (!data.available) {
    return (
      <div className="notice notice-warning">
        <Icon name="alert" size={18} />
        未找到 <code>claim-process.md</code>，请检查工作区路径配置（环境变量{" "}
        <code>VC_WORKSPACE</code>）。
      </div>
    );
  }

  return (
    <div className="page-stack methodology-page">
      <section className="card methodology-hero">
        <div className="methodology-hero-top">
          <div>
            <div className="eyebrow">
              <Icon name="book" size={14} />
              方法论文档 · {data.filename}
            </div>
            <h2>{data.title}</h2>
          </div>
          <span className="version-pill">版本 {data.version}</span>
        </div>
        <div className="principles-box">
          <MarkdownView content={data.principles} compact />
        </div>
        <div className="toc-row" aria-label="页面目录">
          {TOC.map((item) => (
            <button
              key={item.id}
              type="button"
              className="toc-chip"
              onClick={() => scrollTo(item.id)}
            >
              <Icon name={item.icon} size={14} />
              {item.label}
            </button>
          ))}
        </div>
      </section>

      <section className="module-grid" aria-label="三大模块">
        <button type="button" className="card module-card" onClick={() => scrollTo("gates")}>
          <div className="module-card-head">
            <span className="module-badge">模块一</span>
            <Icon name="flag" size={18} />
          </div>
          <h3>Issue 认领</h3>
          <p>选题、理解、认领、冷静期、人在场修复、提交与 PR 衔接、复盘。</p>
          <div className="module-card-foot">
            <span className="module-gates">Gate 0–14 · {data.stages.length} 个阶段</span>
            <Icon name="arrowRight" size={15} />
          </div>
        </button>
        <button
          type="button"
          className="card module-card module-card-pr"
          onClick={() => scrollTo("pr-flow")}
        >
          <div className="module-card-head">
            <span className="module-badge module-badge-pr">模块二</span>
            <Icon name="git" size={18} />
          </div>
          <h3>自己的 PR 提交</h3>
          <p>去重与范围、分支与实现、本地验证、commit 与 PR 逐字审核、CI 与 review 迭代、合并复盘。</p>
          <div className="module-card-foot">
            <span className="module-gates">
              {data.pr_flow.available
                ? `PR-0–PR-${data.pr_flow.gates.length - 1} · ${data.pr_flow.stages.length} 个阶段`
                : "文档未包含 PR 流程"}
            </span>
            <Icon name="arrowRight" size={15} />
          </div>
        </button>
        <button
          type="button"
          className="card module-card module-card-rv"
          onClick={() => scrollTo("rv-flow")}
        >
          <div className="module-card-head">
            <span className="module-badge module-badge-rv">模块三</span>
            <Icon name="eye" size={18} />
          </div>
          <h3>审核他人 PR 与建议</h3>
          <p>独立理解、代码与测试审查、评论草稿逐字审核、跟进分歧、增量复审、复盘与持续贡献。</p>
          <div className="module-card-foot">
            <span className="module-gates">
              {data.rv_flow.available
                ? `RV-0–RV-${data.rv_flow.gates.length - 1} · ${data.rv_flow.stages.length} 个阶段`
                : "文档未包含审核流程"}
            </span>
            <Icon name="arrowRight" size={15} />
          </div>
        </button>
      </section>

      <section id="red-lines" className="section-block">
        <div className="section-heading">
          <div>
            <div className="card-eyebrow">Red Lines</div>
            <h3>四条不可协商的红线</h3>
            <p>适用于一切公开可见文字：issue 评论、PR、review 回复、代码注释与社区渠道。</p>
          </div>
          <span className="section-count">{data.red_lines.length} 条</span>
        </div>
        <div className="red-line-grid">
          {data.red_lines.map((line) => (
            <article key={line.id} id={line.id} className="card red-line-card">
              <div className="red-line-card-head">
                <span className="red-line-big-number">{line.number}</span>
                <h4>{line.title}</h4>
              </div>
              <MarkdownView content={line.body} compact />
            </article>
          ))}
        </div>
      </section>

      <section id="understanding" className="section-block">
        <div className="section-heading">
          <div>
            <div className="card-eyebrow">Definition of Understanding</div>
            <h3>理解验收标准</h3>
            <p>
              「确认」不等于点同意，而等于人已经阅读并理解 AI 给出的标准答案与依据、能提出自己的疑问，并愿意负责。未达到以下理解，不进入编码。
            </p>
          </div>
          <span className="section-count">{data.understanding.criteria.length} 项</span>
        </div>
        <div className="card understanding-card">
          <div className="criteria-grid">
            {data.understanding.criteria.map((item) => (
              <div key={item.number} className="criterion">
                <span className="criterion-number">{item.number}</span>
                <span>{item.text}</span>
              </div>
            ))}
          </div>
          <div className="inline-note">
            <Icon name="info" size={16} />
            AI 针对以上 7 个问题逐条给出标准答案（附依据，区分事实 / 推断 / 未验证），记录在{" "}
            <code>claims/&lt;issue&gt;/understanding/05-ai-standard-answer.md</code>；
            人完整阅读、核对依据、提出疑问并确认理解，<strong>不再要求撰写复述稿</strong>。
          </div>
        </div>
      </section>

      <section id="gates" className="section-block">
        <div className="section-heading">
          <div>
            <div className="card-eyebrow">模块一 · Issue Claim Track · Gate 0–14</div>
            <h3>Issue 认领：先理解，再认领，人在场修复</h3>
            <p>每个 Gate 都包含：AI 准备 → 人理解/决定 → 人工明确确认 → 执行 → 归档记录。想提交或审核 PR，请继续看下方模块二与模块三。</p>
          </div>
          <div className="section-actions">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setOpenGates(new Set(allGateKeys))}
            >
              展开全部
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setOpenGates(new Set())}
            >
              收起全部
            </button>
          </div>
        </div>
        <div className="gate-timeline">
          {data.stages.map((stage) => (
            <section key={stage.id} id={`stage-${stage.id}`} className="stage-block">
              <div className="stage-heading">
                <span className="stage-letter">{stage.id}</span>
                <div>
                  <h4>{stage.title}</h4>
                  {stage.intro && <MarkdownView content={stage.intro} compact />}
                </div>
                <span className="stage-gate-count">{stage.gates.length} 个 Gate</span>
              </div>
              <div className="gate-list">
                {stage.gates.map((gate) => {
                  const gateKey = `gate-${gate.number}`;
                  const open = openGates.has(gateKey);
                  return (
                    <article
                      key={gate.number}
                      id={gateKey}
                      className={`card gate-card${open ? " is-open" : ""}`}
                    >
                      <button
                        type="button"
                        className="gate-card-summary"
                        onClick={() => toggleGate(gateKey)}
                        aria-expanded={open}
                      >
                        <span className="gate-number">Gate {gate.number}</span>
                        <span className="gate-card-title">{gate.title}</span>
                        {gate.checkboxes.length > 0 && (
                          <span className="gate-check-count">
                            {gate.checkboxes.filter((box) => box.checked).length}/
                            {gate.checkboxes.length} 项已勾选
                          </span>
                        )}
                        <Icon
                          name="chevronDown"
                          size={18}
                          className={`gate-chevron${open ? " is-open" : ""}`}
                        />
                      </button>
                      {open && (
                        <div className="gate-card-body">
                          <MarkdownView content={gate.body} compact />
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </section>

      {data.handoff?.body && (
        <section id="handoff" className="section-block">
          <div className="section-heading">
            <div>
              <div className="card-eyebrow">Handoff · Issue → PR · 硬门槛</div>
              <h3>{data.handoff.title}</h3>
              <p>
                从 issue 认领进入自己的 PR / 实现之前，必须先复现问题并留下可核对证据（可重跑的复现脚本或失败测试 + 真实输出 +
                环境与 base commit）；只有静态分析、AI 推断或“看起来如此”不算复现。
              </p>
            </div>
            <span className="section-count">复现是硬门槛</span>
          </div>
          <div className="card pr-flow-intro handoff-card">
            <MarkdownView content={data.handoff.body} />
          </div>
        </section>
      )}

      {data.pr_flow.available && (
        <section id="pr-flow" className="section-block">
          <div className="section-heading">
            <div>
              <div className="card-eyebrow">模块二 · 自己的 PR 提交</div>
              <h3>{data.pr_flow.title}</h3>
              <p>
                不经过 issue 认领也能独立使用的 PR 完整路径：从去重、分支与实现，到逐字审核、CI 与 review 迭代、合并后复盘。
              </p>
            </div>
            <div className="section-actions">
              <span className="section-count">
                {data.pr_flow.stages.length} 个阶段 · {data.pr_flow.gates.length} 个 PR Gate
              </span>
            </div>
          </div>
          {data.pr_flow.intro && (
            <div className="card pr-flow-intro">
              <MarkdownView content={data.pr_flow.intro} compact />
            </div>
          )}
          <div className="gate-timeline pr-timeline">
            {data.pr_flow.stages.map((stage) => (
              <section
                key={stage.id}
                id={`pr-stage-${stage.id}`}
                className="stage-block"
              >
                <div className="stage-heading stage-heading-pr">
                  <span className="stage-letter stage-letter-pr">PR {stage.id}</span>
                  <div>
                    <h4>{stage.title}</h4>
                    {stage.intro && <MarkdownView content={stage.intro} compact />}
                  </div>
                  <span className="stage-gate-count">{stage.gates.length} 个 Gate</span>
                </div>
                <div className="gate-list">
                  {stage.gates.map((gate) => {
                    const open = openGates.has(gate.anchor);
                    return (
                      <article
                        key={gate.id}
                        id={gate.anchor}
                        className={`card gate-card${open ? " is-open" : ""}`}
                      >
                        <button
                          type="button"
                          className="gate-card-summary"
                          onClick={() => toggleGate(gate.anchor)}
                          aria-expanded={open}
                        >
                          <span className="gate-number gate-number-pr">{gate.id}</span>
                          <span className="gate-card-title">{gate.title}</span>
                          {gate.checkboxes.length > 0 && (
                            <span className="gate-check-count">
                              {gate.checkboxes.filter((box) => box.checked).length}/
                              {gate.checkboxes.length} 项已勾选
                            </span>
                          )}
                          <Icon
                            name="chevronDown"
                            size={18}
                            className={`gate-chevron${open ? " is-open" : ""}`}
                          />
                        </button>
                        {open && (
                          <div className="gate-card-body">
                            <MarkdownView content={gate.body} compact />
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        </section>
      )}

      {data.rv_flow.available && (
        <section id="rv-flow" className="section-block">
          <div className="section-heading">
            <div>
              <div className="card-eyebrow">模块三 · 审核他人 PR 与建议</div>
              <h3>{data.rv_flow.title}</h3>
              <p>
                先独立读代码，再写判断：从挑选 PR 与去重、独立理解、代码与测试审查，到逐字审核评论草稿、跟进分歧、增量复审与复盘。
              </p>
            </div>
            <div className="section-actions">
              <span className="section-count">
                {data.rv_flow.stages.length} 个阶段 · {data.rv_flow.gates.length} 个 RV Gate
              </span>
            </div>
          </div>
          {data.rv_flow.intro && (
            <div className="card pr-flow-intro rv-flow-intro">
              <MarkdownView content={data.rv_flow.intro} compact />
            </div>
          )}
          <div className="gate-timeline rv-timeline">
            {data.rv_flow.stages.map((stage) => (
              <section
                key={stage.id}
                id={`rv-stage-${stage.id}`}
                className="stage-block"
              >
                <div className="stage-heading stage-heading-rv">
                  <span className="stage-letter stage-letter-rv">RV {stage.id}</span>
                  <div>
                    <h4>{stage.title}</h4>
                    {stage.intro && <MarkdownView content={stage.intro} compact />}
                  </div>
                  <span className="stage-gate-count">{stage.gates.length} 个 Gate</span>
                </div>
                <div className="gate-list">
                  {stage.gates.map((gate) => {
                    const open = openGates.has(gate.anchor);
                    return (
                      <article
                        key={gate.id}
                        id={gate.anchor}
                        className={`card gate-card${open ? " is-open" : ""}`}
                      >
                        <button
                          type="button"
                          className="gate-card-summary"
                          onClick={() => toggleGate(gate.anchor)}
                          aria-expanded={open}
                        >
                          <span className="gate-number gate-number-rv">{gate.id}</span>
                          <span className="gate-card-title">{gate.title}</span>
                          {gate.checkboxes.length > 0 && (
                            <span className="gate-check-count">
                              {gate.checkboxes.filter((box) => box.checked).length}/
                              {gate.checkboxes.length} 项已勾选
                            </span>
                          )}
                          <Icon
                            name="chevronDown"
                            size={18}
                            className={`gate-chevron${open ? " is-open" : ""}`}
                          />
                        </button>
                        {open && (
                          <div className="gate-card-body">
                            <MarkdownView content={gate.body} compact />
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        </section>
      )}

      <section id="language" className="section-block">
        <div className="section-heading">
          <div>
            <div className="card-eyebrow">Tone &amp; Phrasebook</div>
            <h3>语言规范与可复用话术</h3>
            <p>话术仅为草稿，每次使用前必须按具体语境改写，并交人工逐字审核。</p>
          </div>
        </div>
        <div className="language-grid">
          {data.language_guides.map((guide, index) => (
            <article key={guide.title} className="card language-card">
              <div className="language-card-head">
                <span className="language-index">{String(index + 1).padStart(2, "0")}</span>
                <h4>{guide.title}</h4>
              </div>
              <MarkdownView content={guide.body} compact />
              {guide.example && (
                <div className="example-block">
                  <div className="example-head">
                    <span>草稿示例</span>
                    <CopyButton text={guide.example} label="复制示例" />
                  </div>
                  <pre>
                    <code>{guide.example}</code>
                  </pre>
                </div>
              )}
            </article>
          ))}
        </div>
      </section>

      <section id="checklist" className="section-block">
        <div className="section-heading">
          <div>
            <div className="card-eyebrow">Pre-publish Review</div>
            <h3>发布前审核清单</h3>
            <p>{data.checklist_intro}</p>
          </div>
          <span className="section-count">{data.checklist.length} 项</span>
        </div>
        <div className="card checklist-card">
          {data.checklist.map((item, index) => (
            <div key={item.text} className="checklist-row">
              <span className={`md-checkbox${item.checked ? " is-checked" : ""}`} aria-hidden="true">
                {item.checked ? "✓" : ""}
              </span>
              <span className="checklist-index">{String(index + 1).padStart(2, "0")}</span>
              <span className="checklist-text">{item.text}</span>
            </div>
          ))}
        </div>
      </section>

      <section id="archive" className="section-block">
        <div className="section-heading">
          <div>
            <div className="card-eyebrow">Archive</div>
            <h3>结构化归档规范</h3>
            <p>所有贡献材料保存在本地工作区中，不依赖聊天记录或 GitHub 页面。</p>
          </div>
        </div>
        <div className="card doc-card">
          <MarkdownView content={data.archive_section.body} />
        </div>
      </section>

      <section id="ledger" className="section-block">
        <div className="section-heading">
          <div>
            <div className="card-eyebrow">Gate Ledger</div>
            <h3>确认记录表与当前状态</h3>
            <p>每次人工确认都要记录确认人、时间、具体文本/哈希，以及人确认的要点（可引用或概括 AI 标准答案，也欢迎用自己的话补充）。</p>
          </div>
        </div>
        <div className="two-col two-col-wide">
          <div className="card doc-card">
            <h4 className="doc-card-title">{data.ledger.title}</h4>
            <MarkdownView content={data.ledger.body} />
          </div>
          <div className="card doc-card">
            <h4 className="doc-card-title">当前 #74917 状态与待人工确认事项</h4>
            <MarkdownView content={data.current_state} />
          </div>
        </div>
      </section>

      <details className="card raw-doc">
        <summary>
          <span>
            <Icon name="files" size={16} /> 查看 {data.filename} 完整原文
          </span>
          <CopyButton text={data.raw} label="复制原文" />
        </summary>
        <div className="raw-doc-body">
          <MarkdownView content={data.raw} />
        </div>
      </details>
    </div>
  );
}
