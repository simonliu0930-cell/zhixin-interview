import { AiCoachPage } from './AiCoachPage';
import { AiWorkbenchFrame } from './AiWorkbenchFrame';

/** AI 助教站内首页 + 对话页（AppShell 外壳内）。 */
export function AiInterviewAssistantPage() {
  return <AiCoachPage />;
}

/** 全屏沙盒 AI 工作台：纯前端渲染，隐藏主侧栏，零外部依赖。 */
export function AiWorkbenchPage() {
  return <AiWorkbenchFrame />;
}