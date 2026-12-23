import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { api } from "../api/client";
import type {
  ClaimDetail,
  ClaimSummary,
  GateProgress,
  MethodologyData,
  PrTrackDetail,
  ReviewDetail,
} from "../api/types";
import { Badge, EmptyState, ErrorBlock, LoadingBlock, ProgressBar } from "../components/Feedback";
import { Icon } from "../components/Icon";
import { MarkdownView } from "../components/MarkdownView";
import { useToast } from "../components/Toast";
import { formatDateTime } from "../utils/format";
import {
  MODULE_META,
  archivePath,
  buildModuleFlow,
  gatePath,
  isModuleKey,
  modulePath,
  stagePath,
  type FlowGate,
  type FlowStage,
  type ModuleFlow,
  type ModuleKey,
} from "../utils/moduleFlow";

const PR_REF_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$/;

interface TrackSummaryShape {
  pr_ref: string;
  gate_progress: GateProgress;
  confirmation_count: number;
  last_confirmation: {
    gate_id: string;
    confirmed_by: string;
    created_at: string;
  };
}

interface GateStatusInfo {
  confirmed: boolean;
  archiveConfirmed?: boolean;
  archiveLine?: string;
  readmeText?: string;
  confirmations: {
    id: number;
    confirmed_by: string;
    note: string;
    created_at: string;
  }[];
}

export function ModuleFlowPage() {
  const params = useParams();
  const { moduleKey } = params;
  if (!isModuleKey(moduleKey)) {
    return (
      <div className="page-stack">
        <EmptyState
          icon="alert"
          title="未知模块"
          description="模块只能是 issue、pr 或 review。"
          action={
            <Link to="/" className="btn btn-primary">
              返回总览
            </Link>
          }
        />
      </div>
    );
  }
  return (
    <ModuleFlowView
      key={moduleKey}
      moduleKey={moduleKey}
      stageParam={params.stageId}
      gateParam={params.gateId}
    />
  );
}

