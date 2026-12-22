import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../api/client";
import type { TemplateItem } from "../api/types";
import { CopyButton } from "../components/CopyButton";
import { Badge, EmptyState, ErrorBlock, LoadingBlock } from "../components/Feedback";
import { Icon } from "../components/Icon";
import { MarkdownView } from "../components/MarkdownView";
import { formatBytes } from "../utils/format";

const GROUP_ORDER = ["general", "understanding"] as const;

export function TemplatesPage() {
  const [templates, setTemplates] = useState<TemplateItem[] | null>(null);
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const items = await api.templates();
      setTemplates(items);
      setSelectedPath((current) => {
        if (current && items.some((item) => item.path === current)) return current;
        return items[0]?.path ?? null;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载模板失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    if (!templates) return [];
    const query = search.trim().toLowerCase();
    if (!query) return templates;
    return templates.filter((item) =>
      `${item.title} ${item.path} ${item.content}`.toLowerCase().includes(query),
    );
  }, [templates, search]);

  const selected = useMemo(
    () => templates?.find((item) => item.path === selectedPath) ?? null,
    [templates, selectedPath],
  );

  if (loading && !templates) return <LoadingBlock label="正在读取 templates/…" />;
  if (error && !templates) return <ErrorBlock message={error} onRetry={load} />;

  return (
    <div className="page-stack">
      <div className="notice notice-info">
        <Icon name="info" size={18} />
        <div>
          <strong>模板只读：</strong>
          <code>templates/</code> 下的沟通与理解笔记模板按原样展示。复制后请按具体语境改写，并交人工逐字审核；
          模板中的话术不是可以直接照发的成品。
        </div>
      </div>

      {!templates || templates.length === 0 ? (
        <EmptyState
          icon="files"
          title="还没有模板"
          description="在贡献工作区创建 templates/ 目录后即可在这里浏览。"
        />
      ) : (
        <div className="templates-layout">
          <aside className="card templates-sidebar">
            <div className="templates-search">
              <Icon name="filter" size={15} />
              <input
                type="search"
                className="text-input text-input-sm"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="搜索模板标题或内容…"
                aria-label="搜索模板"
              />
            </div>
            <div className="template-groups">
              {GROUP_ORDER.map((group) => {
                const items = filtered.filter((item) => item.group === group);
                if (items.length === 0) return null;
                const groupLabel =
                  items[0]?.group_label ??
                  (group === "general" ? "通用沟通模板" : "理解笔记模板");
                return (
                  <div key={group} className="template-group">
                    <div className="template-group-label">
                      {groupLabel}
                      <span>{items.length}</span>
                    </div>
                    <div className="template-list">
                      {items.map((item) => (
                        <button
                          key={item.path}
                          type="button"
                          className={`template-item${selectedPath === item.path ? " is-active" : ""}`}
                          onClick={() => setSelectedPath(item.path)}
                        >
                          <span className="template-item-title">{item.title}</span>
                          <span className="template-item-path">{item.path}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
              {filtered.length === 0 && (
                <p className="muted small">没有匹配「{search}」的模板。</p>
              )}
            </div>
          </aside>

          <div className="templates-viewer">
            {selected ? (
              <article className="card template-viewer-card">
                <div className="template-viewer-head">
                  <div>
                    <div className="card-eyebrow">
                      <Badge tone={selected.group === "general" ? "info" : "violet"}>
                        {selected.group_label}
                      </Badge>
                      <span className="mono">{selected.path}</span>
                      <span className="muted small">{formatBytes(selected.size)}</span>
                    </div>
                    <h3>{selected.title}</h3>
                  </div>
                  <CopyButton text={selected.content} label="复制模板内容" />
                </div>
                <MarkdownView content={selected.content} />
              </article>
            ) : (
              <EmptyState
                icon="files"
                title="选择一个模板"
                description="从左侧列表选择模板即可预览并复制。"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
