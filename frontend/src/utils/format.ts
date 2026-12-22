export function formatDateTime(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function formatDate(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

export function formatBytes(size: number): string {
  if (!Number.isFinite(size)) return "—";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / 1024 / 1024).toFixed(1)} MB`;
}

export function parseLooseDate(raw?: string | null): Date | null {
  if (!raw) return null;
  const cleaned = raw
    .replace(/\*\*/g, "")
    .replace(/（.*?）/g, "")
    .trim();
  const match = cleaned.match(
    /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}(?::\d{2})?)\s*([+-]\d{2}:?\d{2}|Z)?$/,
  );
  if (match) {
    const tz = match[3] ? match[3].replace(/^([+-]\d{2})(\d{2})$/, "$1:$2") : "";
    const candidate = `${match[1]}T${match[2]}${match[2].length === 5 ? ":00" : ""}${tz}`;
    const parsed = new Date(candidate);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  const fallback = new Date(cleaned);
  return Number.isNaN(fallback.getTime()) ? null : fallback;
}

export function formatDeadline(raw?: string | null): {
  text: string;
  countdown: string;
  passed: boolean;
} {
  if (!raw) return { text: "—", countdown: "", passed: false };
  const date = parseLooseDate(raw);
  const text = raw.replace(/\*\*/g, "").trim();
  if (!date) return { text, countdown: "", passed: false };
  const diffMs = date.getTime() - Date.now();
  if (diffMs <= 0) {
    return { text, countdown: "已到复查时间", passed: true };
  }
  const totalMinutes = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  let countdown = "还剩 ";
  if (days > 0) countdown += `${days} 天 `;
  if (hours > 0 || days > 0) countdown += `${hours} 小时`;
  else countdown += `${minutes} 分钟`;
  return { text, countdown, passed: false };
}

export const DRAFT_KIND_LABELS: Record<string, string> = {
  comment: "Issue 评论",
  pr: "PR 描述",
  review: "Review 回复",
  other: "其他文本",
};

export const DRAFT_STATUS_LABELS: Record<string, string> = {
  draft: "草稿",
  approved: "人工已批准",
  rejected: "已退回修改",
};

export const AUDIT_ACTION_LABELS: Record<string, string> = {
  gate_confirmed: "记录 Gate 人工确认",
  pr_gate_confirmed: "记录 PR Gate 人工确认",
  rv_gate_confirmed: "记录 Review Gate 人工确认",
  draft_created: "新建草稿",
  draft_updated: "更新草稿",
  draft_decision: "记录草稿审核决定",
};

export const PROVENANCE_EVENT_LABELS: Record<string, string> = {
  issue_observed: "发现 issue 并首轮归档",
  prior_comment_observed: "记录既有评论",
  claim_comment_posted: "发布认领评论",
  claim_comment_edited: "编辑认领评论",
  upstream_snapshot_archived: "归档上游快照",
  human_confirmation: "人工确认",
  process_v2_requirements_recorded: "记录流程 v2 要求",
  gate_1_read_only_understanding_drafts_created: "生成 Gate 1 只读理解草稿",
  gate_confirmed: "记录 Gate 人工确认",
};

export const TIMELINE_EVENT_LABELS: Record<string, string> = {
  labeled: "打标签",
  unlabeled: "移除标签",
  commented: "评论",
  mentioned: "提及",
  subscribed: "订阅",
  added_to_project_v2: "加入项目",
  project_v2_item_status_changed: "项目状态变更",
  assigned: "指派",
  closed: "关闭",
  reopened: "重新打开",
  referenced: "PR 引用",
  "cross-referenced": "跨仓库引用",
};

export const VERDICT_META: Record<
  string,
  { label: string; tone: "success" | "warning" | "danger" }
> = {
  clear: { label: "未发现明显红线", tone: "success" },
  review: { label: "建议先复核", tone: "warning" },
  block: { label: "发现红线风险", tone: "danger" },
};

export function scalarToString(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "boolean") return value ? "是" : "否";
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  if (Array.isArray(value)) {
    return value
      .map((item) => (typeof item === "string" ? item : JSON.stringify(item)))
      .join("、");
  }
  return JSON.stringify(value);
}
