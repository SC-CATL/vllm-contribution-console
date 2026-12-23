import { useCallback, useEffect, useMemo, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { api } from "../api/client";
import type { MethodologyData } from "../api/types";
import {
  MODULE_META,
  MODULE_ORDER,
  buildModuleFlow,
  gatePath,
  modulePath,
  stagePath,
  type ModuleFlow,
  type ModuleKey,
} from "../utils/moduleFlow";
import { Icon } from "./Icon";

interface SidebarFlowNavProps {
  onNavigate?: () => void;
}

function currentModuleFromPath(pathname: string): ModuleKey | null {
  const match = /^\/modules\/(issue|pr|review)(?:\/|$)/.exec(pathname);
  return match ? (match[1] as ModuleKey) : null;
}

export function SidebarFlowNav({ onNavigate }: SidebarFlowNavProps) {
  const location = useLocation();
  const [flows, setFlows] = useState<Record<ModuleKey, ModuleFlow> | null>(null);
  const [failed, setFailed] = useState(false);
  const [expandedModules, setExpandedModules] = useState<Set<ModuleKey>>(new Set());
  const [expandedStages, setExpandedStages] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    try {
      const data: MethodologyData = await api.methodology();
      const next = {
        issue: buildModuleFlow("issue", data),
        pr: buildModuleFlow("pr", data),
        review: buildModuleFlow("review", data),
      };
      setFlows(next);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const currentModule = currentModuleFromPath(location.pathname);
  const currentStage = useMemo(() => {
    const match = /^\/modules\/(issue|pr|review)\/(?:stages|gates)\/([^/]+)/.exec(
      location.pathname,
    );
    return match ? { module: match[1] as ModuleKey, node: decodeURIComponent(match[2]) } : null;
  }, [location.pathname]);

  useEffect(() => {
    if (!currentModule) return;
    setExpandedModules((current) => {
      if (current.has(currentModule)) return current;
      const next = new Set(current);
      next.add(currentModule);
      return next;
    });
    if (!currentStage || !flows) return;
    const flow = flows[currentStage.module];
    const stage = flow.stages.find(
      (item) =>
        item.id === currentStage.node ||
        item.gates.some((gate) => gate.apiId === currentStage.node),
    );
    if (!stage) return;
    const key = `${currentStage.module}:${stage.id}`;
    setExpandedStages((current) => {
      if (current.has(key)) return current;
      const next = new Set(current);
      next.add(key);
      return next;
    });
  }, [currentModule, currentStage, flows]);

  function toggleModule(key: ModuleKey) {
    setExpandedModules((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function toggleStage(key: string) {
    setExpandedStages((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function preserveSearch(key: ModuleKey): string {
    if (currentModule !== key) return "";
    // Archive pages carry the issue in the path rather than the query string.
    const archive = /^\/modules\/issue\/archive\/([^/]+)/.exec(location.pathname);
    if (archive && key === "issue" && !location.search) {
      return `?issue=${archive[1]}`;
    }
    return location.search;
  }

  return (
    <div className="nav-section nav-section-spaced flow-nav" aria-label="三大模块流程链">
      <div className="nav-section-label">三大模块 · 流程链</div>
      {MODULE_ORDER.map((key) => {
        const meta = MODULE_META[key];
        const flow = flows?.[key];
        const expanded = expandedModules.has(key);
        const moduleSearch = preserveSearch(key);
        const isCurrent = currentModule === key && !location.pathname.includes("/archive/");
        return (
          <div key={key} className="flow-nav-module">
            <div className={`flow-nav-module-head${isCurrent ? " is-current" : ""}`}>
              <NavLink
                to={`${modulePath(key)}${moduleSearch}`}
                end
                className={({ isActive }) =>
                  `nav-item flow-nav-module-link${isActive ? " is-active" : ""}`
                }
                title={meta.description}
                onClick={onNavigate}
              >
                <Icon name={meta.icon} size={17} />
                <span className="nav-label">{meta.navTitle}</span>
              </NavLink>
              <button
                type="button"
                className="flow-nav-toggle"
                aria-label={`${expanded ? "收起" : "展开"}${meta.navTitle}流程链`}
                aria-expanded={expanded}
                onClick={() => toggleModule(key)}
              >
                <Icon
                  name="chevronDown"
                  size={15}
                  className={`flow-nav-toggle-icon${expanded ? " is-open" : ""}`}
                />
              </button>
            </div>

            {expanded && (
              <div className="flow-nav-stages">
                {!flow && !failed && <div className="flow-nav-hint">正在读取流程链…</div>}
                {failed && <div className="flow-nav-hint">无法加载流程链</div>}
                {flow && !flow.available && (
                  <div className="flow-nav-hint">方法论未包含该流程</div>
                )}
                {flow?.stages.map((stage) => {
                  const stageKey = `${key}:${stage.id}`;
                  const stageExpanded = expandedStages.has(stageKey);
                  const stageActive =
                    location.pathname === stagePath(key, stage.id);
                  return (
                    <div key={stage.id} className="flow-nav-stage">
                      <div className="flow-nav-stage-row">
                        <NavLink
                          to={`${stagePath(key, stage.id)}${moduleSearch}`}
                          className={`flow-nav-stage-link${stageActive ? " is-active" : ""}`}
                          title={`阶段 ${stage.id} · ${stage.title}`}
                          onClick={onNavigate}
                        >
                          <span className={`flow-nav-stage-letter${key === "pr" ? " is-pr" : key === "review" ? " is-rv" : ""}`}>
                            {stage.id}
                          </span>
                          <span className="flow-nav-stage-title">{stage.title}</span>
                          <span className="flow-nav-count">{stage.gates.length}</span>
                        </NavLink>
                        <button
                          type="button"
                          className="flow-nav-toggle flow-nav-toggle-sm"
                          aria-label={`${stageExpanded ? "收起" : "展开"}阶段 ${stage.id} 的 Gate`}
                          aria-expanded={stageExpanded}
                          onClick={() => toggleStage(stageKey)}
                        >
                          <Icon
                            name="chevronDown"
                            size={13}
                            className={`flow-nav-toggle-icon${stageExpanded ? " is-open" : ""}`}
                          />
                        </button>
                      </div>
                      {stageExpanded && (
                        <div className="flow-nav-gates">
                          {stage.gates.map((gate) => {
                            const gateActive =
                              location.pathname === gatePath(key, gate.apiId);
                            return (
                              <NavLink
                                key={gate.apiId}
                                to={`${gatePath(key, gate.apiId)}${moduleSearch}`}
                                className={`flow-nav-gate${gateActive ? " is-active" : ""}`}
                                title={`${gate.label}：${gate.title}`}
                                onClick={onNavigate}
                              >
                                <span
                                  className={`flow-nav-gate-dot${key === "pr" ? " is-pr" : key === "review" ? " is-rv" : ""}`}
                                />
                                <span className="flow-nav-gate-label">{gate.label}</span>
                                <span className="flow-nav-gate-title">{gate.title}</span>
                              </NavLink>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