function ModuleFlowView({
  moduleKey,
  stageParam,
  gateParam,
}: {
  moduleKey: ModuleKey;
  stageParam?: string;
  gateParam?: string;
}) {
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const meta = MODULE_META[moduleKey];
  const queryIssue = searchParams.get("issue")?.trim() ?? "";
  const queryPr = searchParams.get("pr")?.trim() ?? "";

  const [methodology, setMethodology] = useState<MethodologyData | null>(null);
  const [methodologyLoading, setMethodologyLoading] = useState(true);
  const [methodologyError, setMethodologyError] = useState<string | null>(null);

  const [claims, setClaims] = useState<ClaimSummary[] | null>(null);
  const [claim, setClaim] = useState<ClaimDetail | null>(null);
  const [claimLoading, setClaimLoading] = useState(false);
  const [claimError, setClaimError] = useState<string | null>(null);

  const [trackList, setTrackList] = useState<TrackSummaryShape[] | null>(null);
  const [prDetail, setPrDetail] = useState<PrTrackDetail | null>(null);
  const [reviewDetail, setReviewDetail] = useState<ReviewDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);

  const [newRef, setNewRef] = useState("");
  const [modalGate, setModalGate] = useState<FlowGate | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const loadMethodology = useCallback(async () => {
    setMethodologyLoading(true);
    setMethodologyError(null);
    try {
      setMethodology(await api.methodology());
    } catch (err) {
      setMethodologyError(err instanceof Error ? err.message : "加载方法论失败");
    } finally {
      setMethodologyLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMethodology();
  }, [loadMethodology]);

  const flow: ModuleFlow | null = useMemo(
    () => (methodology ? buildModuleFlow(moduleKey, methodology) : null),
    [methodology, moduleKey],
  );

  const selectedIssue = queryIssue || claims?.[0]?.issue || "";
  const selectedPr = queryPr || trackList?.[0]?.pr_ref || "";

  function setContextParam(name: "issue" | "pr", value: string) {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set(name, value);
        else next.delete(name);
        return next;
      },
      { replace: true },
    );
  }

  // ── module 1: claims list + selected claim ───────────────────────────
  const loadClaimsList = useCallback(async () => {
    setListError(null);
    try {
      setClaims(await api.claims());
    } catch (err) {
      setListError(err instanceof Error ? err.message : "加载认领列表失败");
    }
  }, []);

  useEffect(() => {
    if (moduleKey !== "issue") return;
    setClaims(null);
    void loadClaimsList();
  }, [moduleKey, loadClaimsList, reloadToken]);

  useEffect(() => {
    if (moduleKey !== "issue" || !claims || queryIssue) return;
    if (claims.length > 0) setContextParam("issue", claims[0].issue);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moduleKey, claims, queryIssue]);

  useEffect(() => {
    if (moduleKey !== "issue") return;
    if (!selectedIssue) {
      setClaim(null);
      setClaimError(null);
      return;
    }
    let cancelled = false;
    setClaimLoading(true);
    setClaimError(null);
    api
      .claim(selectedIssue)
      .then((data) => {
        if (!cancelled) setClaim(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setClaim(null);
          setClaimError(err instanceof Error ? err.message : "加载认领档案失败");
        }
      })
      .finally(() => {
        if (!cancelled) setClaimLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [moduleKey, selectedIssue, reloadToken]);

  // ── modules 2/3: tracked PR list + selected PR detail ────────────────
  const loadTrackList = useCallback(async () => {
    if (moduleKey === "issue") return;
    setListError(null);
    try {
      const items =
        moduleKey === "pr" ? await api.prs() : await api.reviews();
      setTrackList(items);
    } catch (err) {
      setListError(err instanceof Error ? err.message : "加载跟踪列表失败");
    }
  }, [moduleKey]);

  useEffect(() => {
    if (moduleKey === "issue") return;
    setTrackList(null);
    setPrDetail(null);
    setReviewDetail(null);
    void loadTrackList();
  }, [moduleKey, loadTrackList, reloadToken]);

  useEffect(() => {
    if (moduleKey === "issue" || !trackList || queryPr) return;
    if (trackList.length > 0) setContextParam("pr", trackList[0].pr_ref);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moduleKey, trackList, queryPr]);

  useEffect(() => {
    if (moduleKey === "issue") return;
    if (!selectedPr) {
      setPrDetail(null);
      setReviewDetail(null);
      setDetailError(null);
      return;
    }
    let cancelled = false;
    setDetailLoading(true);
    setDetailError(null);
    const loader =
      moduleKey === "pr" ? api.prTrack(selectedPr) : api.review(selectedPr);
    loader
      .then((data) => {
        if (cancelled) return;
        if (moduleKey === "pr") setPrDetail(data as PrTrackDetail);
        else setReviewDetail(data as ReviewDetail);
      })
      .catch((err) => {
        if (!cancelled) {
          setDetailError(err instanceof Error ? err.message : "加载流程链台账失败");
        }
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [moduleKey, selectedPr, reloadToken]);

  // ── active route nodes ────────────────────────────────────────────────
  const activeGate = useMemo(() => {
    if (!flow || !gateParam) return null;
    const needle = gateParam.toLowerCase();
    return (
      flow.gates.find((gate) => gate.apiId.toLowerCase() === needle) ?? null
    );
  }, [flow, gateParam]);

  const activeStage: FlowStage | null = useMemo(() => {
    if (!flow) return null;
    if (activeGate) {
      return flow.stages.find((stage) => stage.id === activeGate.stageId) ?? null;
    }
    if (!stageParam) return null;
    const needle = stageParam.toLowerCase();
    return (
      flow.stages.find((stage) => stage.id.toLowerCase() === needle) ?? null
    );
  }, [flow, activeGate, stageParam]);

  useEffect(() => {
    setModalGate(null);
  }, [moduleKey, selectedIssue, selectedPr, stageParam, gateParam]);

  const hasContext =
    moduleKey === "issue" ? Boolean(claim) : Boolean(selectedPr && (prDetail || reviewDetail));
  const progress: GateProgress | null =
    moduleKey === "issue"
      ? claim?.gate_progress ?? null
      : moduleKey === "pr"
        ? prDetail?.gate_progress ?? null
        : reviewDetail?.gate_progress ?? null;

  function gateStatus(gate: FlowGate): GateStatusInfo | null {
    if (moduleKey === "issue") {
      if (!claim) return null;
      const info = claim.gates.find((item) => item.gate === gate.number);
      if (!info) return null;
      return {
        confirmed: info.confirmed,
        archiveConfirmed: info.checked_in_archive,
        archiveLine: info.line,
        readmeText: info.readme_text,
        confirmations: info.confirmations,
      };
    }
    if (moduleKey === "pr") {
      if (!prDetail) return null;
      const info = prDetail.gates.find((item) => item.id === gate.apiId);
      if (!info) return null;
      return { confirmed: info.confirmed, confirmations: info.confirmations };
    }
    if (!reviewDetail) return null;
    const info = reviewDetail.gates.find((item) => item.id === gate.apiId);
    if (!info) return null;
    return { confirmed: info.confirmed, confirmations: info.confirmations };
  }

  function contextSearch(): string {
    if (moduleKey === "issue" && selectedIssue) {
      return `?issue=${encodeURIComponent(selectedIssue)}`;
    }
    if (moduleKey !== "issue" && selectedPr) {
      return `?pr=${encodeURIComponent(selectedPr)}`;
    }
    return "";
  }

  function linkWithContext(path: string): string {
    return `${path}${contextSearch()}`;
  }

  async function handleOpenPr(event: FormEvent) {
    event.preventDefault();
    if (moduleKey === "issue") return;
    const ref = newRef.trim();
    if (!ref) {
      toast.push("请输入 PR 标识，例如 pr-75001 或 75001", "error");
      return;
    }
    if (!PR_REF_RE.test(ref)) {
      toast.push("PR 标识只能包含字母、数字、点、下划线和连字符，最长 40 个字符", "error");
      return;
    }
    setContextParam("pr", ref);
    setNewRef("");
  }

  async function submitConfirmation(
    gate: FlowGate,
    confirmedBy: string,
    note: string,
  ) {
    if (moduleKey === "issue") {
      if (!selectedIssue) throw new Error("请先选择认领档案。");
      const result = await api.confirmGate(selectedIssue, gate.number, confirmedBy, note);
      setClaim(result.claim);
    } else if (moduleKey === "pr") {
      if (!selectedPr) throw new Error("请先打开一个自己的 PR 标识。");
      const result = await api.confirmPrTrackGate(selectedPr, gate.apiId, confirmedBy, note);
      setPrDetail(result.pr);
      try {
        setTrackList(await api.prs());
      } catch {
        // keep detail state even if list refresh fails
      }
    } else {
      if (!selectedPr) throw new Error("请先打开一个要审核的 PR 标识。");
      const result = await api.confirmRvGate(selectedPr, gate.apiId, confirmedBy, note);
      setReviewDetail(result.review);
      try {
        setTrackList(await api.reviews());
      } catch {
        // keep detail state even if list refresh fails
      }
    }
    toast.push(`已记录 ${gate.label} 的人工确认（仅本地应用状态）`, "success");
  }

  if (methodologyLoading && !methodology) {
    return <LoadingBlock label="正在读取方法论流程链…" />;
  }
  if (methodologyError && !methodology) {
    return <ErrorBlock message={methodologyError} onRetry={loadMethodology} />;
  }
  if (!methodology || !flow) return null;

  const contextError =
    moduleKey === "issue" ? claimError : detailError;
  const contextLoading =
    moduleKey === "issue" ? claimLoading : detailLoading;
  const contextLabel =
    moduleKey === "issue"
      ? selectedIssue
        ? `Issue #${selectedIssue}${claim ? ` · ${claim.title}` : ""}`
        : "尚未选择认领档案"
      : selectedPr
        ? `PR ${selectedPr}`
        : "尚未打开 PR 标识";

  const nextGate = flow.gates.find((gate) => !gateStatus(gate)?.confirmed) ?? null;
  const allConfirmed = flow.gates.length > 0 && !nextGate && hasContext;

  return (
    <div className={`page-stack module-flow-page module-flow-${moduleKey}`}>
      <section className={`card module-flow-hero module-flow-hero-${moduleKey}`}>
        <div className="module-flow-hero-top">
          <div>
            <p className="module-flow-desc">{meta.description}</p>
          </div>
          <div className="module-flow-progress">
            <div className="progress-row-head">
              <span>人工确认进度</span>
              <strong>
                {progress ? `${progress.confirmed} / ${progress.total}` : "—"}
              </strong>
            </div>
            <ProgressBar
              value={progress?.confirmed ?? 0}
              total={progress?.total ?? flow.gates.length}
              tone={allConfirmed ? "success" : "primary"}
            />
            <div className="hero-progress-meta">
              <span>{flow.stages.length} 个阶段</span>
              <span>{flow.gates.length} 个 Gate</span>
              <span>{hasContext ? "可记录人工确认" : "浏览模式"}</span>
            </div>
          </div>
        </div>

        <div className="module-context-bar">
          {moduleKey === "issue" ? (
            <>
              <div className="module-context-field">
                <span className="module-context-label">认领档案</span>
                {claims === null && !listError ? (
                  <span className="muted small">正在读取认领列表…</span>
                ) : claims && claims.length > 0 ? (
                  <select
                    className="select-input"
                    aria-label="选择认领档案"
                    value={selectedIssue}
                    onChange={(event) => setContextParam("issue", event.target.value)}
                  >
                    {claims.map((item) => (
                      <option key={item.issue} value={item.issue}>
                        #{item.issue} · {item.title}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="muted small">工作区暂无 claims/&lt;issue&gt;/ 档案</span>
                )}
              </div>
              {selectedIssue && (
                <Link
                  to={archivePath(selectedIssue)}
                  className="btn btn-secondary btn-sm"
                >
                  <Icon name="clipboard" size={15} />
                  完整认领档案
                </Link>
              )}
            </>
          ) : (
            <>
              <div className="module-context-field">
                <span className="module-context-label">
                  {moduleKey === "pr" ? "跟踪中的自己的 PR" : "跟踪中的待审核 PR"}
                </span>
                {trackList && trackList.length > 0 ? (
                  <select
                    className="select-input"
                    aria-label="选择跟踪中的 PR"
                    value={selectedPr}
                    onChange={(event) => setContextParam("pr", event.target.value)}
                  >
                    {selectedPr && !trackList.some((item) => item.pr_ref === selectedPr) && (
                      <option value={selectedPr}>PR {selectedPr}（预览）</option>
                    )}
                    {trackList.map((item) => (
                      <option key={item.pr_ref} value={item.pr_ref}>
                        PR {item.pr_ref} · {item.gate_progress.confirmed}/
                        {item.gate_progress.total} 已确认
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="muted small">还没有跟踪记录，输入 PR 标识即可开始</span>
                )}
              </div>
              <form className="module-context-open" onSubmit={handleOpenPr}>
                <input
                  className="text-input"
                  value={newRef}
                  onChange={(event) => setNewRef(event.target.value)}
                  placeholder="输入 PR 标识，如 75001"
                  maxLength={40}
                  aria-label="PR 标识"
                />
                <button type="submit" className="btn btn-primary btn-sm">
                  打开
                </button>
              </form>
            </>
          )}
        </div>
      </section>

      {listError && (
        <ErrorBlock
          message={listError}
          onRetry={() => {
            if (moduleKey === "issue") void loadClaimsList();
            else void loadTrackList();
          }}
        />
      )}
      {contextError && (
        <ErrorBlock
          message={contextError}
          onRetry={() => setReloadToken((value) => value + 1)}
        />
      )}

      {!flow.available ? (
        <div className="notice notice-warning">
          <Icon name="alert" size={18} />
          <div>
            当前 <code>claim-process.md</code> 未包含{meta.title}流程，无法展示流程链与记录确认。
          </div>
        </div>
      ) : (
        <>
          <FlowChain
            moduleKey={moduleKey}
            flow={flow}
            activeStageId={activeStage?.id ?? null}
            activeGateId={activeGate?.apiId ?? null}
            gateStatus={gateStatus}
            linkWithContext={linkWithContext}
          />

          {!activeStage && !activeGate && (
            <ModuleOverview
              moduleKey={moduleKey}
              flow={flow}
              hasContext={hasContext}
              contextLoading={contextLoading}
              nextGate={nextGate}
              allConfirmed={allConfirmed}
              gateStatus={gateStatus}
              linkWithContext={linkWithContext}
              selectedPr={selectedPr}
              selectedIssue={selectedIssue}
            />
          )}

          {activeStage && !activeGate && (
            <StagePage
              moduleKey={moduleKey}
              stage={activeStage}
              gateStatus={gateStatus}
              hasContext={hasContext}
              linkWithContext={linkWithContext}
            />
          )}

          {activeGate && activeStage && (
            <GatePage
              moduleKey={moduleKey}
              gate={activeGate}
              stage={activeStage}
              status={gateStatus(activeGate)}
              canConfirm={hasContext && !contextLoading}
              contextLabel={contextLabel}
              flow={flow}
              linkWithContext={linkWithContext}
              onConfirm={() => setModalGate(activeGate)}
              archiveIssue={moduleKey === "issue" ? selectedIssue : ""}
            />
          )}

        </>
      )}

      {modalGate && (
        <FlowGateConfirmModal
          moduleKey={moduleKey}
          gate={modalGate}
          contextLabel={contextLabel}
          onClose={() => setModalGate(null)}
          onConfirm={async (confirmedBy, note) => {
            await submitConfirmation(modalGate, confirmedBy, note);
          }}
        />
      )}
    </div>
  );
}

function FlowChain({
  moduleKey,
  flow,
  activeStageId,
  activeGateId,
  gateStatus,
  linkWithContext,
}: {
  moduleKey: ModuleKey;
  flow: ModuleFlow;
  activeStageId: string | null;
  activeGateId: string | null;
  gateStatus: (gate: FlowGate) => GateStatusInfo | null;
  linkWithContext: (path: string) => string;
}) {
  return (
    <section className={`card flow-chain flow-chain-${moduleKey}`} aria-label="流程链">
      <div className="flow-chain-head">
        <span className="card-eyebrow">Flow Chain</span>
        <span className="muted small">点击阶段或 Gate 进入对应流程链页面</span>
      </div>
      <div className="flow-chain-track">
        {flow.stages.map((stage, index) => {
          const stageActive = activeStageId === stage.id;
          return (
            <div
              key={stage.id}
              className={`flow-chain-stage${stageActive ? " is-active" : ""}`}
            >
              <Link
                to={linkWithContext(stagePath(moduleKey, stage.id))}
                className="flow-chain-stage-head"
              >
                <span className={`flow-chain-letter flow-chain-letter-${moduleKey}`}>
                  {stage.id}
                </span>
                <span className="flow-chain-stage-title">{stage.title}</span>
              </Link>
              <div className="flow-chain-gates">
                {stage.gates.map((gate) => {
                  const info = gateStatus(gate);
                  const confirmed = Boolean(info?.confirmed);
                  const current = activeGateId === gate.apiId;
                  return (
                    <Link
                      key={gate.apiId}
                      to={linkWithContext(gatePath(moduleKey, gate.apiId))}
                      className={`flow-chain-gate${confirmed ? " is-confirmed" : ""}${current ? " is-current" : ""}`}
                      title={`${gate.label}：${gate.title}`}
                    >
                      <span className="flow-chain-gate-dot" aria-hidden="true" />
                      {gate.label}
                    </Link>
                  );
                })}
              </div>
              {index < flow.stages.length - 1 && (
                <span className="flow-chain-arrow" aria-hidden="true">
                  <Icon name="chevronRight" size={15} />
                </span>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function ModuleOverview({
  moduleKey,
  flow,
  hasContext,
  contextLoading,
  nextGate,
  allConfirmed,
  gateStatus,
  linkWithContext,
  selectedPr,
  selectedIssue,
}: {
  moduleKey: ModuleKey;
  flow: ModuleFlow;
  hasContext: boolean;
  contextLoading: boolean;
  nextGate: FlowGate | null;
  allConfirmed: boolean;
  gateStatus: (gate: FlowGate) => GateStatusInfo | null;
  linkWithContext: (path: string) => string;
  selectedPr: string;
  selectedIssue: string;
}) {
  return (
    <div className="module-overview">
      {!hasContext && !contextLoading && (
        <div className="notice notice-info">
          <Icon name="info" size={18} />
          <div>
            {moduleKey === "issue" ? (
              <>
                还没有可用的认领档案，当前只能浏览流程链文档。将认领档案放入{" "}
                <code>claims/&lt;issue&gt;/</code> 后即可选择并记录人工确认。
              </>
            ) : moduleKey === "pr" ? (
              <>
                输入自己的 PR 标识（如 <code>pr-75001</code>）即可预览并跟踪 PR-0–PR-13；
                独立 PR 台账与 issue 认领档案互不依赖。
              </>
            ) : (
              <>
                输入要审核的 PR 标识（如 <code>75001</code> 或 <code>pr-75001</code>）即可预览并记录
                RV-0–RV-11。
              </>
            )}
          </div>
        </div>
      )}

      {hasContext && (
        <section
          className={`card module-next-card${allConfirmed ? " is-done" : ""}`}
        >
          <div className="module-next-icon">
            <Icon name={allConfirmed ? "check" : "arrowRight"} size={18} />
          </div>
          <div className="module-next-body">
            {allConfirmed ? (
              <>
                <div className="card-eyebrow">All Confirmed</div>
                <h3>当前上下文的流程链已全部由人工确认</h3>
                <p className="muted small">
                  {moduleKey === "issue"
                    ? `Issue #${selectedIssue}`
                    : `PR ${selectedPr}`}{" "}
                  的每个节点都有本地确认记录；任何对外发布仍需另行逐字审核。
                </p>
              </>
            ) : nextGate ? (
              <>
                <div className="card-eyebrow">Suggested Next · 仅建议，不自动执行</div>
                <h3>
                  下一步待人工确认：{nextGate.label} · {nextGate.title}
                </h3>
                <p className="muted small">
                  位于阶段 {nextGate.stageId}「{nextGate.stageTitle}」
                </p>
              </>
            ) : null}
          </div>
          {nextGate && (
            <Link
              to={linkWithContext(gatePath(moduleKey, nextGate.apiId))}
              className="btn btn-primary btn-sm"
            >
              打开 {nextGate.label}
              <Icon name="arrowRight" size={15} />
            </Link>
          )}
        </section>
      )}

      <section className="module-stage-grid" aria-label="阶段总览">
        {flow.stages.map((stage) => {
          const confirmedCount = stage.gates.filter(
            (gate) => gateStatus(gate)?.confirmed,
          ).length;
          return (
            <article key={stage.id} className="card module-stage-card">
              <div className="module-stage-card-head">
                <span className={`stage-letter stage-letter-${moduleKey}`}>{stage.id}</span>
                <div>
                  <h3>{stage.title}</h3>
                  <span className="muted small">
                    {confirmedCount}/{stage.gates.length} 个 Gate 已确认
                  </span>
                </div>
              </div>
              {stage.intro && (
                <div className="module-stage-intro">
                  <MarkdownView content={stage.intro} compact />
                </div>
              )}
              <div className="module-stage-card-foot">
                <span className="muted small">
                  {stage.gates[0]?.label}
                  {stage.gates.length > 1 ? `–${stage.gates[stage.gates.length - 1].label}` : ""} ·{" "}
                  {confirmedCount}/{stage.gates.length} 已确认
                </span>
                <Link
                  to={linkWithContext(stagePath(moduleKey, stage.id))}
                  className="btn btn-secondary btn-sm"
                >
                  查看阶段 {stage.id}
                  <Icon name="arrowRight" size={14} />
                </Link>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}

function StagePage({
  moduleKey,
  stage,
  gateStatus,
  hasContext,
  linkWithContext,
}: {
  moduleKey: ModuleKey;
  stage: FlowStage;
  gateStatus: (gate: FlowGate) => GateStatusInfo | null;
  hasContext: boolean;
  linkWithContext: (path: string) => string;
}) {
  const meta = MODULE_META[moduleKey];
  return (
    <div className="module-node-page">
      <nav className="flow-breadcrumb" aria-label="面包屑">
        <Link to={linkWithContext(modulePath(moduleKey))}>{meta.title}</Link>
        <Icon name="chevronRight" size={13} />
        <span>
          阶段 {stage.id} · {stage.title}
        </span>
      </nav>

      <section className={`card stage-detail-card stage-detail-${moduleKey}`}>
        <div className="stage-heading">
          <span className={`stage-letter stage-letter-${moduleKey}`}>{stage.id}</span>
          <div>
            <div className="card-eyebrow">
              阶段 {stage.id} · {stage.gates.length} 个 Gate
            </div>
            <h3>{stage.title}</h3>
            {stage.intro && <MarkdownView content={stage.intro} compact />}
          </div>
        </div>
      </section>

      <div className="module-gate-list">
        {stage.gates.map((gate) => {
          const info = gateStatus(gate);
          const confirmed = Boolean(info?.confirmed);
          return (
            <Link
              key={gate.apiId}
              to={linkWithContext(gatePath(moduleKey, gate.apiId))}
              className={`card module-gate-card${confirmed ? " is-confirmed" : ""}`}
            >
              <div className="module-gate-card-main">
                <span className={`gate-number gate-number-${moduleKey}`}>{gate.label}</span>
                <div>
                  <h4>{gate.title}</h4>
                  <div className="module-gate-card-meta">
                    {gate.checkboxes.length > 0 && (
                      <span>
                        清单 {gate.checkboxes.filter((box) => box.checked).length}/
                        {gate.checkboxes.length} 项已勾选
                      </span>
                    )}
                    {info && info.confirmations.length > 0 && (
                      <span>人工确认记录 {info.confirmations.length} 条</span>
                    )}
                    {!hasContext && <span>选择上下文后可确认</span>}
                  </div>
                </div>
              </div>
              <div className="module-gate-card-side">
                <Badge tone={confirmed ? "success" : "neutral"} dot>
                  {confirmed ? "已人工确认" : "待确认"}
                </Badge>
                <Icon name="chevronRight" size={16} />
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

function GatePage({
  moduleKey,
  gate,
  stage,
  status,
  canConfirm,
  contextLabel,
  flow,
  linkWithContext,
  onConfirm,
  archiveIssue,
}: {
  moduleKey: ModuleKey;
  gate: FlowGate;
  stage: FlowStage;
  status: GateStatusInfo | null;
  canConfirm: boolean;
  contextLabel: string;
  flow: ModuleFlow;
  linkWithContext: (path: string) => string;
  onConfirm: () => void;
  archiveIssue: string;
}) {
  const meta = MODULE_META[moduleKey];
  const index = flow.gates.findIndex((item) => item.apiId === gate.apiId);
  const previous = index > 0 ? flow.gates[index - 1] : null;
  const next = index >= 0 && index < flow.gates.length - 1 ? flow.gates[index + 1] : null;
  const confirmed = Boolean(status?.confirmed);

  return (
    <div className="module-node-page">
      <nav className="flow-breadcrumb" aria-label="面包屑">
        <Link to={linkWithContext(modulePath(moduleKey))}>{meta.title}</Link>
        <Icon name="chevronRight" size={13} />
        <Link to={linkWithContext(stagePath(moduleKey, stage.id))}>
          阶段 {stage.id} · {stage.title}
        </Link>
        <Icon name="chevronRight" size={13} />
        <span>{gate.label}</span>
      </nav>

      <section className={`card gate-detail-card gate-detail-${moduleKey}`}>
        <div className="gate-detail-head">
          <div>
            <div className="card-eyebrow">
              阶段 {stage.id} · {stage.title}
            </div>
            <h2>
              <span className={`gate-number gate-number-${moduleKey}`}>{gate.label}</span>
              {gate.title}
            </h2>
          </div>
          <Badge tone={confirmed ? "success" : "neutral"} dot>
            {confirmed ? "应用内已确认" : "待人工确认"}
          </Badge>
        </div>

        {status?.archiveConfirmed && (
          <div className="notice notice-info notice-inline gate-archive-note">
            <Icon name="clipboard" size={16} />
            <div>
              认领档案中该 Gate 已勾选
              {status.archiveLine ? `：${status.archiveLine}` : "。"}
              {archiveIssue && (
                <>
                  {" "}
                  <Link to={archivePath(archiveIssue)}>查看完整档案</Link>
                </>
              )}
            </div>
          </div>
        )}

        <div className="gate-detail-body">
          <MarkdownView content={gate.body} compact />
        </div>

        {gate.checkboxes.length > 0 && (
          <div className="gate-detail-checkboxes">
            <div className="card-eyebrow">方法论文档中的自查项（只读）</div>
            {gate.checkboxes.map((box, boxIndex) => (
              <div key={`${box.text}-${boxIndex}`} className="checklist-row">
                <span className={`md-checkbox${box.checked ? " is-checked" : ""}`} aria-hidden="true">
                  {box.checked ? "✓" : ""}
                </span>
                <span className="checklist-text">{box.text}</span>
              </div>
            ))}
          </div>
        )}

        <div className="gate-detail-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={onConfirm}
            disabled={!canConfirm}
          >
            <Icon name="check" size={16} />
            {confirmed ? "追加人工确认记录" : "记录人工确认"}
          </button>
          {!canConfirm && (
            <span className="muted small">
              当前没有可用上下文；请先在页面上方选择或打开对应档案 / PR。
            </span>
          )}
          {confirmed && (
            <span className="muted small">
              已由人确认；每次追加确认都会记录确认人、要点与时间。
            </span>
          )}
        </div>
      </section>

      <section className="card gate-confirmations-card">
        <div className="card-header">
          <div>
            <div className="card-eyebrow">Human Confirmations</div>
            <h3 className="card-title">
              {gate.label} 人工确认记录（{status?.confirmations.length ?? 0}）
            </h3>
          </div>
          <span className="muted small">{contextLabel}</span>
        </div>
        {!status || status.confirmations.length === 0 ? (
          <p className="muted small">
            还没有人工确认记录。请阅读本页说明与依据后，由人主动点击「记录人工确认」。
          </p>
        ) : (
          <div className="gate-confirmations">
            {status.confirmations.map((confirmation) => (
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
      </section>

      <div className="flow-pager">
        {previous ? (
          <Link
            to={linkWithContext(gatePath(moduleKey, previous.apiId))}
            className="btn btn-secondary btn-sm"
          >
            <Icon name="arrowLeft" size={15} />
            上一节点：{previous.label}
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link
            to={linkWithContext(gatePath(moduleKey, next.apiId))}
            className="btn btn-secondary btn-sm"
          >
            下一节点：{next.label}
            <Icon name="arrowRight" size={15} />
          </Link>
        ) : (
          <Link
            to={linkWithContext(modulePath(moduleKey))}
            className="btn btn-secondary btn-sm"
          >
            返回模块总览
            <Icon name="arrowRight" size={15} />
          </Link>
        )}
      </div>
    </div>
  );
}

function FlowGateConfirmModal({
  moduleKey,
  gate,
  contextLabel,
  onClose,
  onConfirm,
}: {
  moduleKey: ModuleKey;
  gate: FlowGate;
  contextLabel: string;
  onClose: () => void;
  onConfirm: (confirmedBy: string, note: string) => Promise<void>;
}) {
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
      await onConfirm(confirmedBy.trim(), note.trim());
      onClose();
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
      aria-label={`记录 ${gate.label} 人工确认`}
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
              Human Confirmation · {gate.label} · {MODULE_META[moduleKey].title}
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
            本操作只写入应用自己的 <code>data/console.db</code> 并追加审计日志；
            <strong>
              {moduleKey === "issue"
                ? " 不会修改工作区 claims/ 档案，也不会向 GitHub 发布任何内容。"
                : " 不会访问或写入 GitHub，也不会替你发布任何内容。"}
            </strong>
          </div>
        </div>

        <div className="modal-gate-context">
          <span className="meta-label">当前上下文</span>
          <p>{contextLabel}</p>
        </div>
        <div className="modal-gate-context">
          <span className="meta-label">对应阶段</span>
          <p>
            阶段 {gate.stageId} · {gate.stageTitle}
          </p>
        </div>

        <label className="field-label" htmlFor="flow-confirmed-by">
          确认人 <span className="required">*</span>
        </label>
        <input
          id="flow-confirmed-by"
          className="text-input"
          value={confirmedBy}
          onChange={(event) => setConfirmedBy(event.target.value)}
          placeholder="你的名字或 GitHub 账号"
          maxLength={120}
          autoFocus
        />
        <label className="field-label" htmlFor="flow-note">
          确认要点 <span className="required">*</span>
        </label>
        <textarea
          id="flow-note"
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
            我理解：确认不等于点同意，而等于我已经阅读并理解相关说明与依据，并愿意对本次确认负责；
            任何对外发布仍需另行逐字审核并明确同意。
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
