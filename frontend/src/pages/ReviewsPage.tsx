import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api } from "../api/client";
import type { ReviewDetail, ReviewGate, ReviewSummary } from "../api/types";
import { Badge, EmptyState, ErrorBlock, LoadingBlock, ProgressBar } from "../components/Feedback";
import { Icon } from "../components/Icon";
import { useToast } from "../components/Toast";
import { formatDateTime } from "../utils/format";

const PR_REF_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$/;

interface StageGroup {
  id: string;
  title: string;
  gates: ReviewGate[];
}

function groupGates(gates: ReviewGate[]): StageGroup[] {
  const groups: StageGroup[] = [];
  for (const gate of gates) {
    const last = groups[groups.length - 1];
    if (last && last.id === gate.stage) {
      last.gates.push(gate);
    } else {
      groups.push({ id: gate.stage, title: gate.stage_title, gates: [gate] });
    }
  }
  return groups;
}

export function ReviewsPage() {
  const toast = useToast();
  const [summaries, setSummaries] = useState<ReviewSummary[] | null>(null);
  const [detail, setDetail] = useState<ReviewDetail | null>(null);
  const [activeRef, setActiveRef] = useState<string | null>(null);
  const [newRef, setNewRef] = useState("");
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [modalGate, setModalGate] = useState<ReviewGate | null>(null);

  const refreshSummaries = useCallback(async () => {
    const items = await api.reviews();
    setSummaries(items);
  }, []);

  const openReview = useCallback(async (ref: string) => {
    setDetailLoading(true);
    setDetailError(null);
    try {
      const data = await api.review(ref);
      setDetail(data);
      setActiveRef(data.pr_ref);
      setNewRef(data.pr_ref);
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : "加载 Review 台账失败");
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const items = await api.reviews();
        if (cancelled) return;
        setSummaries(items);
        if (items.length > 0) {
          await openReview(items[0].pr_ref);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "加载 Review 列表失败");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [openReview]);

  async function handleOpen(event: FormEvent) {
    event.preventDefault();
    const ref = newRef.trim();
    if (!ref) {
      toast.push("请输入 PR 编号或标识，例如 75001 或 pr-75001", "error");
      return;
    }
    if (!PR_REF_RE.test(ref)) {
      toast.push("PR 标识只能包含字母、数字、点、下划线和连字符，最长 40 个字符", "error");
      return;
    }
    await openReview(ref);
  }

  async function handleConfirmed(updated: ReviewDetail) {
    setDetail(updated);
    setActiveRef(updated.pr_ref);
    setModalGate(null);
    try {
      await refreshSummaries();
    } catch {
      toast.push("台账已更新，但左侧列表刷新失败，请稍后重试", "info");
    }
  }

  if (loading && !summaries) return <LoadingBlock label="正在读取 Review 台账…" />;
  if (error && !summaries) return <ErrorBlock message={error} onRetry={() => void refreshSummaries()} />;

  return (
    <div className="page-stack">
      <div className="notice notice-info">
        <Icon name="info" size={18} />
        <div>
          <strong>模块三边界：</strong>
          这里只记录审核他人 PR 的 RV-0–RV-{detail ? detail.gates.length - 1 : "…"} 人工确认与台账，
          只写入应用自己的 <code>data/console.db</code>；<strong>不会访问 GitHub、不会替你发布任何 review 评论或点赞</strong>。
          所有评论草稿仍须人工逐字审核并明确同意后，由你本人在 GitHub 上发布。
        </div>
      </div>

      <div className="reviews-layout">
        <aside className="reviews-sidebar">
          <form className="card review-open-card" onSubmit={handleOpen}>
            <div className="card-eyebrow">Open a PR</div>
            <h3 className="card-title">打开 / 新建 Review 台账</h3>
            <p className="muted small">
              输入 PR 编号或简短标识（如 <code>75001</code>、<code>pr-75001</code>）。打开即预览 RV 台账，记录确认后才写入本地数据库。
            </p>
            <div className="review-open-row">
              <input
                className="text-input"
                value={newRef}
                onChange={(event) => setNewRef(event.target.value)}
                placeholder="例如 75001"
                maxLength={40}
                aria-label="PR 标识"
              />
              <button type="submit" className="btn btn-primary">
                打开
              </button>
            </div>
          </form>

          <div className="card review-list-card">
            <div className="card-header">
              <div>
                <div className="card-eyebrow">Tracked Reviews</div>
                <h3 className="card-title">跟踪中的 PR</h3>
              </div>
              <span className="section-count">{summaries?.length ?? 0}</span>
            </div>
            {!summaries || summaries.length === 0 ? (
              <p className="muted small review-list-empty">
                还没有记录。打开一个 PR 标识并记录第一条 RV 确认后，它会出现在这里。
              </p>
            ) : (
              <div className="review-list">
                {summaries.map((item) => (
                  <button
                    key={item.pr_ref}
                    type="button"
                    className={`review-list-item${activeRef === item.pr_ref ? " is-active" : ""}`}
                    onClick={() => void openReview(item.pr_ref)}
                  >
                    <div className="review-list-top">
                      <span className="review-list-ref">PR {item.pr_ref}</span>
                      <span className="review-list-progress">
                        {item.gate_progress.confirmed}/{item.gate_progress.total}
                      </span>
                    </div>
                    <div className="review-list-meta">
                      最近：{item.last_confirmation.gate_id} · {item.last_confirmation.confirmed_by}
                    </div>
                    <div className="review-list-time">
                      {formatDateTime(item.last_confirmation.created_at)}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </aside>

        <div className="reviews-main">
          {detailLoading && !detail && <LoadingBlock label="正在加载 Review 台账…" />}
          {detailError && (
            <ErrorBlock
              message={detailError}
              onRetry={activeRef ? () => void openReview(activeRef) : undefined}
            />
          )}
          {!detail && !detailLoading && !detailError && (
            <EmptyState
              icon="eye"
              title="打开一个 PR 开始记录"
              description="在左侧输入 PR 编号或简短标识，即可查看 RV-0–RV-11 审核清单并记录人工确认。"
            />
          )}
          {detail && (
            <>
              <section className="card review-hero">
                <div>
                  <div className="card-eyebrow">Module 3 · Review Others&apos; PRs · RV Ledger</div>
                  <h2>PR {detail.pr_ref}</h2>
                  <p className="muted small">
                    {detail.flow_title} · 先独立理解，再写判断；评论发布前必须逐字审核。
                  </p>
                </div>
                <div className="review-hero-progress">
                  <div className="progress-row-head">
                    <span>RV 台账进度</span>
                    <strong>
                      {detail.gate_progress.confirmed} / {detail.gate_progress.total}
                    </strong>
                  </div>
                  <ProgressBar
                    value={detail.gate_progress.confirmed}
                    total={detail.gate_progress.total}
                  />
                  <div className="hero-progress-meta">
                    <span>已确认 {detail.gate_progress.confirmed}</span>
                    <span>待确认 {detail.gate_progress.pending}</span>
                    <span>确认记录 {detail.confirmations.length}</span>
                  </div>
                </div>
              </section>

              <section className="card review-gates-card">
                <div className="card-header">
                  <div>
                    <div className="card-eyebrow">Review Gates</div>
                    <h3 className="card-title">
                      RV-0–RV-{detail.gates.length - 1} 人工确认
                    </h3>
                  </div>
                  <span className="muted small">应用内确认只写独立 data/，不改档案/GitHub</span>
                </div>
                {detail.gates.length === 0 ? (
                  <p className="muted">
                    当前方法论文档未包含第 10 节 RV 流程，无法记录 Review 台账。
                  </p>
                ) : (
                  groupGates(detail.gates).map((stage) => (
                    <div key={stage.id} className="rv-stage-group">
                      <div className="rv-stage-title">
                        <span className="stage-letter stage-letter-rv">RV {stage.id}</span>
                        <span>{stage.title}</span>
                      </div>
                      <div className="gate-ledger pr-gate-ledger">
                        {stage.gates.map((gate) => (
                          <ReviewGateRow
                            key={gate.id}
                            gate={gate}
                            onConfirm={() => setModalGate(gate)}
                          />
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </section>
            </>
          )}
        </div>
      </div>

      {modalGate && detail && (
        <RvConfirmModal
          prRef={detail.pr_ref}
          gate={modalGate}
          flowTitle={detail.flow_title}
          onClose={() => setModalGate(null)}
          onConfirmed={(updated) => void handleConfirmed(updated)}
        />
      )}
    </div>
  );
}

function ReviewGateRow({
  gate,
  onConfirm,
}: {
  gate: ReviewGate;
  onConfirm: () => void;
}) {
  const confirmed = gate.status === "confirmed_app";
  return (
    <div className={`gate-row gate-row-${gate.status} gate-row-pr`}>
      <div className="gate-row-number gate-row-number-rv">{gate.id}</div>
      <div className="gate-row-body">
        <div className="gate-row-head">
          <div className="gate-row-title">
            <strong>{gate.title}</strong>
            <span className="gate-row-sub">
              {gate.id} · RV 阶段 {gate.stage}
            </span>
          </div>
          <div className="gate-row-actions">
            <Badge tone={confirmed ? "success" : "neutral"} dot>
              {confirmed ? "应用内已确认" : "待确认"}
            </Badge>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onConfirm}>
              <Icon name="check" size={14} />
              {confirmed ? "追加确认记录" : "记录人工确认"}
            </button>
          </div>
        </div>
        {gate.confirmations.length > 0 && (
          <div className="gate-confirmations">
            {gate.confirmations.map((confirmation) => (
              <div key={confirmation.id} className="confirmation-note">
                <Icon name="check" size={15} />
                <div>
                  <div className="confirmation-meta">
                    <strong>{confirmation.confirmed_by}</strong>
                    <time>{formatDateTime(confirmation.created_at)}</time>
                  </div>
                  <p>{confirmation.note || "（未填写备注）"}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function RvConfirmModal({
  prRef,
  gate,
  flowTitle,
  onClose,
  onConfirmed,
}: {
  prRef: string;
  gate: ReviewGate;
  flowTitle: string;
  onClose: () => void;
  onConfirmed: (review: ReviewDetail) => void;
}) {
  const toast = useToast();
  const [confirmedBy, setConfirmedBy] = useState("");
  const [note, setNote] = useState("");
  const [ack, setAck] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!confirmedBy.trim()) {
      setError("请填写确认人（你的名字或 GitHub 账号）。");
      return;
    }
    if (note.trim().length < 4) {
      setError("请写下本次确认的要点（至少 4 个字），而不是只点同意。");
      return;
    }
    if (!ack) {
      setError("请先勾选确认声明：你理解并愿意对这次确认负责。");
      return;
    }
    setSubmitting(true);
    try {
      const result = await api.confirmRvGate(prRef, gate.id, confirmedBy, note);
      toast.push(`已记录 ${gate.id} 的人工确认（仅本地应用状态）`, "success");
      onConfirmed(result.review);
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
      aria-label={`记录 ${gate.id} 人工确认`}
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <form
        className="modal-card"
        onClick={(event) => event.stopPropagation()}
        onSubmit={handleSubmit}
      >
        <div className="modal-head">
          <div>
            <div className="card-eyebrow">
              Human Confirmation · {gate.id} · PR {prRef}
            </div>
            <h3>记录人工确认：{gate.title}</h3>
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
            {flowTitle && <span>{flowTitle} · </span>}
            本操作只写入应用自己的 <code>data/console.db</code> 并追加审计日志；
            <strong>不会向 GitHub 发布任何评论、review 或点赞。</strong>
          </div>
        </div>
        <div className="modal-gate-context">
          <span className="meta-label">对应阶段</span>
          <p>
            RV 阶段 {gate.stage} · {gate.stage_title}
          </p>
        </div>
        <label className="field-label" htmlFor="rv-confirmed-by">
          确认人 <span className="required">*</span>
        </label>
        <input
          id="rv-confirmed-by"
          className="text-input"
          value={confirmedBy}
          onChange={(event) => setConfirmedBy(event.target.value)}
          placeholder="你的名字或 GitHub 账号"
          maxLength={120}
          autoFocus
        />
        <label className="field-label" htmlFor="rv-note">
          确认要点 <span className="required">*</span>
        </label>
        <textarea
          id="rv-note"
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
            我理解：确认不等于点同意，而等于我已经阅读并理解相关材料与依据，并愿意对本次确认负责；
            本次确认只记录在本地应用中，任何 review 评论发布前仍需另行逐字审核并明确同意。
          </span>
        </label>
        {error && (
          <div className="form-error" role="alert">
            <Icon name="alert" size={15} />
            {error}
          </div>
        )}
        <div className="modal-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            disabled={submitting}
          >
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
