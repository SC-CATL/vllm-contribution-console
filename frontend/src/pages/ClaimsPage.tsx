import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import type { ClaimSummary } from "../api/types";
import { Badge, EmptyState, ErrorBlock, LoadingBlock, ProgressBar } from "../components/Feedback";
import { Icon } from "../components/Icon";
import {
  PROVENANCE_EVENT_LABELS,
  formatDateTime,
  formatDeadline,
} from "../utils/format";

export function ClaimsPage() {
  const [claims, setClaims] = useState<ClaimSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setClaims(await api.claims());
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载认领档案失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading && !claims) return <LoadingBlock label="正在读取 claims 归档…" />;
  if (error && !claims) return <ErrorBlock message={error} onRetry={load} />;

  return (
    <div className="page-stack">
      <div className="notice notice-info">
        <Icon name="info" size={18} />
        <div>
          <strong>只读档案：</strong>
          <code>claims/&lt;issue&gt;/</code> 下的 README、上游快照、认领评论、理解笔记与溯源日志均按原样只读展示。
          你在页面上记录的 Gate 人工确认只写入应用自己的 <code>data/</code> SQLite，不会改动档案文件，也不会写 GitHub。
        </div>
      </div>

      {!claims || claims.length === 0 ? (
        <EmptyState
          icon="clipboard"
          title="还没有认领档案"
          description="在贡献工作区创建 claims/<issue>/ 归档后，这里会自动读取展示。"
        />
      ) : (
        <div className="claims-grid">
          {claims.map((claim) => {
            const deadline = formatDeadline(claim.deadline);
            return (
              <article key={claim.issue} className="card claim-card">
                <div className="claim-card-top">
                  <div>
                    <div className="card-eyebrow">Issue #{claim.issue}</div>
                    <h3 className="claim-card-title">{claim.title}</h3>
                  </div>
                  <Badge tone={claim.state === "open" ? "success" : "neutral"} dot>
                    {claim.state ?? "未知状态"}
                  </Badge>
                </div>
                <div className="meta-row">
                  <span>
                    <Icon name="user" size={14} /> {claim.author ?? "—"}
                  </span>
                  {claim.labels.map((label) => (
                    <Badge key={label} tone="neutral">
                      {label}
                    </Badge>
                  ))}
                </div>
                <div className="claim-status-box">
                  <div className="claim-status-label">当前认领状态</div>
                  <div className="claim-status-text">{claim.claim_status || "—"}</div>
                </div>
                {claim.deadline && (
                  <div className="deadline-box deadline-box-compact">
                    <div className="deadline-icon">
                      <Icon name="clock" size={17} />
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
                      {claim.gate_progress.confirmed} / {claim.gate_progress.total}
                    </strong>
                  </div>
                  <ProgressBar value={claim.gate_progress.confirmed} total={claim.gate_progress.total} />
                </div>
                <div className="claim-card-footer">
                  <div className="claim-card-meta">
                    <span>
                      <Icon name="note" size={14} /> 理解笔记 {claim.understanding_count} 篇
                    </span>
                    {claim.last_provenance && (
                      <span>
                        <Icon name="git" size={14} /> 最近溯源：seq{" "}
                        {claim.last_provenance.seq ?? "?"} ·{" "}
                        {PROVENANCE_EVENT_LABELS[claim.last_provenance.event ?? ""] ??
                          claim.last_provenance.event ??
                          "event"}
                      </span>
                    )}
                    {claim.last_provenance?.observed_at_utc && (
                      <span className="muted">
                        更新于 {formatDateTime(claim.last_provenance.observed_at_utc)}
                      </span>
                    )}
                  </div>
                  <Link to={`/claims/${claim.issue}`} className="btn btn-primary">
                    打开档案
                    <Icon name="arrowRight" size={15} />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
