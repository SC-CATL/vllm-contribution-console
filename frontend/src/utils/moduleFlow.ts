import type { GateCheckbox, MethodologyData } from "../api/types";
import type { IconName } from "../components/Icon";

export type ModuleKey = "issue" | "pr" | "review";

export interface FlowGate {
  /** API-facing gate id: "0" for Gate 0, "PR-0" / "RV-0" for the other tracks. */
  apiId: string;
  /** Display label: "Gate 0", "PR-0", "RV-0". */
  label: string;
  title: string;
  body: string;
  checkboxes: GateCheckbox[];
  anchor: string;
  number: number;
  stageId: string;
  stageTitle: string;
}

export interface FlowStage {
  id: string;
  title: string;
  intro: string;
  gates: FlowGate[];
}

export interface ModuleFlow {
  key: ModuleKey;
  available: boolean;
  stages: FlowStage[];
  gates: FlowGate[];
}

export interface ModuleMeta {
  key: ModuleKey;
  navTitle: string;
  title: string;
  eyebrow: string;
  description: string;
  icon: IconName;
  route: string;
}

export const MODULE_ORDER: ModuleKey[] = ["issue", "pr", "review"];

export const MODULE_META: Record<ModuleKey, ModuleMeta> = {
  issue: {
    key: "issue",
    navTitle: "模块一 · Issue 认领",
    title: "Issue 认领",
    eyebrow: "模块一 · Issue Claim Track · Gate 0–14",
    description: "选题与理解、认领与冷静期、方案与实现、提交与 PR 衔接、复盘。",
    icon: "flag",
    route: "/modules/issue",
  },
  pr: {
    key: "pr",
    navTitle: "模块二 · 自己的 PR",
    title: "自己的 PR 提交",
    eyebrow: "模块二 · Own PR Track · PR-0–PR-13",
    description: "去重与范围、分支与实现、测试先行与本地验证、commit 与 PR 文本逐字审核、CI 与 review 迭代、合并复盘。",
    icon: "git",
    route: "/modules/pr",
  },
  review: {
    key: "review",
    navTitle: "模块三 · 审核他人 PR",
    title: "审核他人 PR 与建议",
    eyebrow: "模块三 · Review Track · RV-0–RV-11",
    description: "挑选 PR 与去重、先独立理解、代码与测试审查、评论草稿逐字审核、跟进分歧、增量复审、复盘与持续贡献。",
    icon: "eye",
    route: "/modules/review",
  },
};

function toFlowGate(
  gate: {
    id?: string;
    number: number;
    title: string;
    body: string;
    checkboxes?: GateCheckbox[];
    anchor?: string;
    stage?: string;
    stage_title?: string;
  },
  apiId: string,
  label: string,
  stageId: string,
  stageTitle: string,
): FlowGate {
  return {
    apiId,
    label,
    title: gate.title,
    body: gate.body,
    checkboxes: gate.checkboxes ?? [],
    anchor: gate.anchor ?? label.toLowerCase(),
    number: gate.number,
    stageId,
    stageTitle,
  };
}

function buildIssueFlow(data: MethodologyData): FlowStage[] {
  return (data.stages ?? []).map((stage) => ({
    id: stage.id,
    title: stage.title,
    intro: stage.intro ?? "",
    gates: (stage.gates ?? []).map((gate) =>
      toFlowGate(gate, String(gate.number), `Gate ${gate.number}`, stage.id, stage.title),
    ),
  }));
}

function buildTrackFlow(
  flow: MethodologyData["pr_flow"] | MethodologyData["rv_flow"] | undefined,
): FlowStage[] {
  if (!flow || !flow.stages) return [];
  return flow.stages.map((stage) => ({
    id: stage.id,
    title: stage.title,
    intro: stage.intro ?? "",
    gates: (stage.gates ?? []).map((gate) =>
      toFlowGate(gate, gate.id, gate.id, stage.id, stage.title),
    ),
  }));
}

export function buildModuleFlow(key: ModuleKey, data: MethodologyData): ModuleFlow {
  let stages: FlowStage[] = [];
  let available = false;
  if (key === "issue") {
    stages = buildIssueFlow(data);
    available = Boolean(data.available) && stages.length > 0;
  } else if (key === "pr") {
    stages = buildTrackFlow(data.pr_flow);
    available = Boolean(data.pr_flow?.available) && stages.length > 0;
  } else {
    stages = buildTrackFlow(data.rv_flow);
    available = Boolean(data.rv_flow?.available) && stages.length > 0;
  }
  return {
    key,
    available,
    stages,
    gates: stages.flatMap((stage) => stage.gates),
  };
}

export function modulePath(key: ModuleKey): string {
  return `/modules/${key}`;
}

export function stagePath(key: ModuleKey, stageId: string): string {
  return `${modulePath(key)}/stages/${encodeURIComponent(stageId)}`;
}

export function gatePath(key: ModuleKey, gateId: string): string {
  return `${modulePath(key)}/gates/${encodeURIComponent(gateId)}`;
}

export function archivePath(issue: string): string {
  return `/modules/issue/archive/${encodeURIComponent(issue)}`;
}

export function isModuleKey(value: string | undefined): value is ModuleKey {
  return value === "issue" || value === "pr" || value === "review";
}
