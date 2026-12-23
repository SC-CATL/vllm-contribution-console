export interface RedLine {
  id: string;
  number: number;
  title: string;
  body: string;
}

export interface UnderstandingCriterion {
  number: number;
  text: string;
}

export interface GateCheckbox {
  checked: boolean;
  text: string;
}

export interface MethodologyGate {
  number: number;
  title: string;
  stage: string;
  stage_title: string;
  body: string;
  checkboxes: GateCheckbox[];
  anchor: string;
}

export interface MethodologyStage {
  id: string;
  title: string;
  heading: string;
  intro: string;
  gates: MethodologyGate[];
}

export interface MethodologyPrGate {
  id: string;
  number: number;
  title: string;
  stage: string;
  stage_title: string;
  body: string;
  checkboxes: GateCheckbox[];
  anchor: string;
}

export interface MethodologyPrStage {
  id: string;
  title: string;
  heading: string;
  intro: string;
  gates: MethodologyPrGate[];
}

export interface PrFlowData {
  available: boolean;
  title: string;
  intro: string;
  stages: MethodologyPrStage[];
  gates: MethodologyPrGate[];
}

export interface LanguageGuide {
  title: string;
  body: string;
  example: string;
}

export interface ChecklistItem {
  checked: boolean;
  text: string;
}

export interface MethodologySection {
  id: string;
  number: string;
  title: string;
  body: string;
}

export interface MethodologyData {
  available: boolean;
  filename?: string;
  title: string;
  version: string;
  principles: string;
  raw: string;
  red_lines: RedLine[];
  understanding: { criteria: UnderstandingCriterion[]; body: string };
  stages: MethodologyStage[];
  gates: MethodologyGate[];
  pr_flow: PrFlowData;
  rv_flow: PrFlowData;
  handoff: { title: string; body: string };
  language_section: string;
  language_guides: LanguageGuide[];
  checklist: ChecklistItem[];
  checklist_intro: string;
  archive_section: { title: string; body: string };
  ledger: { title: string; body: string };
  current_state: string;
  sections: MethodologySection[];
}

export interface GateProgress {
  total: number;
  confirmed: number;
  pending: number;
}

export interface ProvenanceEvent {
  seq?: number;
  event?: string;
  observed_at_utc?: string;
  recorded_on_local_date?: string;
  actor?: string;
  summary?: string;
  note?: string;
  source?: string;
  source_commit?: string;
  external_writes?: boolean;
  [key: string]: unknown;
}

export interface ClaimSummary {
  issue: string;
  title: string;
  html_url: string;
  author: string | null;
  state: string | null;
  labels: string[];
  metadata: Record<string, string>;
  claim_status: string;
  deadline: string;
  gate_progress: GateProgress;
  pr_gate_progress: GateProgress;
  last_provenance: ProvenanceEvent | null;
  understanding_count: number;
}

export interface GateConfirmation {
  id: number;
  issue: string;
  gate: number;
  confirmed_by: string;
  note: string;
  created_at: string;
}

export interface ClaimGate {
  gate: number;
  checked_in_archive: boolean;
  readme_text: string;
  line: string;
  app_confirmed: boolean;
  confirmations: GateConfirmation[];
  status: "confirmed_app" | "confirmed_archive" | "pending";
  confirmed: boolean;
}

export interface PrGateConfirmation {
  id: number;
  issue: string;
  gate_id: string;
  confirmed_by: string;
  note: string;
  created_at: string;
}

export interface ClaimPrGate {
  id: string;
  number: number;
  title: string;
  stage: string;
  stage_title: string;
  anchor: string;
  app_confirmed: boolean;
  confirmations: PrGateConfirmation[];
  status: "confirmed_app" | "pending";
  confirmed: boolean;
}

export interface UpstreamIssue {
  number: number | null;
  title: string | null;
  body: string;
  state: string | null;
  state_reason: string | null;
  author: string | null;
  assignees: (string | null)[];
  labels: string[];
  created_at: string | null;
  updated_at: string | null;
  comments_count: number | null;
  html_url: string | null;
  milestone: string | null;
  reactions_total: number;
}

export interface UpstreamComment {
  id: number;
  author: string | null;
  author_association: string | null;
  body: string;
  html_url: string | null;
  created_at: string | null;
  updated_at: string | null;
  is_bot: boolean;
}

export interface TimelineEvent {
  event: string;
  actor: string | null;
  created_at: string | null;
  html_url: string | null;
  label?: string;
  body?: string;
  comment_id?: number;
}

