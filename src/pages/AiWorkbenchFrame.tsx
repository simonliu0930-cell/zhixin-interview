import { ArrowLeft, LayoutDashboard } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { AiCoachPage } from './AiCoachPage';
import './aiCoach.css';

/**
 * 全屏沙盒 AI 工作台路由：纯前端渲染 AI 助教（首页 + 对话），隐藏 AppShell 主侧栏。
 * 零真实外部 /aichat/screen 依赖、零 iframe、零 404；顶部提供返回 AI 助教 / 返回工作台入口。
 */
export function AiWorkbenchFrame() {
  return (
    <div className="workbench-frame" role="region" aria-label="AI 工作台">
      <header className="workbench-frame-bar">
        <Button variant="outline" size="sm" asChild>
          <Link to="/ai-interview-assistant">
            <ArrowLeft size={14} />
            返回 AI 助教
          </Link>
        </Button>
        <Button variant="ghost" size="sm" asChild>
          <Link to="/interview">
            <LayoutDashboard size={14} />
            返回工作台
          </Link>
        </Button>
        <strong className="workbench-frame-title">AI 工作台 · 沙盒演示</strong>
      </header>
      <div className="workbench-frame-body">
        <AiCoachPage />
      </div>
    </div>
  );
}