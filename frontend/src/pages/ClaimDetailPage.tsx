import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api/client";
import type {
  ClaimDetail,
  ClaimGate,
  ClaimPrGate,
  CommentFile,
  CommentSet,
  GateConfirmation,
  MethodologyData,
  PrGateConfirmation,
  ProvenanceEvent,
  TimelineEvent,
  UnderstandingDoc,
  UpstreamComment,
} from "../api/types";
import { Badge, EmptyState, ErrorBlock, LoadingBlock, ProgressBar } from "../components/Feedback";
import { Icon } from "../components/Icon";
import { MarkdownView } from "../components/MarkdownView";
import { CopyButton } from "../components/CopyButton";
import { useToast } from "../components/Toast";
import {
  PROVENANCE_EVENT_LABELS,
  TIMELINE_EVENT_LABELS,
  formatBytes,
  formatDateTime,
  formatDeadline,
  scalarToString,
} from "../utils/format";

type TabKey = "overview" | "understanding" | "discussion" | "claim-comment" | "provenance";

type ConfirmTarget =
  | { kind: "gate"; gate: ClaimGate }
  | { kind: "pr"; gate: ClaimPrGate };

const COMMENT_FILE_LABELS: Record<string, string> = {
  "v2-current.en.md": "当前英文版（GitHub）",
  "v2-current.zh.md": "中文翻译",
  "bilingual.md": "逐段对照",
  "v1-initial-post.reconstructed.en.md": "v1 重建存档",
  "diff-v1-v2.diff": "v1 → v2 差异",
  "meta.json": "元数据 JSON",
};

const PROVENANCE_HIDDEN_KEYS = new Set([
  "seq",
  "event",
  "observed_at_utc",
  "recorded_on_local_date",
  "actor",
  "summary",
  "note",
  "external_writes",
]);

function initials(name?: string | null): string {
  if (!name) return "?";
  return name.replace(/\[bot\]/g, "").slice(0, 2).toUpperCase();
}

