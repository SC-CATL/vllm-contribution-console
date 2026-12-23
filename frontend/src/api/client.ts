import type {
  AuditEntry,
  ClaimDetail,
  ClaimSummary,
  Draft,
  DraftKind,
  LanguageCheckResult,
  MethodologyData,
  OverviewData,
  PrTrackDetail,
  PrTrackSummary,
  ReviewDetail,
  ReviewSummary,
  TemplateItem,
} from "./types";

export interface DraftDecisionPayloadShape {
  decision: "approved" | "rejected" | "draft";
  reviewer: string;
  note: string;
}

const API_BASE = (import.meta.env.VITE_API_BASE ?? "").replace(/\/$/, "");

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
      ...init,
    });
  } catch {
    throw new ApiError(
      "无法连接后端服务。请确认 FastAPI 已在 http://127.0.0.1:8000 启动。",
      0,
    );
  }
  if (!response.ok) {
    let detail = `请求失败（HTTP ${response.status}）`;
    try {
      const payload = await response.json();
      if (typeof payload?.detail === "string") {
        detail = payload.detail;
      } else if (Array.isArray(payload?.detail)) {
        detail = payload.detail
          .map((item: { msg?: string }) => item.msg ?? "")
          .filter(Boolean)
          .join("；");
      }
    } catch {
      // keep default message
    }
    throw new ApiError(detail, response.status);
  }
  return (await response.json()) as T;
}

export const api = {
  overview: () => request<OverviewData>("/api/overview"),
  methodology: () => request<MethodologyData>("/api/methodology"),
  claims: () =>
    request<{ items: ClaimSummary[] }>("/api/claims").then((r) => r.items),
  claim: (issue: string) =>
    request<ClaimDetail>(`/api/claims/${encodeURIComponent(issue)}`),
  confirmGate: (
    issue: string,
    gate: number,
    confirmedBy: string,
    note: string,
  ) =>
    request<{ confirmation: unknown; claim: ClaimDetail }>(
      `/api/claims/${encodeURIComponent(issue)}/gates/${gate}/confirm`,
      {
        method: "POST",
        body: JSON.stringify({ confirmed_by: confirmedBy, note }),
      },
    ),
  confirmPrGate: (
    issue: string,
    gateId: string,
    confirmedBy: string,
    note: string,
  ) =>
    request<{ confirmation: unknown; claim: ClaimDetail }>(
      `/api/claims/${encodeURIComponent(issue)}/pr-gates/${encodeURIComponent(gateId)}/confirm`,
      {
        method: "POST",
        body: JSON.stringify({ confirmed_by: confirmedBy, note }),
      },
    ),
  prs: () =>
    request<{ items: PrTrackSummary[] }>("/api/prs").then((r) => r.items),
  prTrack: (prRef: string) =>
    request<PrTrackDetail>(`/api/prs/${encodeURIComponent(prRef)}`),
  confirmPrTrackGate: (
    prRef: string,
    gateId: string,
    confirmedBy: string,
    note: string,
  ) =>
    request<{ confirmation: unknown; pr: PrTrackDetail }>(
      `/api/prs/${encodeURIComponent(prRef)}/gates/${encodeURIComponent(gateId)}/confirm`,
      {
        method: "POST",
        body: JSON.stringify({ confirmed_by: confirmedBy, note }),
      },
    ),
  reviews: () =>
    request<{ items: ReviewSummary[] }>("/api/reviews").then((r) => r.items),
  review: (prRef: string) =>
    request<ReviewDetail>(`/api/reviews/${encodeURIComponent(prRef)}`),
  confirmRvGate: (
    prRef: string,
    gateId: string,
    confirmedBy: string,
    note: string,
  ) =>
    request<{ confirmation: unknown; review: ReviewDetail }>(
      `/api/reviews/${encodeURIComponent(prRef)}/gates/${encodeURIComponent(gateId)}/confirm`,
      {
        method: "POST",
        body: JSON.stringify({ confirmed_by: confirmedBy, note }),
      },
    ),
  templates: () =>
    request<{ items: TemplateItem[] }>("/api/templates").then((r) => r.items),
  templateItem: (path: string) =>
    request<TemplateItem>(`/api/templates/item?path=${encodeURIComponent(path)}`),
  languageCheck: (text: string, kind?: DraftKind | null) =>
    request<LanguageCheckResult>("/api/language/check", {
      method: "POST",
      body: JSON.stringify({ text, kind: kind ?? null }),
    }),
  drafts: (issue?: string) =>
    request<{ items: Draft[] }>(
      `/api/drafts${issue ? `?issue=${encodeURIComponent(issue)}` : ""}`,
    ).then((r) => r.items),
  draft: (id: number) => request<Draft>(`/api/drafts/${id}`),
  createDraft: (payload: {
    issue: string;
    kind: DraftKind;
    title: string;
    body: string;
  }) =>
    request<Draft>("/api/drafts", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateDraft: (
    id: number,
    payload: { title?: string; body?: string; kind?: DraftKind },
  ) =>
    request<Draft>(`/api/drafts/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  decideDraft: (id: number, payload: DraftDecisionPayloadShape) =>
    request<Draft>(`/api/drafts/${id}/decision`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  audit: (limit = 30) =>
    request<{ items: AuditEntry[] }>(`/api/audit?limit=${limit}`).then(
      (r) => r.items,
    ),
};
