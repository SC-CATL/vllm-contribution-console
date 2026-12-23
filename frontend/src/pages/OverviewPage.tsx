import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import type { AuditEntry, OverviewData } from "../api/types";
import { Badge, ErrorBlock, LoadingBlock, ProgressBar } from "../components/Feedback";
import { Icon } from "../components/Icon";
import {
  AUDIT_ACTION_LABELS,
  formatDateTime,
  formatDeadline,
} from "../utils/format";

function auditSummary(entry: AuditEntry): string {
  const detail = entry.detail ?? {};
  if (entry.action === "gate_confirmed") {
    return `Gate ${detail.gate ?? "?"} · 确认人 ${detail.confirmed_by ?? "—"}`;
  }
  if (entry.action === "pr_gate_confirmed") {
    return `${String(detail.gate_id ?? "PR-?")} · 确认人 ${detail.confirmed_by ?? "—"}`;
  }
  if (entry.action === "rv_gate_confirmed") {
    return `PR ${String(detail.pr_ref ?? "—")} · ${String(detail.gate_id ?? "RV-?")} · 确认人 ${detail.confirmed_by ?? "—"}`;
  }
  if (entry.action.startsWith("draft_")) {
    const id = detail.draft_id ?? detail.id ?? "";
    const extra =
      entry.action === "draft_decision" && detail.decision
        ? ` · ${String(detail.decision)}`
        : "";
    return `草稿 #${id}${extra}`;
  }
  return "";
}