export function ClaimDetailPage() {
  const { issue } = useParams<{ issue: string }>();
  const [claim, setClaim] = useState<ClaimDetail | null>(null);
  const [methodology, setMethodology] = useState<MethodologyData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabKey>("overview");
  const [selectedDoc, setSelectedDoc] = useState<string | null>(null);
  const [selectedComment, setSelectedComment] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<ConfirmTarget | null>(null);
  const [showBots, setShowBots] = useState(false);

  const load = useCallback(async () => {
    if (!issue) return;
    setLoading(true);
    setError(null);
    try {
      const [claimData, methodologyData] = await Promise.all([
        api.claim(issue),
        api.methodology(),
      ]);
      setClaim(claimData);
      setMethodology(methodologyData);
      setSelectedDoc((current) => {
        if (current && claimData.understanding.some((doc) => doc.name === current)) {
          return current;
        }
        return claimData.understanding[0]?.name ?? null;
      });
      setSelectedComment((current) => {
        if (current && claimData.comments.some((set) => set.directory === current)) {
          return current;
        }
        return claimData.comments[0]?.directory ?? null;
      });
      setSelectedFile((current) => {
        const firstSet = claimData.comments[0];
        if (!firstSet) return null;
        if (current && firstSet.files.some((file) => file.name === current)) {
          return current;
        }
        return (
          firstSet.files.find((file) => file.name === "v2-current.en.md")?.name ??
          firstSet.files[0]?.name ??
          null
        );
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载认领档案失败");
    } finally {
      setLoading(false);
    }
  }, [issue]);

  useEffect(() => {
    setTab("overview");
    setSelectedDoc(null);
    setSelectedComment(null);
    setSelectedFile(null);
    setClaim(null);
    void load();
  }, [load]);

  const gateTitles = useMemo(() => {
    const map: Record<number, string> = {};
    methodology?.gates.forEach((gate) => {
      map[gate.number] = gate.title;
    });
    return map;
  }, [methodology]);

  const selectedCommentSet = useMemo<CommentSet | null>(() => {
    if (!claim) return null;
    return (
      claim.comments.find((set) => set.directory === selectedComment) ??
      claim.comments[0] ??
      null
    );
  }, [claim, selectedComment]);

  const selectedCommentFile = useMemo<CommentFile | null>(() => {
    if (!selectedCommentSet) return null;
    return (
      selectedCommentSet.files.find((file) => file.name === selectedFile) ??
      selectedCommentSet.files.find((file) => file.name === "v2-current.en.md") ??
      selectedCommentSet.files[0] ??
      null
    );
  }, [selectedCommentSet, selectedFile]);

  if (loading && !claim) return <LoadingBlock label="正在读取认领档案与上游快照…" />;
  if (error && !claim) return <ErrorBlock message={error} onRetry={load} />;
  if (!claim) {
    return (
      <EmptyState
        icon="clipboard"
        title="未找到认领档案"
        description={issue ? `claims/${issue}/ 不存在或无法读取。` : undefined}
        action={
          <Link to="/claims" className="btn btn-secondary">
            返回认领工作台
          </Link>
        }
      />
    );
  }

  const deadline = formatDeadline(claim.deadline);
  const humanDoc = claim.understanding.find((doc) => doc.name.startsWith("05-"));
  const humanFilled = Boolean(humanDoc?.filled);
  const gate1Confirmed = Boolean(
    claim.gates.find((gate) => gate.gate === 1)?.confirmed,
  );
  const understandingDraftCount = claim.understanding.filter((doc) => !doc.filled).length;
  const selectedDocData: UnderstandingDoc | undefined = claim.understanding.find(
    (doc) => doc.name === selectedDoc,
  );

  const tabs: { key: TabKey; label: string; icon: string; count?: number }[] = [
    { key: "overview", label: "概览与 Gate 台账", icon: "flag" },
    {
      key: "understanding",
      label: "理解笔记",
      icon: "note",
      count: claim.understanding.length,
    },
    {
      key: "discussion",
      label: "上游讨论",
      icon: "message",
      count: claim.upstream.comments.length,
    },
    {
      key: "claim-comment",
      label: "认领评论",
      icon: "git",
      count: claim.comments.length,
    },
    {
      key: "provenance",
      label: "溯源日志",
      icon: "list",
      count: claim.provenance.length,
    },
  ];

  return (
    <div className="page-stack claim-detail">
      <div className="detail-topbar">
        <Link to="/claims" className="btn btn-ghost btn-sm">
          <Icon name="arrowLeft" size={15} />
          返回认领工作台
        </Link>
        <div className="detail-topbar-right">
          <span className="topbar-pill topbar-pill-muted">
            <Icon name="lock" size={13} />
            档案只读
          </span>
          <a
            href={claim.html_url}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-secondary btn-sm"
          >
            <Icon name="external" size={14} />
            在 GitHub 查看 issue
          </a>
        </div>
      </div>

      <section className="card claim-hero">
        <div className="claim-hero-main">
          <div className="eyebrow">
            <Icon name="clipboard" size={14} />
            Issue #{claim.issue}
            {claim.source_commit && <span className="mono-chip">base {claim.source_commit}</span>}
          </div>
          <h2>{claim.title}</h2>
          <div className="meta-row">
            <span>
              <Icon name="user" size={14} /> 提出者 {claim.author ?? "—"}
            </span>
            {claim.labels.map((label) => (
              <Badge key={label} tone="neutral">
                {label}
              </Badge>
            ))}
            <Badge tone={claim.state === "open" ? "success" : "neutral"} dot>
              {claim.state ?? "未知状态"}
            </Badge>
          </div>
          <div className="claim-status-box">
            <div className="claim-status-label">当前认领状态</div>
            <div className="claim-status-text">{claim.claim_status || "—"}</div>
          </div>
        </div>
        <div className="claim-hero-side">
          <div className="hero-progress-card">
            <div className="progress-row-head">
              <span>Gate 台账进度</span>
              <strong>
                {claim.gate_progress.confirmed} / {claim.gate_progress.total}
              </strong>
            </div>
            <ProgressBar
              value={claim.gate_progress.confirmed}
              total={claim.gate_progress.total}
            />
            {claim.pr_gate_progress && claim.pr_gate_progress.total > 0 && (
              <div className="hero-progress-pr">
                <div className="progress-row-head">
                  <span>
                    PR 流程进度（{claim.pr_gates[0]?.id}–{claim.pr_gates[claim.pr_gates.length - 1]?.id}）
                  </span>
                  <strong>
                    {claim.pr_gate_progress.confirmed} / {claim.pr_gate_progress.total}
                  </strong>
                </div>
                <ProgressBar
                  value={claim.pr_gate_progress.confirmed}
                  total={claim.pr_gate_progress.total}
                />
              </div>
            )}
            <div className="hero-progress-meta">
              <span>已确认 {claim.gate_progress.confirmed}</span>
              <span>待确认 {claim.gate_progress.pending}</span>
              <span>应用内确认记录 {claim.confirmations.length}</span>
              {claim.pr_gate_progress && claim.pr_gate_progress.total > 0 && (
                <span>PR 确认记录 {claim.pr_confirmations.length}</span>
              )}
            </div>
          </div>
          {claim.deadline && (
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
          {!humanFilled && (
            <button
              type="button"
              className="mini-alert mini-alert-warning"
              onClick={() => setTab("understanding")}
            >
              <Icon name="alert" size={16} />
              <span>
                <strong>理解验收待完成：</strong>
                AI 标准答案 <code>{humanDoc?.name ?? "05-ai-standard-answer.md"}</code>{" "}
                尚未补全或仍含占位注释。
              </span>
              <Icon name="chevronRight" size={15} />
            </button>
          )}
          {humanFilled && !gate1Confirmed && (
            <button
              type="button"
              className="mini-alert mini-alert-warning"
              onClick={() => setTab("understanding")}
            >
              <Icon name="alert" size={16} />
              <span>
                <strong>理解确认待完成：</strong>
                AI 标准答案已生成；请完整阅读 <code>05-ai-standard-answer.md</code>{" "}
                与依据，有疑问先提出，理解后在 Gate 1 记录人工理解确认。
              </span>
              <Icon name="chevronRight" size={15} />
            </button>
          )}
          {humanFilled && gate1Confirmed && (
            <div className="mini-alert mini-alert-success">
              <Icon name="check" size={16} />
              <span>
                Gate 1 人工理解确认已完成；含占位注释的理解笔记{" "}
                {understandingDraftCount} 篇。
              </span>
            </div>
          )}
        </div>
      </section>

      <div className="tab-bar" role="tablist" aria-label="认领档案内容">
        {tabs.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={tab === item.key}
            className={`tab-btn${tab === item.key ? " is-active" : ""}`}
            onClick={() => setTab(item.key)}
          >
            <Icon name={item.icon} size={16} />
            <span>{item.label}</span>
            {typeof item.count === "number" && (
              <span className="tab-count">{item.count}</span>
            )}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="detail-grid">
          <div className="detail-main">
            <section className="card">
              <div className="card-header">
                <div>
                  <div className="card-eyebrow">Gate Ledger</div>
                  <h3 className="card-title">Gate 台账（0–14）</h3>
                </div>
                <span className="muted small">应用内确认只写独立 data/，不改档案/GitHub</span>
              </div>
              <div className="gate-ledger">
                {claim.gates.map((gate) => (
                  <GateRow
                    key={gate.gate}
                    gate={gate}
                    title={gateTitles[gate.gate]}
                    onConfirm={() => setConfirmTarget({ kind: "gate", gate })}
                  />
                ))}
              </div>

              {claim.pr_gates.length > 0 && (
                <>
                  <div className="ledger-divider" />
                  <div className="ledger-subhead">
                    <div>
                      <div className="card-eyebrow">Pull Request Ledger</div>
                      <h4>
                        PR 流程台账（{claim.pr_gates[0].id}–
                        {claim.pr_gates[claim.pr_gates.length - 1].id}）
                      </h4>
                      <p>
                        独立于 Gate 0–14 的 PR 完整路径：去重、分支与实现、提交与创建 PR、CI 与
                        review 迭代、合并后复盘。确认同样只写入应用自己的 data/。
                      </p>
                    </div>
                    <span className="section-count">
                      {claim.pr_gate_progress.confirmed} / {claim.pr_gate_progress.total}
                    </span>
                  </div>
                  <div className="gate-ledger pr-gate-ledger">
                    {claim.pr_gates.map((gate) => (
                      <PrGateRow
                        key={gate.id}
                        gate={gate}
                        onConfirm={() => setConfirmTarget({ kind: "pr", gate })}
                      />
                    ))}
                  </div>
                </>
              )}
            </section>

            <details className="card raw-doc">
              <summary>
                <span>
                  <Icon name="files" size={16} /> 查看 claims/{claim.issue}/README.md 原文
                </span>
                <CopyButton text={claim.readme} label="复制 README" />
              </summary>
              <div className="raw-doc-body">
                <MarkdownView content={claim.readme} />
              </div>
            </details>
          </div>

          <aside className="detail-side">
            <section className="card">
              <div className="card-header">
                <div>
                  <div className="card-eyebrow">Claim Metadata</div>
                  <h3 className="card-title">认领信息</h3>
                </div>
              </div>
              <dl className="kv-list">
                {Object.entries(claim.metadata)
                  .filter(([key]) => key !== "标题")
                  .map(([key, value]) => (
                    <div key={key} className="kv-row">
                      <dt>{key}</dt>
                      <dd>{value || "—"}</dd>
                    </div>
                  ))}
              </dl>
            </section>

            <section className="card">
              <div className="card-header">
                <div>
                  <div className="card-eyebrow">Upstream Snapshot</div>
                  <h3 className="card-title">上游摘要</h3>
                </div>
              </div>
              {claim.upstream.issue ? (
                <dl className="kv-list">
                  <div className="kv-row">
                    <dt>状态</dt>
                    <dd>{claim.upstream.issue.state ?? "—"}</dd>
                  </div>
                  <div className="kv-row">
                    <dt>Assignees</dt>
                    <dd>
                      {claim.upstream.issue.assignees.filter(Boolean).join("、") || "无"}
                    </dd>
                  </div>
                  <div className="kv-row">
                    <dt>Labels</dt>
                    <dd>{claim.upstream.issue.labels.join("、") || "无"}</dd>
                  </div>
                  <div className="kv-row">
                    <dt>评论数（快照）</dt>
                    <dd>{claim.upstream.issue.comments_count ?? "—"}</dd>
                  </div>
                  <div className="kv-row">
                    <dt>创建 / 更新</dt>
                    <dd>
                      {formatDateTime(claim.upstream.issue.created_at)}
                      <br />
                      {formatDateTime(claim.upstream.issue.updated_at)}
                    </dd>
                  </div>
                  {claim.upstream.snapshots.length > 0 && (
                    <div className="kv-row">
                      <dt>后续快照</dt>
                      <dd>{claim.upstream.snapshots.map((s) => s.name).join("、")}</dd>
                    </div>
                  )}
                </dl>
              ) : (
                <p className="muted">未找到 upstream/issue.json。</p>
              )}
              <a
                href={claim.html_url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary btn-block btn-sm"
              >
                <Icon name="external" size={14} />
                打开上游 issue 与评论
              </a>
            </section>

            <section className="card">
              <div className="card-header">
                <div>
                  <div className="card-eyebrow">Archive Index</div>
                  <h3 className="card-title">档案文件</h3>
                </div>
                <span className="section-count">{claim.files.length}</span>
              </div>
              <details className="file-list-details">
                <summary>展开只读文件清单</summary>
                <ul className="file-list">
                  {claim.files.map((file) => (
                    <li key={file.path}>
                      <span className="file-path">{file.path}</span>
                      <span className="file-size">{formatBytes(file.size)}</span>
                    </li>
                  ))}
                </ul>
              </details>
              {claim.local_drafts.length > 0 && (
                <div className="inline-note">
                  <Icon name="pen" size={15} />
                  归档目录另有 {claim.local_drafts.length} 份本地草稿。
                </div>
              )}
            </section>
          </aside>
        </div>
      )}

      {tab === "understanding" && (
        <div className="understanding-layout">
          <aside className="card doc-nav">
            <div className="card-eyebrow">Gate 1 / 7 / 9</div>
            <h3 className="doc-nav-title">理解链路文档</h3>
            <div className="doc-nav-list">
              {claim.understanding.map((doc, index) => (
                <button
                  key={doc.name}
                  type="button"
                  className={`doc-nav-item${selectedDoc === doc.name ? " is-active" : ""}`}
                  onClick={() => setSelectedDoc(doc.name)}
                >
                  <span className="doc-nav-index">{String(index).padStart(2, "0")}</span>
                  <span className="doc-nav-text">
                    <span className="doc-nav-name">{doc.title}</span>
                    <span className="doc-nav-file">{doc.name}</span>
                  </span>
                  {doc.human_required && <span className="doc-dot doc-dot-amber" title="需人工阅读确认" />}
                  {!doc.filled && !doc.human_required && (
                    <span className="doc-dot doc-dot-muted" title="含模板占位注释" />
                  )}
                </button>
              ))}
            </div>
            {claim.understanding.length === 0 && (
              <p className="muted small">尚未创建 understanding/ 文档。</p>
            )}
          </aside>

          <div className="doc-viewer">
            {selectedDocData ? (
              <article className="card doc-viewer-card">
                <div className="doc-viewer-head">
                  <div>
                    <div className="card-eyebrow">
                      {selectedDocData.name}
                      {selectedDocData.human_required && (
                        <Badge tone="warning">AI 标准答案 · 需人工理解确认</Badge>
                      )}
                      {!selectedDocData.filled && !selectedDocData.human_required && (
                        <Badge tone="neutral">含占位注释</Badge>
                      )}
                    </div>
                    <h3>{selectedDocData.title}</h3>
                  </div>
                  <CopyButton text={selectedDocData.content} label="复制文档" />
                </div>
                {selectedDocData.human_required && (
                  <div className="notice notice-warning notice-inline">
                    <Icon name="user" size={17} />
                    <div>
                      本文件是理解验收的 <strong>AI 标准答案</strong>
                      （逐条回答 7 个理解问题并附依据，区分事实 / 推断 / 未验证）。
                      请完整阅读并核对；有疑问先提出，理解后由你明确确认。
                      <strong>确认不等于点同意</strong>，而是确认已理解并愿意负责；人工确认记录在 Gate 1 中。
                    </div>
                  </div>
                )}
                {!selectedDocData.filled && !selectedDocData.human_required && (
                  <div className="inline-note">
                    <Icon name="info" size={15} />
                    文档中仍包含模板占位注释，可能尚未补充完整；请以人工确认为准。
                  </div>
                )}
                <MarkdownView content={selectedDocData.content} />
              </article>
            ) : (
              <EmptyState
                icon="note"
                title="暂无理解笔记"
                description="Gate 1 的 00–08 文档会显示在这里。"
              />
            )}
          </div>
        </div>
      )}

      {tab === "discussion" && (
        <div className="detail-grid">
          <div className="detail-main">
            {claim.upstream.issue && (
              <section className="card issue-card">
                <div className="card-header">
                  <div className="comment-head">
                    <span className="avatar">{initials(claim.upstream.issue.author)}</span>
                    <div>
                      <div className="comment-author">
                        {claim.upstream.issue.author ?? "—"}
                        <Badge tone="neutral">issue 作者</Badge>
                      </div>
                      <div className="comment-time">
                        创建于 {formatDateTime(claim.upstream.issue.created_at)} · 更新于{" "}
                        {formatDateTime(claim.upstream.issue.updated_at)}
                      </div>
                    </div>
                  </div>
                  <a
                    href={claim.upstream.issue.html_url ?? claim.html_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-ghost btn-sm"
                  >
                    <Icon name="external" size={14} />
                    原文
                  </a>
                </div>
                <MarkdownView content={claim.upstream.issue.body || "（无正文）"} />
              </section>
            )}

            <section className="card">
              <div className="card-header">
                <div>
                  <div className="card-eyebrow">Comments</div>
                  <h3 className="card-title">上游评论</h3>
                </div>
                <label className="toggle-label">
                  <input
                    type="checkbox"
                    checked={showBots}
                    onChange={(event) => setShowBots(event.target.checked)}
                  />
                  显示机器人评论
                </label>
              </div>
              <div className="comment-list">
                {claim.upstream.comments
                  .filter((comment) => showBots || !comment.is_bot)
                  .map((comment) => (
                    <CommentCard key={comment.id} comment={comment} />
                  ))}
              </div>
              {!showBots &&
                claim.upstream.comments.some((comment) => comment.is_bot) && (
                  <div className="inline-note">
                    <Icon name="info" size={15} />
                    已隐藏机器人自动评论；勾选上方开关可查看。
                  </div>
                )}
            </section>
          </div>

          <aside className="detail-side">
            <section className="card timeline-card">
              <div className="card-header">
                <div>
                  <div className="card-eyebrow">Timeline</div>
                  <h3 className="card-title">上游时间线</h3>
                </div>
                <span className="section-count">{claim.upstream.timeline.length}</span>
              </div>
              <ul className="timeline-list">
                {claim.upstream.timeline.map((event, index) => (
                  <TimelineRow key={`${event.event}-${event.created_at}-${index}`} event={event} />
                ))}
              </ul>
            </section>
          </aside>
        </div>
      )}

      {tab === "claim-comment" && (
        <div className="page-stack">
          {claim.comments.length === 0 || !selectedCommentSet || !selectedCommentFile ? (
            <EmptyState
              icon="message"
              title="暂无认领评论归档"
              description="comments/comment-<id>/ 下的中英文版本与差异会显示在这里。"
            />
          ) : (
            <>
              <div className="card comment-meta-card">
                <div className="card-header">
                  <div>
                    <div className="card-eyebrow">Archived Comment</div>
                    <h3 className="card-title">认领评论归档</h3>
                  </div>
                  {claim.comments.length > 1 && (
                    <select
                      className="select-input"
                      value={selectedCommentSet.directory}
                      onChange={(event) => {
                        const nextDir = event.target.value;
                        setSelectedComment(nextDir);
                        const nextSet = claim.comments.find((set) => set.directory === nextDir);
                        const nextFile =
                          nextSet?.files.find((file) => file.name === "v2-current.en.md") ??
                          nextSet?.files[0];
                        setSelectedFile(nextFile?.name ?? null);
                      }}
                    >
                      {claim.comments.map((set) => (
                        <option key={set.directory} value={set.directory}>
                          {set.directory}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                <div className="comment-meta-grid">
                  {claim.comments[0] && claim.comments[0].directory === selectedCommentSet.directory && (
                    <>
                      <div>
                        <span className="meta-label">评论 ID</span>
                        <span className="mono">{String(selectedCommentSet.meta.comment_id ?? "—")}</span>
                      </div>
                      <div>
                        <span className="meta-label">作者</span>
                        <span>{String(selectedCommentSet.meta.author ?? "—")}</span>
                      </div>
                      <div>
                        <span className="meta-label">创建 / 最后编辑</span>
                        <span>
                          {formatDateTime(String(selectedCommentSet.meta.created_at ?? ""))} /{" "}
                          {formatDateTime(String(selectedCommentSet.meta.updated_at ?? ""))}
                        </span>
                      </div>
                      <div>
                        <span className="meta-label">原文链接</span>
                        {typeof selectedCommentSet.meta.comment_url === "string" && (
                          <a
                            href={selectedCommentSet.meta.comment_url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {selectedCommentSet.meta.comment_url}
                            <Icon name="external" size={12} />
                          </a>
                        )}
                      </div>
                    </>
                  )}
                  <div className="comment-meta-note">
                    <Icon name="info" size={15} />
                    <span>
                      {String(
                        selectedCommentSet.meta.note ??
                          "归档内容按原样保存；版本差异与中英文对照仅供理解，不改变 GitHub 上的正式文本。",
                      )}
                    </span>
                  </div>
                  {typeof selectedCommentSet.meta.current_body_sha256 === "string" && (
                    <div className="sha-row">
                      <span className="meta-label">当前正文 SHA-256</span>
                      <code className="sha-code">{selectedCommentSet.meta.current_body_sha256}</code>
                    </div>
                  )}
                </div>
              </div>

              <div className="card comment-file-card">
                <div className="file-tab-bar">
                  {selectedCommentSet.files.map((file) => (
                    <button
                      key={file.name}
                      type="button"
                      className={`file-tab${selectedCommentFile.name === file.name ? " is-active" : ""}`}
                      onClick={() => setSelectedFile(file.name)}
                    >
                      {COMMENT_FILE_LABELS[file.name] ?? file.name}
                    </button>
                  ))}
                </div>
                <div className="file-content-head">
                  <div>
                    <span className="mono">{selectedCommentFile.name}</span>
                    {selectedCommentFile.had_bom && (
                      <Badge tone="warning">含 BOM（原样归档）</Badge>
                    )}
                    <span className="muted small">
                      {formatBytes(selectedCommentFile.size)}
                    </span>
                  </div>
                  <CopyButton text={selectedCommentFile.content} label="复制文件内容" />
                </div>
                {selectedCommentFile.had_bom && (
                  <div className="inline-note">
                    <Icon name="info" size={15} />
                    该文件在 GitHub 上的原文开头含不可见 BOM（<code>U+FEFF</code>）。
                    页面显示时已隐藏 BOM，归档文件与 SHA-256 保留原始字节。是否编辑去除属于新的对外发布，需人工确认。
                  </div>
                )}
                {selectedCommentFile.binary ? (
                  <p className="muted">二进制文件，不在页面中预览。</p>
                ) : /\.(diff|json)$/.test(selectedCommentFile.name) ? (
                  <pre className="raw-block">
                    <code>{selectedCommentFile.content}</code>
                  </pre>
                ) : (
                  <MarkdownView content={selectedCommentFile.content} />
                )}
              </div>
            </>
          )}
        </div>
      )}

      {tab === "provenance" && (
        <div className="page-stack">
          <div className="notice notice-info">
            <Icon name="list" size={18} />
            <div>
              <strong>追加式溯源日志：</strong>
              <code>provenance.jsonl</code> 每行一条 JSON，只增不改。以下按 seq 展示全部事件（当前{" "}
              {claim.provenance.length} 条）。
            </div>
          </div>
          {claim.provenance.length === 0 ? (
            <EmptyState icon="list" title="暂无溯源事件" />
          ) : (
            <div className="provenance-list">
              {claim.provenance.map((event, index) => (
                <ProvenanceCard
                  key={`${event.seq ?? index}-${event.event ?? "event"}`}
                  event={event}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {confirmTarget && (
        <GateConfirmModal
          issue={claim.issue}
          target={confirmTarget}
          gateTitle={
            confirmTarget.kind === "pr"
              ? confirmTarget.gate.title
              : gateTitles[confirmTarget.gate.gate] ?? "未命名 Gate"
          }
          onClose={() => setConfirmTarget(null)}
          onConfirmed={(updatedClaim) => {
            setClaim(updatedClaim);
            setConfirmTarget(null);
          }}
        />
      )}
    </div>
  );
}

function GateRow({
  gate,
  title,
  onConfirm,
}: {
  gate: ClaimGate;
  title?: string;
  onConfirm: () => void;
}) {
  const tone =
    gate.status === "confirmed_app"
      ? "success"
      : gate.status === "confirmed_archive"
        ? "info"
        : "neutral";
  const label =
    gate.status === "confirmed_app"
      ? "应用内已确认"
      : gate.status === "confirmed_archive"
        ? "档案已记录"
        : "待确认";

  return (
    <div className={`gate-row gate-row-${gate.status}`}>
      <div className="gate-row-number">{gate.gate}</div>
      <div className="gate-row-body">
        <div className="gate-row-head">
          <div className="gate-row-title">
            <strong>{title ?? `Gate ${gate.gate}`}</strong>
            <span className="gate-row-sub">Gate {gate.gate}</span>
          </div>
          <div className="gate-row-actions">
            <Badge tone={tone} dot>
              {label}
            </Badge>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onConfirm}>
              <Icon name="check" size={14} />
              {gate.status === "pending" ? "记录人工确认" : "追加确认记录"}
            </button>
          </div>
        </div>
        {(gate.readme_text || gate.checked_in_archive) && (
          <div className="gate-row-desc">
            {gate.checked_in_archive && <Badge tone="success">档案勾选</Badge>}
            <span>{gate.readme_text || "档案中已勾选确认"}</span>
          </div>
        )}
        {gate.confirmations.length > 0 && (
          <div className="gate-confirmations">
            {gate.confirmations.map((confirmation) => (
              <ConfirmationNote key={confirmation.id} confirmation={confirmation} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function PrGateRow({
  gate,
  onConfirm,
}: {
  gate: ClaimPrGate;
  onConfirm: () => void;
}) {
  const tone = gate.status === "confirmed_app" ? "success" : "neutral";
  const label = gate.status === "confirmed_app" ? "应用内已确认" : "待确认";

  return (
    <div className={`gate-row gate-row-${gate.status} gate-row-pr`}>
      <div className="gate-row-number gate-row-number-pr">{gate.id}</div>
      <div className="gate-row-body">
        <div className="gate-row-head">
          <div className="gate-row-title">
            <strong>{gate.title}</strong>
            <span className="gate-row-sub">
              {gate.id} · PR 阶段 {gate.stage} · {gate.stage_title}
            </span>
          </div>
          <div className="gate-row-actions">
            <Badge tone={tone} dot>
              {label}
            </Badge>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onConfirm}>
              <Icon name="check" size={14} />
              {gate.status === "pending" ? "记录人工确认" : "追加确认记录"}
            </button>
          </div>
        </div>
        {gate.confirmations.length > 0 && (
          <div className="gate-confirmations">
            {gate.confirmations.map((confirmation) => (
              <ConfirmationNote key={confirmation.id} confirmation={confirmation} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function ConfirmationNote({
  confirmation,
}: {
  confirmation: GateConfirmation | PrGateConfirmation;
}) {
  return (
    <div className="confirmation-note">
      <Icon name="check" size={15} />
      <div>
        <div className="confirmation-meta">
          <strong>{confirmation.confirmed_by}</strong>
          <time>{formatDateTime(confirmation.created_at)}</time>
        </div>
        <p>{confirmation.note || "（未填写备注）"}</p>
      </div>
    </div>
  );
}

function GateConfirmModal({
  issue,
  target,
  gateTitle,
  onClose,
  onConfirmed,
}: {
  issue: string;
  target: ConfirmTarget;
  gateTitle: string;
  onClose: () => void;
  onConfirmed: (claim: ClaimDetail) => void;
}) {
  const toast = useToast();
  const [confirmedBy, setConfirmedBy] = useState("");
  const [note, setNote] = useState("");
  const [ack, setAck] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const gateLabel =
    target.kind === "pr" ? target.gate.id : `Gate ${target.gate.gate}`;
  const contextText =
    target.kind === "gate" ? target.gate.readme_text : "";

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!confirmedBy.trim()) {
      setError("请填写确认人（你的名字或 GitHub 账号）。");
      return;
    }
    if (note.trim().length < 4) {
      setError("请写下本次确认的要点（至少 4 个字）；可引用或概括 AI 标准答案，也欢迎用自己的话说明。");
      return;
    }
    if (!ack) {
      setError("请先勾选确认声明：你理解并愿意对这次确认负责。");
      return;
    }
    setSubmitting(true);
    try {
      const result =
        target.kind === "pr"
          ? await api.confirmPrGate(issue, target.gate.id, confirmedBy, note)
          : await api.confirmGate(issue, target.gate.gate, confirmedBy, note);
      toast.push(`已记录 ${gateLabel} 的人工确认（仅本地应用状态）`, "success");
      onConfirmed(result.claim);
    } catch (err) {
      setError(err instanceof Error ? err.message : "记录失败");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`记录 ${gateLabel} 人工确认`}
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <form className="modal-card" onClick={(event) => event.stopPropagation()} onSubmit={handleSubmit}>
        <div className="modal-head">
          <div>
            <div className="card-eyebrow">Human Confirmation · {gateLabel}</div>
            <h3>记录人工确认：{gateTitle}</h3>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            aria-label="关闭"
            onClick={onClose}
            disabled={submitting}
          >
            <Icon name="x" size={18} />
          </button>
        </div>
        <div className="notice notice-info notice-inline">
          <Icon name="info" size={17} />
          <div>
            本操作只写入应用自己的 <code>data/console.db</code> 并追加审计日志；
            <strong>不会修改 claims/ 档案，也不会向 GitHub 发布任何内容。</strong>
          </div>
        </div>
        {contextText && (
          <div className="modal-gate-context">
            <span className="meta-label">档案当前记录</span>
            <p>{contextText}</p>
          </div>
        )}
        <label className="field-label" htmlFor="gate-confirmed-by">
          确认人 <span className="required">*</span>
        </label>
        <input
          id="gate-confirmed-by"
          className="text-input"
          value={confirmedBy}
          onChange={(event) => setConfirmedBy(event.target.value)}
          placeholder="你的名字或 GitHub 账号"
          maxLength={120}
          autoFocus
        />
        <label className="field-label" htmlFor="gate-note">
          确认要点（可引用或概括标准答案） <span className="required">*</span>
        </label>
        <textarea
          id="gate-note"
          className="text-input textarea-input"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="我确认了什么？依据是什么？还有什么不确定或待验证？"
          rows={4}
          maxLength={4000}
        />
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={ack}
            onChange={(event) => setAck(event.target.checked)}
          />
          <span>
            我理解：确认不等于点同意，而等于我已经阅读并理解相关说明 / AI
            标准答案与依据，并愿意对本次确认负责；本次确认只记录在本地应用中，任何对外发布仍需另行逐字审核。
          </span>
        </label>
        {error && (
          <div className="form-error" role="alert">
            <Icon name="alert" size={15} />
            {error}
          </div>
        )}
        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={submitting}>
            取消
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            <Icon name="check" size={16} />
            {submitting ? "正在记录…" : "记录人工确认"}
          </button>
        </div>
      </form>
    </div>
  );
}

function CommentCard({ comment }: { comment: UpstreamComment }) {
  return (
    <article className={`comment-card${comment.is_bot ? " is-bot" : ""}`}>
      <div className="comment-head">
        <span className="avatar">{initials(comment.author)}</span>
        <div>
          <div className="comment-author">
            {comment.author ?? "—"}
            {comment.is_bot && <Badge tone="neutral">bot</Badge>}
            {comment.author_association && comment.author_association !== "NONE" && (
              <Badge tone="info">{comment.author_association}</Badge>
            )}
          </div>
          <div className="comment-time">
            创建于 {formatDateTime(comment.created_at)}
            {comment.updated_at && comment.updated_at !== comment.created_at && (
              <> · 编辑于 {formatDateTime(comment.updated_at)}</>
            )}
          </div>
        </div>
      </div>
      <MarkdownView content={comment.body || "（无正文）"} compact />
      {comment.html_url && (
        <a
          href={comment.html_url}
          target="_blank"
          rel="noopener noreferrer"
          className="comment-link"
        >
          <Icon name="external" size={13} />
          在 GitHub 查看该评论
        </a>
      )}
    </article>
  );
}

function TimelineRow({ event }: { event: TimelineEvent }) {
  const isBot = (event.actor ?? "").endsWith("[bot]");
  const label = TIMELINE_EVENT_LABELS[event.event] ?? event.event;
  return (
    <li className={`timeline-row${isBot ? " is-bot" : ""}`}>
      <span className="timeline-dot" aria-hidden="true" />
      <div className="timeline-main">
        <div className="timeline-title">
          <strong>{label}</strong>
          {event.label && <Badge tone="neutral">{event.label}</Badge>}
        </div>
        <div className="timeline-meta">
          {event.actor ?? "—"} · {formatDateTime(event.created_at)}
        </div>
        {event.event === "commented" && event.body && (
          <div className="timeline-excerpt">{event.body.replace(/\s+/g, " ").slice(0, 140)}</div>
        )}
      </div>
    </li>
  );
}

function ProvenanceCard({ event }: { event: ProvenanceEvent }) {
  const extras = Object.entries(event).filter(
    ([key, value]) =>
      !PROVENANCE_HIDDEN_KEYS.has(key) &&
      value !== null &&
      value !== undefined &&
      value !== "" &&
      !(Array.isArray(value) && value.length === 0),
  );
  const time = event.observed_at_utc
    ? formatDateTime(event.observed_at_utc)
    : event.recorded_on_local_date ?? "—";
  return (
    <article className="card provenance-card">
      <div className="provenance-seq">#{event.seq ?? "?"}</div>
      <div className="provenance-body">
        <div className="provenance-head">
          <div>
            <h4>{PROVENANCE_EVENT_LABELS[event.event ?? ""] ?? event.event ?? "event"}</h4>
            <div className="provenance-meta">
              <span className="mono-chip">{event.event ?? "event"}</span>
              {event.actor && <span>操作者：{event.actor}</span>}
              <span>{time}</span>
              {event.external_writes === false && (
                <Badge tone="success">无外部写入</Badge>
              )}
              {event.external_writes === true && (
                <Badge tone="warning">有外部写入</Badge>
              )}
            </div>
          </div>
        </div>
        {event.summary && <p className="provenance-summary">{event.summary}</p>}
        {event.note && (
          <div className="provenance-note">
            <Icon name="info" size={14} />
            <span>{event.note}</span>
          </div>
        )}
        {extras.length > 0 && (
          <dl className="kv-list kv-list-compact">
            {extras.map(([key, value]) => (
              <div key={key} className="kv-row">
                <dt>{key}</dt>
                <dd className={key.includes("sha") || key.includes("file") ? "break-all" : ""}>
                  {scalarToString(value)}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </article>
  );
}
