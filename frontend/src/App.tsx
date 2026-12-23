import { useEffect, useState } from "react";
import {
  BrowserRouter,
  Navigate,
  NavLink,
  Outlet,
  Route,
  Routes,
  useLocation,
  useParams,
} from "react-router-dom";
import { Icon, type IconName } from "./components/Icon";
import { SidebarFlowNav } from "./components/SidebarFlowNav";
import { ToastProvider } from "./components/Toast";
import { ClaimDetailPage } from "./pages/ClaimDetailPage";
import { DraftsPage } from "./pages/DraftsPage";
import { MethodologyPage } from "./pages/MethodologyPage";
import { ModuleFlowPage } from "./pages/ModuleFlowPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { OverviewPage } from "./pages/OverviewPage";
import { TemplatesPage } from "./pages/TemplatesPage";

interface NavItem {
  to: string;
  label: string;
  icon: IconName;
  end?: boolean;
  hint?: string;
}

const WORKBENCH_ITEMS: NavItem[] = [
  { to: "/", label: "总览", icon: "dashboard", end: true, hint: "工作台首页" },
  { to: "/methodology", label: "方法论", icon: "book", hint: "红线、话术、发布前审核清单与确认台账" },
  { to: "/drafts", label: "草稿审核", icon: "pen", hint: "红线语言检查与人工审核记录" },
  { to: "/templates", label: "模板库", icon: "files", hint: "认领、PR、review 与理解模板" },
];

function resolvePageMeta(pathname: string): { title: string; subtitle: string } {
  if (pathname === "/") {
    return { title: "总览", subtitle: "人主导 · AI 辅助 · 每一步人工确认" };
  }
  if (pathname.startsWith("/methodology")) {
    return {
      title: "方法论",
      subtitle: "三大模块：Issue 认领 · 自己的 PR · 审核他人 PR；红线、话术与发布前审核清单",
    };
  }
  if (pathname.startsWith("/modules/issue/archive/")) {
    return { title: "认领档案", subtitle: "理解链路、上游快照、Gate 台账与溯源日志" };
  }
  if (pathname.startsWith("/modules/issue")) {
    return {
      title: "模块一 · Issue 认领",
      subtitle: "流程链：Gate 0–14 · 选择认领档案并逐节点记录人工确认",
    };
  }
  if (pathname.startsWith("/modules/pr")) {
    return {
      title: "模块二 · 自己的 PR",
      subtitle: "流程链：PR-0–PR-13 · 独立 PR 跟踪与逐节点人工确认",
    };
  }
  if (pathname.startsWith("/modules/review")) {
    return {
      title: "模块三 · 审核他人 PR",
      subtitle: "流程链：RV-0–RV-11 · 先独立理解，再记录人工确认",
    };
  }
  if (pathname.startsWith("/drafts")) {
    return { title: "草稿审核", subtitle: "自动检查只是辅助，发布前必须由人逐字审核" };
  }
  if (pathname.startsWith("/templates")) {
    return { title: "模板库", subtitle: "谦虚、克制、可核对的沟通与笔记模板" };
  }
  return { title: "未找到页面", subtitle: "" };
}

function ClaimArchiveRedirect() {
  const { issue } = useParams();
  return (
    <Navigate
      to={`/modules/issue/archive/${encodeURIComponent(issue ?? "")}`}
      replace
    />
  );
}

function Layout() {
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const meta = resolvePageMeta(location.pathname);

  useEffect(() => {
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [location.pathname]);

  return (
    <div className="app-shell">
      <header className="app-topbar">
        <div className="topbar-brand">
          <div className="brand-mark" aria-hidden="true">
            <Icon name="shield" size={22} strokeWidth={2} />
          </div>
          <div className="brand-text">
            <div className="brand-name">Contribution Console</div>
            <div className="brand-sub">vLLM · 人主导的贡献工作台</div>
          </div>
        </div>

        <div className="topbar-page">
          <button
            type="button"
            className="btn btn-ghost btn-icon mobile-menu-btn"
            onClick={() => setMobileOpen((value) => !value)}
            aria-label="打开导航"
          >
            <Icon name="menu" size={20} />
          </button>
          <div className="topbar-page-text">
            <h1 className="topbar-title">{meta.title}</h1>
            {meta.subtitle && <p className="topbar-subtitle">{meta.subtitle}</p>}
          </div>
        </div>

        <div className="topbar-right">
          <span className="topbar-pill">
            <Icon name="shield" size={14} />
            人工确认流程
          </span>
          <a
            className="github-link-pill"
            href="https://github.com/vllm-project/vllm"
            target="_blank"
            rel="noopener noreferrer"
            title="仅本地工作台：GitHub 未连接，不读取也不写入 GitHub"
          >
            <Icon name="github" size={15} />
            <span className="github-link-label">GitHub · 未连接</span>
            <span className="github-link-dot" aria-hidden="true" />
            <Icon name="external" size={12} />
          </a>
        </div>
      </header>

      <div className="app-body">
        <aside className={`sidebar${mobileOpen ? " is-open" : ""}`}>
          <nav className="nav" aria-label="主导航">
            <div className="nav-section">
              <div className="nav-section-label">工作台</div>
              {WORKBENCH_ITEMS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) => `nav-item${isActive ? " is-active" : ""}`}
                  title={item.hint}
                  onClick={() => setMobileOpen(false)}
                >
                  <Icon name={item.icon} size={18} />
                  <span className="nav-label">{item.label}</span>
                </NavLink>
              ))}
            </div>
            <SidebarFlowNav onNavigate={() => setMobileOpen(false)} />
          </nav>

          <div className="sidebar-footer">
            <div className="scope-card">
              <div className="scope-card-title">
                <Icon name="lock" size={14} />
                只读工作区
              </div>
              <p>
                方法论、模板与 <code>claims/</code> 只读；交互状态仅写入应用自己的{" "}
                <code>data/</code>。不会向 GitHub 发布任何内容。
              </p>
            </div>
            <div className="sidebar-version">v0.1.0 · 本地 B/S 应用</div>
          </div>
        </aside>

        {mobileOpen && (
          <button
            type="button"
            className="sidebar-backdrop"
            aria-label="关闭导航"
            onClick={() => setMobileOpen(false)}
          />
        )}

        <div className="main-area">
          <main className="content">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<OverviewPage />} />
            <Route path="methodology" element={<MethodologyPage />} />
            <Route path="modules/:moduleKey" element={<ModuleFlowPage />} />
            <Route
              path="modules/:moduleKey/stages/:stageId"
              element={<ModuleFlowPage />}
            />
            <Route
              path="modules/:moduleKey/gates/:gateId"
              element={<ModuleFlowPage />}
            />
            <Route
              path="modules/issue/archive/:issue"
              element={<ClaimDetailPage />}
            />
            <Route path="claims" element={<Navigate to="/modules/issue" replace />} />
            <Route path="claims/:issue" element={<ClaimArchiveRedirect />} />
            <Route path="reviews" element={<Navigate to="/modules/review" replace />} />
            <Route path="drafts" element={<DraftsPage />} />
            <Route path="templates" element={<TemplatesPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </ToastProvider>
    </BrowserRouter>
  );
}
