import { useEffect, useState } from "react";
import {
  BrowserRouter,
  NavLink,
  Outlet,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { Icon, type IconName } from "./components/Icon";
import { ToastProvider } from "./components/Toast";
import { ClaimDetailPage } from "./pages/ClaimDetailPage";
import { ClaimsPage } from "./pages/ClaimsPage";
import { DraftsPage } from "./pages/DraftsPage";
import { MethodologyPage } from "./pages/MethodologyPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { OverviewPage } from "./pages/OverviewPage";
import { ReviewsPage } from "./pages/ReviewsPage";
import { TemplatesPage } from "./pages/TemplatesPage";

interface NavItem {
  to: string;
  label: string;
  icon: IconName;
  end?: boolean;
  hint?: string;
}

const NAV_ITEMS: NavItem[] = [
  { to: "/", label: "总览", icon: "dashboard", end: true, hint: "工作台首页" },
  { to: "/methodology", label: "方法论", icon: "book", hint: "三大模块：Issue / 自己的 PR / 审核他人 PR" },
  { to: "/claims", label: "认领工作台", icon: "clipboard", hint: "模块一档案、Gate 0–14 与 PR 流程台账" },
  { to: "/reviews", label: "审核他人 PR", icon: "eye", hint: "模块三：RV-0–RV-11 review 台账" },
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
  if (pathname.startsWith("/reviews")) {
    return {
      title: "审核他人 PR",
      subtitle: "模块三：先独立理解，再对着代码给出具体、可操作、逐字审核过的建议",
    };
  }
  if (/^\/claims\/[^/]+/.test(pathname)) {
    return { title: "认领档案", subtitle: "理解链路、上游快照、Gate 台账与溯源日志" };
  }
  if (pathname.startsWith("/claims")) {
    return { title: "认领工作台", subtitle: "结构化认领档案与 Gate 进度" };
  }
  if (pathname.startsWith("/drafts")) {
    return { title: "草稿审核", subtitle: "自动检查只是辅助，发布前必须由人逐字审核" };
  }
  if (pathname.startsWith("/templates")) {
    return { title: "模板库", subtitle: "谦虚、克制、可核对的沟通与笔记模板" };
  }
  return { title: "未找到页面", subtitle: "" };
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
      <aside className={`sidebar${mobileOpen ? " is-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <Icon name="shield" size={22} strokeWidth={2} />
          </div>
          <div>
            <div className="brand-name">Contribution Console</div>
            <div className="brand-sub">vLLM · 人主导的贡献工作台</div>
          </div>
        </div>

        <nav className="nav" aria-label="主导航">
          <div className="nav-section-label">工作台</div>
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `nav-item${isActive ? " is-active" : ""}`}
              title={item.hint}
            >
              <Icon name={item.icon} size={18} />
              <span className="nav-label">{item.label}</span>
            </NavLink>
          ))}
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
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="btn btn-ghost btn-icon mobile-menu-btn"
              onClick={() => setMobileOpen((value) => !value)}
              aria-label="打开导航"
            >
              <Icon name="menu" size={20} />
            </button>
            <div>
              <h1 className="topbar-title">{meta.title}</h1>
              {meta.subtitle && <p className="topbar-subtitle">{meta.subtitle}</p>}
            </div>
          </div>
          <div className="topbar-right">
            <span className="topbar-pill">
              <Icon name="shield" size={14} />
              人工确认流程
            </span>
            <span className="topbar-pill topbar-pill-muted">
              <Icon name="lock" size={13} />
              GitHub 未连接
            </span>
          </div>
        </header>
        <main className="content">
          <Outlet />
        </main>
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
            <Route path="claims" element={<ClaimsPage />} />
            <Route path="claims/:issue" element={<ClaimDetailPage />} />
            <Route path="reviews" element={<ReviewsPage />} />
            <Route path="drafts" element={<DraftsPage />} />
            <Route path="templates" element={<TemplatesPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </ToastProvider>
    </BrowserRouter>
  );
}
