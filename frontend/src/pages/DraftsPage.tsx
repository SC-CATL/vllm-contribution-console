import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import { api } from "../api/client";
import type {
  Draft,
  DraftKind,
  DraftStatus,
  LanguageCheckResult,
  LanguageFinding,
} from "../api/types";
import { CopyButton } from "../components/CopyButton";
import { Badge, ErrorBlock, LoadingBlock } from "../components/Feedback";
import { Icon } from "../components/Icon";
import { useToast } from "../components/Toast";
import {
  DRAFT_KIND_LABELS,
  DRAFT_STATUS_LABELS,
  VERDICT_META,
  formatDateTime,
} from "../utils/format";

const DRAFT_KINDS: DraftKind[] = ["comment", "pr", "review", "other"];

function statusTone(status: DraftStatus): "neutral" | "success" | "danger" {
  if (status === "approved") return "success";
  if (status === "rejected") return "danger";
  return "neutral";
}

export function DraftsPage() {
  const toast = useToast();
  const [drafts, setDrafts] = useState<Draft[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<number | "new" | null>(null);

  const [issue, setIssue] = useState("");
  const [kind, setKind] = useState<DraftKind>("comment");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [check, setCheck] = useState<LanguageCheckResult | null>(null);
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [reviewer, setReviewer] = useState("");
  const [reviewNote, setReviewNote] = useState("");
  const [deciding, setDeciding] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const checkSeq = useRef(0);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const items = await api.drafts();
      setDrafts(items);
      setSelectedId((current) => {
        if (current === "new") return "new";
        if (typeof current === "number" && items.some((item) => item.id === current)) {
          return current;
        }
        return items[0]?.id ?? "new";
      });
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "加载草稿失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (selectedId === "new") {
      setIssue("");
      setKind("comment");
      setTitle("");
      setBody("");
      setCheck(null);
      setCheckError(null);
      setReviewer("");
      setReviewNote("");
      return;
    }
    if (typeof selectedId === "number" && drafts) {
      const draft = drafts.find((item) => item.id === selectedId);
      if (draft) {
        setIssue(draft.issue);
        setKind(draft.kind);
        setTitle(draft.title);
        setBody(draft.body);
        setCheck(draft.language_check);
        setCheckError(null);
        setReviewer(draft.reviewer || "");
        setReviewNote("");
      }
    }
  }, [selectedId, drafts]);

  useEffect(() => {
    const seq = ++checkSeq.current;
    if (!body.trim()) {
      setCheck(null);
      setChecking(false);
      setCheckError(null);
      return;
    }
    setChecking(true);
    const timer = window.setTimeout(async () => {
      try {
        const result = await api.languageCheck(body, kind);
        if (seq !== checkSeq.current) return;
        setCheck(result);
        setCheckError(null);
      } catch (err) {
        if (seq !== checkSeq.current) return;
        setCheckError(err instanceof Error ? err.message : "红线检查失败");
      } finally {
        if (seq === checkSeq.current) setChecking(false);
      }
    }, 450);
    return () => window.clearTimeout(timer);
  }, [body, kind]);

  const currentDraft =
    typeof selectedId === "number" && drafts
      ? drafts.find((item) => item.id === selectedId) ?? null
      : null;
  const isNew = selectedId === "new";

  function startNewDraft() {
    setSelectedId("new");
    setIssue("");
    setKind("comment");
    setTitle("");
    setBody("");
    setCheck(null);
    setCheckError(null);
    setReviewer("");
    setReviewNote("");
    textareaRef.current?.focus();
  }

  async function handleSave() {
    if (!body.trim()) {
      toast.push("请先填写草稿正文", "error");
      return;
    }
    setSaving(true);
    try {
      if (isNew) {
        const created = await api.createDraft({
          issue: issue.trim(),
          kind,
          title: title.trim(),
          body,
        });
        setDrafts((current) => [created, ...(current ?? [])]);
        setSelectedId(created.id);
        setCheck(created.language_check);
        toast.push("草稿已保存到本地应用 data/", "success");
      } else if (typeof selectedId === "number") {
        const updated = await api.updateDraft(selectedId, {
          title: title.trim(),
          kind,
          body,
        });
        setDrafts((current) =>
          (current ?? []).map((item) => (item.id === updated.id ? updated : item)),
        );
        setCheck(updated.language_check);
        toast.push("草稿已更新；审核状态已重置为草稿", "success");
      }
    } catch (err) {
      toast.push(err instanceof Error ? err.message : "保存失败", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleDecision(decision: "approved" | "rejected" | "draft") {
    if (typeof selectedId !== "number") return;
    if (decision !== "draft" && !reviewer.trim()) {
      toast.push("请填写审核人（你的名字或 GitHub 账号）", "error");
      return;
    }
    setDeciding(true);
    try {
      const updated = await api.decideDraft(selectedId, {
        decision,
        reviewer: reviewer.trim(),
        note: reviewNote.trim(),
      });
      setDrafts((current) =>
        (current ?? []).map((item) => (item.id === updated.id ? updated : item)),
      );
      toast.push(
        decision === "approved"
          ? "已记录：人工批准（仅本地审核记录，不会发布）"
          : decision === "rejected"
            ? "已记录：退回修改"
            : "已重置为草稿",
        "success",
      );
    } catch (err) {
      toast.push(err instanceof Error ? err.message : "记录审核决定失败", "error");
    } finally {
      setDeciding(false);
    }
  }

  function handleKindChange(event: ChangeEvent<HTMLSelectElement>) {
    setKind(event.target.value as DraftKind);
  }

  function focusFinding(finding: LanguageFinding) {
    const element = textareaRef.current;
    if (!element) return;
    const lines = body.split("\n");
    let index = 0;
    for (let i = 0; i < finding.line - 1 && i < lines.length; i += 1) {
      index += lines[i].length + 1;
    }
    index += Math.max(0, finding.column - 1);
    index = Math.min(index, body.length);
    const end = Math.min(body.length, index + finding.matched.length);
    element.focus();
    element.setSelectionRange(index, end);
  }

  if (loading && !drafts) return <LoadingBlock label="正在读取本地草稿…" />;
  if (loadError && !drafts) return <ErrorBlock message={loadError} onRetry={load} />;

  const verdict = check ? VERDICT_META[check.verdict] ?? VERDICT_META.review : null;

  return (
    <div className="page-stack">
      <div className="notice notice-info">
        <Icon name="info" size={18} />
        <div>
          <strong>草稿审核边界：</strong>
          草稿、红线检查结果与人工审核记录只保存在应用自己的 <code>data/console.db</code>；
          本页面<strong>不会自动发布到 GitHub</strong>。自动检查只是辅助，可能漏报或误报，最终必须由你逐字审核并明确同意后再复制使用。
        </div>
      </div>

      <div className="drafts-layout">
        <aside className="drafts-sidebar">
          <button type="button" className="btn btn-primary btn-block" onClick={startNewDraft}>
            <Icon name="plus" size={16} />
            新建草稿
          </button>
          <div className="card draft-list-card">
            <div className="draft-list-head">
              <span>本地草稿</span>
              <span className="section-count">{drafts?.length ?? 0}</span>
            </div>
            {!drafts || drafts.length === 0 ? (
              <p className="muted small draft-list-empty">
                还没有草稿。点击上方按钮创建第一条草稿。
              </p>
            ) : (
              <div className="draft-list">
                {drafts.map((draft) => (
                  <button
                    key={draft.id}
                    type="button"
                    className={`draft-item${selectedId === draft.id ? " is-active" : ""}`}
                    onClick={() => setSelectedId(draft.id)}
                  >
                    <div className="draft-item-top">
                      <span className="draft-item-title">
                        {draft.title || "（未命名草稿）"}
                      </span>
                      <Badge tone={statusTone(draft.status)}>
                        {DRAFT_STATUS_LABELS[draft.status] ?? draft.status}
                      </Badge>
                    </div>
                    <div className="draft-item-meta">
                      {draft.issue ? `#${draft.issue}` : "未关联 issue"} ·{" "}
                      {DRAFT_KIND_LABELS[draft.kind] ?? draft.kind}
                    </div>
                    <div className="draft-item-time">
                      更新于 {formatDateTime(draft.updated_at)}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </aside>

        <div className="drafts-main-grid">
          <section className="card editor-card">
            <div className="editor-head">
              <div>
                <div className="card-eyebrow">
                  {isNew ? "New Local Draft" : `Local Draft #${selectedId ?? "—"}`}
                </div>
                <h3>{isNew ? "新建草稿" : title || "（未命名草稿）"}</h3>
              </div>
              {currentDraft && (
                <Badge tone={statusTone(currentDraft.status)} dot>
                  {DRAFT_STATUS_LABELS[currentDraft.status] ?? currentDraft.status}
                </Badge>
              )}
            </div>

            <div className="editor-form-grid">
              <div className="field">
                <label htmlFor="draft-issue">关联 Issue</label>
                <input
                  id="draft-issue"
                  className="text-input"
                  value={issue}
                  onChange={(event) => setIssue(event.target.value)}
                  placeholder="例如 74917（可留空）"
                  disabled={!isNew}
                  maxLength={40}
                />
                {!isNew && <span className="field-hint">Issue 编号创建后不可修改</span>}
              </div>
              <div className="field">
                <label htmlFor="draft-kind">草稿类型</label>
                <select
                  id="draft-kind"
                  className="select-input"
                  value={kind}
                  onChange={handleKindChange}
                >
                  {DRAFT_KINDS.map((item) => (
                    <option key={item} value={item}>
                      {DRAFT_KIND_LABELS[item]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="field">
              <label htmlFor="draft-title">标题</label>
              <input
                id="draft-title"
                className="text-input"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="例如：认领评论 / PR 描述 / Review 回复"
                maxLength={300}
              />
            </div>

            <div className="body-label-row">
              <label htmlFor="draft-body">正文（发布前请逐字审核）</label>
              <div className="body-tools">
                <span className="muted small">{body.length} 字符</span>
                <CopyButton text={body} label="复制正文" />
              </div>
            </div>
            <textarea
              id="draft-body"
              ref={textareaRef}
              className="body-textarea"
              value={body}
              onChange={(event) => setBody(event.target.value)}
              placeholder="在这里粘贴或起草要发布的完整文本…"
              spellCheck={false}
            />

            <div className="editor-actions">
              <span className="editor-note">
                <Icon name="lock" size={14} />
                保存仅写本地 <code>data/</code>，不会发到 GitHub
              </span>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleSave}
                disabled={saving || !body.trim()}
              >
                <Icon name="save" size={16} />
                {saving ? "保存中…" : isNew ? "保存草稿" : "保存修改"}
              </button>
            </div>
          </section>

          <aside className="card check-panel">
            <div className="check-panel-head">
              <div>
                <div className="card-eyebrow">Language Check</div>
                <h3>红线语言检查</h3>
              </div>
              {checking ? (
                <span className="checking-indicator">
                  <span className="spinner spinner-sm" aria-hidden="true" />
                  检查中
                </span>
              ) : (
                verdict &&
                check && (
                  <Badge tone={verdict.tone} dot>
                    {verdict.label}
                  </Badge>
                )
              )}
            </div>

            {checkError && (
              <div className="form-error" role="alert">
                <Icon name="alert" size={15} />
                {checkError}
              </div>
            )}

            {!check && !checking && (
              <div className="subtle-empty">
                <Icon name="shield" size={18} />
                开始输入正文后会自动运行红线检查：命令/催促/对抗/情绪化、过度断言与敏感信息。
              </div>
            )}

            {check && (
              <>
                <div className={`verdict-box verdict-box-${check.verdict}`}>
                  <div className="verdict-score">
                    <span className="verdict-score-value">{check.score}</span>
                    <span className="verdict-score-label">语气检查分</span>
                  </div>
                  <div className="verdict-summary">
                    <div className="verdict-title">
                      {VERDICT_META[check.verdict]?.label ?? check.verdict}
                    </div>
                    <div className="verdict-counts">
                      <span className="count-error">错误 {check.summary.errors}</span>
                      <span className="count-warning">提醒 {check.summary.warnings}</span>
                      <span>@ {check.summary.mentions}</span>
                      <span>链接 {check.summary.links}</span>
                    </div>
                  </div>
                </div>

                <div className="check-disclaimer">
                  <Icon name="info" size={14} />
                  <span>{check.disclaimer}</span>
                </div>

                {check.findings.length > 0 ? (
                  <div className="check-section">
                    <h4>
                      发现的问题 <span className="section-count">{check.findings.length}</span>
                    </h4>
                    <div className="finding-list">
                      {check.findings.map((finding, index) => (
                        <button
                          key={`${finding.rule_id}-${finding.line}-${finding.column}-${index}`}
                          type="button"
                          className={`finding-card finding-${finding.severity}`}
                          onClick={() => focusFinding(finding)}
                          title="点击定位到正文对应位置"
                        >
                          <div className="finding-head">
                            <Badge tone={finding.severity === "error" ? "danger" : "warning"}>
                              {finding.category_label}
                            </Badge>
                            <span className="finding-pos">
                              第 {finding.line} 行 · 第 {finding.column} 列
                            </span>
                          </div>
                          <code className="finding-matched">{finding.matched}</code>
                          <p className="finding-message">{finding.message}</p>
                          <p className="finding-suggestion">
                            <Icon name="spark" size={13} />
                            {finding.suggestion}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  body.trim() && (
                    <div className="check-ok">
                      <Icon name="check" size={16} />
                      未检测到明显的红线表达或敏感信息。
                    </div>
                  )
                )}

                {check.suggestions.length > 0 && (
                  <div className="check-section">
                    <h4>语气与披露建议</h4>
                    <ul className="suggestion-list">
                      {check.suggestions.map((suggestion, index) => (
                        <li key={`${suggestion.type}-${index}`}>
                          <Icon name="spark" size={14} />
                          <span>{suggestion.message}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="check-section">
                  <h4>发布前审核清单（辅助）</h4>
                  <ul className="checklist-results">
                    {check.checklist.map((item) => (
                      <li key={item.key} className={`check-result check-result-${item.status}`}>
                        <span className="check-result-icon">
                          <Icon
                            name={
                              item.status === "pass"
                                ? "check"
                                : item.status === "attention"
                                  ? "alert"
                                  : "eye"
                            }
                            size={14}
                          />
                        </span>
                        <div>
                          <strong>{item.label}</strong>
                          <p>{item.detail}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="manual-review-banner">
                  <Icon name="lock" size={16} />
                  <span>
                    <strong>自动检查通过 ≠ 可以发布。</strong>
                    发送到 GitHub 之前，仍须由你逐字审核并明确说「可以发布」。
                  </span>
                </div>
              </>
            )}

            {currentDraft ? (
              <div className="review-section">
                <div className="review-head">
                  <div>
                    <div className="card-eyebrow">Human Review</div>
                    <h4>人工审核记录</h4>
                  </div>
                  <Badge tone={statusTone(currentDraft.status)} dot>
                    {DRAFT_STATUS_LABELS[currentDraft.status] ?? currentDraft.status}
                  </Badge>
                </div>
                {currentDraft.reviewer && (
                  <div className="review-saved">
                    <Icon name="check" size={14} />
                    <span>
                      最近审核：<strong>{currentDraft.reviewer}</strong>
                      {currentDraft.reviewed_at && (
                        <> · {formatDateTime(currentDraft.reviewed_at)}</>
                      )}
                      {currentDraft.review_note && <> · {currentDraft.review_note}</>}
                    </span>
                  </div>
                )}
                <div className="field">
                  <label htmlFor="draft-reviewer">审核人</label>
                  <input
                    id="draft-reviewer"
                    className="text-input"
                    value={reviewer}
                    onChange={(event) => setReviewer(event.target.value)}
                    placeholder="你的名字或 GitHub 账号"
                    maxLength={120}
                  />
                </div>
                <div className="field">
                  <label htmlFor="draft-review-note">审核备注</label>
                  <textarea
                    id="draft-review-note"
                    className="text-input textarea-input"
                    value={reviewNote}
                    onChange={(event) => setReviewNote(event.target.value)}
                    placeholder="记录审核决定、修改要求或仍待确认的事项…"
                    rows={3}
                    maxLength={4000}
                  />
                </div>
                <div className="review-actions">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => handleDecision("approved")}
                    disabled={deciding}
                  >
                    <Icon name="check" size={15} />
                    批准（仅本地记录）
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleDecision("rejected")}
                    disabled={deciding}
                  >
                    <Icon name="x" size={15} />
                    退回修改
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => handleDecision("draft")}
                    disabled={deciding}
                  >
                    重置为草稿
                  </button>
                </div>
                <p className="review-hint">
                  审核决定只更新本地草稿状态；修改并保存正文会自动把状态重置为草稿。
                </p>
              </div>
            ) : (
              <div className="inline-note review-new-note">
                <Icon name="info" size={15} />
                保存草稿后，可在这里记录人工审核决定（批准 / 退回 / 重置）。
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