export interface ClaimSnapshot {
  id: number | null;
  author: string | null;
  body: string;
  html_url: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface UnderstandingDoc {
  name: string;
  slug: string;
  title: string;
  content: string;
  filled: boolean;
  human_required: boolean;
  size: number;
}

export interface CommentFile {
  name: string;
  content: string;
  had_bom: boolean;
  size: number;
  binary?: boolean;
}

export interface CommentSet {
  directory: string;
  meta: Record<string, unknown>;
  files: CommentFile[];
}

export interface LocalDraft {
  path: string;
  title: string;
  content: string;
  size: number;
}

export interface ClaimDetail extends ClaimSummary {
  readme: string;
  upstream: {
    issue: UpstreamIssue | null;
    comments: UpstreamComment[];
    timeline: TimelineEvent[];
    claim_comment_snapshot: ClaimSnapshot | null;
    snapshots: { name: string; files: string[] }[];
  };
  gates: ClaimGate[];
  confirmations: GateConfirmation[];
  pr_gates: ClaimPrGate[];
  pr_gate_progress: GateProgress;
  pr_confirmations: PrGateConfirmation[];
  provenance: ProvenanceEvent[];
  understanding: UnderstandingDoc[];
  comments: CommentSet[];
  local_drafts: LocalDraft[];
  files: { path: string; size: number }[];
  source_commit: string | null;
}

export type DraftKind = "comment" | "pr" | "review" | "other";
export type DraftStatus = "draft" | "approved" | "rejected";

export type CategoryKey =
  | "command"
  | "pressure"
  | "confrontational"
  | "emotional"
  | "certainty"
  | "sensitive";

export interface LanguageFinding {
  rule_id: string;
  category: CategoryKey;
  category_label: string;
  severity: "error" | "warning" | "info";
  matched: string;
  message: string;
  suggestion: string;
  line: number;
  column: number;
}

export interface CheckResultItem {
  key: string;
  label: string;
  status: "pass" | "attention" | "manual";
  detail: string;
}

export interface LanguageSuggestion {
  type: string;
  message: string;
}

export interface LanguageCheckResult {
  text_length: number;
  verdict: "block" | "review" | "clear";
  score: number;
  summary: {
    errors: number;
    warnings: number;
    infos: number;
    mentions: number;
    links: number;
  };
  findings: LanguageFinding[];
  mentions: string[];
  links: string[];
  references: string[];
  suggestions: LanguageSuggestion[];
  checklist: CheckResultItem[];
  categories: Record<string, { label: string; short: string; description: string }>;
  manual_review_required: boolean;
  disclaimer: string;
}

export interface Draft {
  id: number;
  issue: string;
  kind: DraftKind;
  title: string;
  body: string;
  language_check: LanguageCheckResult;
  status: DraftStatus;
  reviewer: string;
  review_note: string;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface RvGateConfirmation {
  id: number;
  pr_ref: string;
  gate_id: string;
  confirmed_by: string;
  note: string;
  created_at: string;
}

export interface ReviewGate {
  id: string;
  number: number;
  title: string;
  stage: string;
  stage_title: string;
  anchor: string;
  app_confirmed: boolean;
  confirmations: RvGateConfirmation[];
  status: "confirmed_app" | "pending";
  confirmed: boolean;
}

export interface PrTrackGateConfirmation {
  id: number;
  pr_ref: string;
  gate_id: string;
  confirmed_by: string;
  note: string;
  created_at: string;
}

export interface PrTrackGate {
  id: string;
  number: number;
  title: string;
  stage: string;
  stage_title: string;
  anchor: string;
  app_confirmed: boolean;
  confirmations: PrTrackGateConfirmation[];
  status: "confirmed_app" | "pending";
  confirmed: boolean;
}

export interface PrTrackDetail {
  pr_ref: string;
  flow_title: string;
  gates: PrTrackGate[];
  gate_progress: GateProgress;
  confirmations: PrTrackGateConfirmation[];
}

export interface PrTrackSummary {
  pr_ref: string;
  gate_progress: GateProgress;
  confirmation_count: number;
  last_confirmation: {
    gate_id: string;
    confirmed_by: string;
    created_at: string;
  };
}

export interface ReviewDetail {
  pr_ref: string;
  flow_title: string;
  gates: ReviewGate[];
  gate_progress: GateProgress;
  confirmations: RvGateConfirmation[];
}

export interface ReviewSummary {
  pr_ref: string;
  gate_progress: GateProgress;
  confirmation_count: number;
  last_confirmation: {
    gate_id: string;
    confirmed_by: string;
    created_at: string;
  };
}

export interface TemplateItem {
  path: string;
  name: string;
  group: "general" | "understanding";
  group_label: string;
  title: string;
  content: string;
  size: number;
}

export interface AuditEntry {
  id: number;
  action: string;
  issue: string;
  detail: Record<string, unknown>;
  created_at: string;
}

export interface OverviewData {
  workspace: { name: string; path: string; read_only: boolean };
  methodology: {
    available: boolean;
    version: string;
    title: string;
    principles: string;
    red_line_count: number;
    red_lines: { number: number; title: string }[];
    gate_count: number;
    stages: { id: string; title: string; gate_numbers: number[] }[];
    pr_flow: {
      available: boolean;
      title: string;
      gate_count: number;
      stages: { id: string; title: string; gate_ids: string[] }[];
    };
    rv_flow: {
      available: boolean;
      title: string;
      gate_count: number;
      stages: { id: string; title: string; gate_ids: string[] }[];
    };
  };
  claims_count: number;
  claims: ClaimSummary[];
  active_claim: ClaimSummary | null;
  drafts: { total: number; draft: number; approved: number; rejected: number };
  recent_audit: AuditEntry[];
  recent_confirmations: GateConfirmation[];
  scope: {
    workspace_writes: boolean;
    github_writes: boolean;
    app_state: string;
    note: string;
  };
}
