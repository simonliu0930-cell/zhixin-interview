import {
  Bot,
  ClipboardCheck,
  FlaskConical,
  LayoutDashboard,
  PanelLeft,
  Settings2,
  MessageCircleHeart,
  RotateCcw,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { fetchInterviews } from '../lib/api';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AccountIdentityProvider } from '../lib/accountContext';
import { FloatingAiAssistant } from './FloatingAiAssistant';
import { load, save, school, teacher, prefix } from '../sandbox/store';
const links = [
  ['/interview', '工作台', LayoutDashboard],
  ['/interviews', '访谈名单', ClipboardCheck],
  ['/ai-talk-lab', '谈心实验室', FlaskConical],
  ['/ai-interview-assistant', 'AI 助教', Bot],
  ['/settings', '管理员设置', Settings2],
] as const;
export function AppShell({ children }: { children: ReactNode }) {
  const [collapsed, toggle] = useState(false);
  const client = useQueryClient();
  const navigate = useNavigate();
  const [masked, setMasked] = useState(() => load('masked', false));
  async function togglePrivacy() {
    save('masked', !masked);
    const params = new URLSearchParams(location.search);
    params.delete('filter.studentName');
    params.delete('filter.studentNumber');
    if (!masked) navigate({ search: params.toString() }, { replace: true });
    client.setQueryData(['interviews', 'roster'], await fetchInterviews());
    setMasked(!masked);
  }
  const path = useLocation().pathname;
  const nav = links.map(([to, title, Icon]) => (
    <NavLink
      key={to}
      to={to}
      aria-label={title}
      title={title}
      className={({ isActive }) => 'nav-item' + (isActive ? ' active' : '')}
      onClick={(event) => {
        // 已处于 AI 助教页时点击侧栏/底栏入口：携带标记回到 15 卡首页。
        if (to === '/ai-interview-assistant' && path === to) {
          event.preventDefault();
          navigate(to, { state: { coachHome: Date.now() } });
        }
      }}
    >
      <Icon size={18} />
      <span>{title}</span>
    </NavLink>
  ));
  function reset() {
    if (!confirm('恢复初始名单并清除本地记录、设置和练习？')) return;
    Object.keys(localStorage)
      .filter((k) => k.startsWith(prefix))
      .forEach((k) => localStorage.removeItem(k));
    location.assign(import.meta.env.BASE_URL + 'interview');
  }
  return (
    <AccountIdentityProvider
      value={{
        name: teacher,
        role: '教师',
        schoolName: school,
        accountId: 1,
        isSuper: 1,
        userType: 1,
        loaded: true,
      }}
    >
      <div className="app-shell" data-collapsed={collapsed}>
        <aside className="sidebar">
          <NavLink className="brand" to="/interview">
            <div className="brand-mark">
              <MessageCircleHeart size={19} />
            </div>
            <div className="brand-copy">
              <div className="brand-name">知心访谈</div>
              <div className="brand-sub">教师心理访谈工作台</div>
            </div>
          </NavLink>
          <nav className="nav-list">{nav}</nav>
          <footer className="sidebar-footer">
            <div className="teacher-card">
              <span className="avatar">林</span>
              <span className="account-copy">
                <span className="teacher-name">{teacher}</span>
                <span className="teacher-role">{school}</span>
              </span>
            </div>
          </footer>
        </aside>
        <main className="main">
          <header className="topbar">
            <div className="page-context">
              <button aria-label="折叠导航" onClick={() => toggle(!collapsed)}>
                <PanelLeft size={18} />
              </button>
              <span>知心访谈</span> / <strong>{links.find(([to]) => path === to)?.[1] || '访谈档案'}</strong>
            </div>
            <div className="demo-tools">
              <button role="switch" aria-label="隐私脱敏演示" aria-checked={!masked} onClick={togglePrivacy}>
                <i />
                隐私脱敏演示
              </button>
              <small>
                {masked ? '未载入密钥 · 姓名/学号自动脱敏为 ******' : '已载入本地演示密钥 · 明文显示'}
              </small>
              <button onClick={reset}>
                <RotateCcw size={14} />
                重置演示数据
              </button>
            </div>
          </header>
          <div className="content">{children}</div>
        </main>
        {path === '/interview' && <FloatingAiAssistant />}
        <nav className="mobile-nav">{nav}</nav>
      </div>
    </AccountIdentityProvider>
  );
}
