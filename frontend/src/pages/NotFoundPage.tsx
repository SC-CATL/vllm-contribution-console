import { Link } from "react-router-dom";
import { Icon } from "../components/Icon";

export function NotFoundPage() {
  return (
    <div className="card not-found">
      <div className="empty-state-icon">
        <Icon name="alert" size={24} />
      </div>
      <h2>未找到这个页面</h2>
      <p>链接可能已失效，或该内容尚未归档。</p>
      <Link to="/" className="btn btn-primary">
        <Icon name="dashboard" size={16} />
        返回总览
      </Link>
    </div>
  );
}