export function OverviewPage() {
  const [data, setData] = useState<OverviewData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await api.overview());
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载总览失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading && !data) return <LoadingBlock label="正在读取工作区…" />;
  if (error && !data) return <ErrorBlock message={error} onRetry={load} />;
  if (!data) return null;

  const active = data.active_claim;
  const deadline = active ? formatDeadline(active.deadline) : null;

  return (
    <div className="page-stack">
      <section className="hero-panel">
        <div className="hero-content">
          <div className="eyebrow">
            <Icon name="spark" size={14} />
            人主导 · AI 辅助 · 人工确认
          </div>
          <h2>把开源贡献过程，变成可核对、可复盘的工作流</h2>
          <p>
            这里沉淀 vLLM 贡献方法论、认领档案、Gate 人工确认记录与发布前草稿审核。
            自动检查只做提醒，任何对外发布都必须由人逐字审核并明确同意。
          </p>
          <div className="hero-actions">
            <Link to="/methodology" className="btn btn-primary">
              <Icon name="book" size={16} />
              查看方法论
            </Link>
            {active ? (
              <Link to={`/claims/${active.issue}`} className="btn btn-secondary">
                <Icon name="clipboard" size={16} />
                打开 #{active.issue} 档案
              </Link>
            ) : (
              <Link to="/claims" className="btn btn-secondary">
                <Icon name="clipboard" size={16} />
                认领工作台
              </Link>
            )}
            <Link to="/drafts" className="btn btn-ghost">
              <Icon name="pen" size={16} />
              审核草稿
            </Link>
          </div>
        </div>
        <div className="hero-mark" aria-hidden="true">
          <div className="hero-mark-ring ring-outer" />
          <div className="hero-mark-ring ring-inner" />
          <Icon name="shield" size={54} strokeWidth={1.5} />
        </div>
      </section>

      <div className="notice notice-danger">
        <Icon name="shield" size={18} />
        <div>
          <strong>社区语言红线：</strong>
          所有公开文字必须谦虚、克制、尊重，禁止命令、催促、对抗或情绪化表达；任何评论、PR
          或回复发布前，必须由人工逐字审核并明确说「可以发布」。
        </div>
      </div>

      <section className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon stat-icon-blue">
            <Icon name="clipboard" size={20} />
          </div>
          <div>
            <div className="stat-label">认领档案</div>
            <div className="stat-value">{data.claims_count}</div>
            <div className="stat-hint">
              {active ? `当前关注 #${active.issue}` : "暂无认领中的 issue"}
            </div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon stat-icon-teal">
            <Icon name="flag" size={20} />
          </div>
          <div>
            <div className="stat-label">Gate 进度</div>
            <div className="stat-value">
              {active ? `${active.gate_progress.confirmed}/${active.gate_progress.total}` : "—"}
            </div>
            <div className="stat-hint">已确认 Gate / 全部 Gate</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon stat-icon-amber">
            <Icon name="pen" size={20} />
          </div>
          <div>
            <div className="stat-label">本地草稿</div>
            <div className="stat-value">{data.drafts.total}</div>
            <div className="stat-hint">
              草稿 {data.drafts.draft} · 已批准 {data.drafts.approved} · 退回{" "}
              {data.drafts.rejected}
            </div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon stat-icon-violet">
            <Icon name="note" size={20} />
          </div>
          <div>
            <div className="stat-label">理解笔记</div>
            <div className="stat-value">{active ? active.understanding_count : 0}</div>
            <div className="stat-hint">
              {active ? "含 AI 标准答案 05-ai-standard-answer" : "等待创建"}
            </div>
          </div>
        </div>
      </section>

      <section className="two-col">
        <div className="card current-claim-card">
          <div className="card-header">
            <div>
              <div className="card-eyebrow">当前认领</div>
              <h3 className="card-title">#{active?.issue ?? "—"}</h3>
            </div>
            {active && (
              <Badge tone={active.state === "open" ? "success" : "neutral"} dot>
                {active.state === "open" ? "issue 开放中" : active.state ?? "未知状态"}
              </Badge>
            )}
          </div>
          {active ? (
            <>
              <p className="claim-title">{active.title}</p>
              <div className="meta-row">
                <span>
                  <Icon name="user" size={14} /> 提出者 {active.author ?? "—"}
                </span>
                {active.labels.map((label) => (
                  <Badge key={label} tone="neutral">
                    {label}
                  </Badge>
                ))}
              </div>
              <div className="claim-status-box">
                <div className="claim-status-label">当前认领状态</div>
                <div className="claim-status-text">{active.claim_status || "—"}</div>
              </div>
              {deadline && (
                <div className="deadline-box">
                  <div className="deadline-icon">
                    <Icon name="clock" size={18} />
                  </div>
                  <div>
                    <div className="deadline-label">冷静期检查时间</div>
                    <div className="deadline-value">{deadline.text}</div>
                    {deadline.countdown && (
                      <div className={`deadline-countdown${deadline.passed ? " is-passed" : ""}`}>
                        {deadline.countdown}
                      </div>
                    )}
                  </div>
                </div>
              )}
              <div className="progress-row">
                <div className="progress-row-head">
                  <span>Gate 台账进度</span>
                  <strong>
                    {active.gate_progress.confirmed} / {active.gate_progress.total}
                  </strong>
                </div>
                <ProgressBar value={active.gate_progress.confirmed} total={active.gate_progress.total} />
              </div>
              {active.pr_gate_progress && active.pr_gate_progress.total > 0 && (
                <div className="progress-row progress-row-pr">
                  <div className="progress-row-head">
                    <span>PR 流程进度</span>
                    <strong>
                      {active.pr_gate_progress.confirmed} / {active.pr_gate_progress.total}
                    </strong>
                  </div>
                  <ProgressBar
                    value={active.pr_gate_progress.confirmed}
                    total={active.pr_gate_progress.total}
                  />
                </div>
              )}
              <Link to={`/claims/${active.issue}`} className="btn btn-secondary btn-block">
                查看档案、Gate 台账与理解笔记
                <Icon name="arrowRight" size={15} />
              </Link>
            </>
          ) : (
            <p className="muted">还没有认领档案。</p>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-eyebrow">方法论 v{data.methodology.version}</div>
              <h3 className="card-title">四条不可协商的红线</h3>
            </div>
            <Link to="/methodology" className="btn btn-ghost btn-sm">
              详情
              <Icon name="chevronRight" size={14} />
            </Link>
          </div>
          <ol className="red-line-list">
            {data.methodology.red_lines.map((line) => (
              <li key={line.number}>
                <span className="red-line-number">{line.number}</span>
                <span>{line.title}</span>
              </li>
            ))}
          </ol>
          <div className="scope-note">
            <Icon name="lock" size={15} />
            <div>
              <strong>应用边界：</strong>
              {data.scope.note}
              <div className="scope-note-detail">
                工作区：<code>{data.workspace.name}</code>（只读）
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <div>
            <div className="card-eyebrow">流程导航</div>
            <h3 className="card-title">三大模块：Issue 认领 · 自己的 PR · 审核他人 PR</h3>
          </div>
          <Link to="/methodology" className="btn btn-ghost btn-sm">
            完整流程
            <Icon name="chevronRight" size={14} />
          </Link>
        </div>
        <div className="stage-strip-label">
          <span className="module-badge">模块一</span>
          <span>Issue 认领完整流程（Gate 0–14）</span>
        </div>
        <div className="stage-strip">
          {data.methodology.stages.map((stage) => (
            <Link
              key={stage.id}
              to={`/methodology#stage-${stage.id}`}
              className="stage-chip"
            >
              <span className="stage-chip-letter">{stage.id}</span>
              <span className="stage-chip-title">{stage.title}</span>
              <span className="stage-chip-gates">
                Gate {stage.gate_numbers[0]}–{stage.gate_numbers[stage.gate_numbers.length - 1]}
              </span>
            </Link>
          ))}
        </div>
        {data.methodology.pr_flow.available && (
          <>
            <div className="stage-strip-divider">
              <span className="stage-strip-label">
                <span className="module-badge module-badge-pr">模块二</span>
                <span>
                  自己的 PR 提交（PR-0–PR-{data.methodology.pr_flow.gate_count - 1}）· 适用于任何要提交的 PR
                </span>
              </span>
              <Link to="/methodology#pr-flow" className="btn btn-ghost btn-sm">
                查看 PR 流程
                <Icon name="chevronRight" size={14} />
              </Link>
            </div>
            <div className="stage-strip">
              {data.methodology.pr_flow.stages
                .filter((stage) => stage.gate_ids.length > 0)
                .map((stage) => (
                  <Link
                    key={`pr-${stage.id}`}
                    to={`/methodology#${stage.gate_ids[0]}`}
                    className="stage-chip stage-chip-pr"
                  >
                    <span className="stage-chip-letter stage-chip-letter-pr">PR {stage.id}</span>
                    <span className="stage-chip-title">{stage.title}</span>
                    <span className="stage-chip-gates">
                      {stage.gate_ids[0]}–{stage.gate_ids[stage.gate_ids.length - 1]}
                    </span>
                  </Link>
                ))}
            </div>
          </>
        )}
        {data.methodology.rv_flow.available && (
          <>
            <div className="stage-strip-divider">
              <span className="stage-strip-label">
                <span className="module-badge module-badge-rv">模块三</span>
                <span>
                  审核他人 PR 与建议（RV-0–RV-{data.methodology.rv_flow.gate_count - 1}）· 先独立理解，再写判断
                </span>
              </span>
              <div className="stage-strip-actions">
                <Link to="/reviews" className="btn btn-ghost btn-sm">
                  打开 Review 台账
                  <Icon name="chevronRight" size={14} />
                </Link>
                <Link to="/methodology#rv-flow" className="btn btn-ghost btn-sm">
                  查看流程
                  <Icon name="chevronRight" size={14} />
                </Link>
              </div>
            </div>
            <div className="stage-strip">
              {data.methodology.rv_flow.stages
                .filter((stage) => stage.gate_ids.length > 0)
                .map((stage) => (
                  <Link
                    key={`rv-${stage.id}`}
                    to={`/methodology#${stage.gate_ids[0]}`}
                    className="stage-chip stage-chip-rv"
                  >
                    <span className="stage-chip-letter stage-chip-letter-rv">RV {stage.id}</span>
                    <span className="stage-chip-title">{stage.title}</span>
                    <span className="stage-chip-gates">
                      {stage.gate_ids[0]}–{stage.gate_ids[stage.gate_ids.length - 1]}
                    </span>
                  </Link>
                ))}
            </div>
          </>
        )}
      </section>

      <section className="card">
        <div className="card-header">
          <div>
            <div className="card-eyebrow">应用内审计</div>
            <h3 className="card-title">最近操作记录</h3>
          </div>
          <span className="muted small">仅记录本应用内的确认与草稿变更</span>
        </div>
        {data.recent_audit.length === 0 ? (
          <div className="subtle-empty">
            <Icon name="list" size={18} />
            还没有应用内操作。前往认领档案记录人工确认，或在草稿审核中创建第一条草稿。
          </div>
        ) : (
          <ul className="audit-list">
            {data.recent_audit.map((entry) => (
              <li key={entry.id}>
                <span className="audit-dot" aria-hidden="true" />
                <div className="audit-main">
                  <div className="audit-title">
                    {AUDIT_ACTION_LABELS[entry.action] ?? entry.action}
                    {entry.issue && <Badge tone="neutral">#{entry.issue}</Badge>}
                  </div>
                  <div className="audit-detail">{auditSummary(entry)}</div>
                </div>
                <time className="audit-time">{formatDateTime(entry.created_at)}</time>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
