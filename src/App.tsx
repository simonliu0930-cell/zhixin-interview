import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { ToastHost } from './components/Toast';
import { lazy, Suspense } from 'react';
import { DashboardPage } from './pages/DashboardPage';
import { InterviewDetailPage } from './pages/InterviewDetailPage';
import { InterviewFormPage } from './pages/InterviewFormPage';
import { SettingsPage } from './pages/SettingsPage';
const InterviewListPage = lazy(() =>
  import('./pages/InterviewListPage').then((m) => ({ default: m.InterviewListPage })),
);

const AiTalkLabPage = lazy(() => import('./pages/TalkLabPage').then((m) => ({ default: m.TalkLabPage })));
const AiInterviewAssistantPage = lazy(() =>
  import('./pages/AiWorkspacePages').then((m) => ({ default: m.AiInterviewAssistantPage })),
);
const AiWorkbenchPage = lazy(() =>
  import('./pages/AiWorkspacePages').then((m) => ({ default: m.AiWorkbenchPage })),
);
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

/** 注册应用路由和共享查询客户端；全屏 AI 工作台脱离 AppShell 主侧栏。 */
export function App() {
  const location = useLocation();
  const workbench = location.pathname.replace(/\/$/, '') === '/ai-workbench';
  return (
    <QueryClientProvider client={queryClient}>
      <ToastHost />
      {workbench ? (
        <Suspense fallback={<p>加载 AI 工作台…</p>}>
          <AiWorkbenchPage />
        </Suspense>
      ) : (
      <AppShell>
        <Routes>
          <Route path="/" element={<Navigate replace to="/interview" />} />
          <Route path="/interview" element={<DashboardPage />} />
          <Route
            path="/interviews"
            element={
              <Suspense fallback={<p>加载名单…</p>}>
                <InterviewListPage />
              </Suspense>
            }
          />
          <Route path="/interviews/new" element={<InterviewFormPage create />} />
          <Route path="/interviews/:id/record" element={<InterviewFormPage />} />
          <Route path="/interviews/:id" element={<InterviewDetailPage />} />
          <Route
            path="/ai-talk-lab"
            element={
              <Suspense fallback={<p>加载练习…</p>}>
                <AiTalkLabPage />
              </Suspense>
            }
          />
          <Route
            path="/ai-interview-assistant"
            element={
              <Suspense fallback={<p>加载 AI 助教…</p>}>
                <AiInterviewAssistantPage />
              </Suspense>
            }
          />
          <Route path="/plans" element={<Navigate to="/interviews" replace />} />
          <Route path="/stats" element={<Navigate to="/interview" replace />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/interview" replace />} />
        </Routes>
      </AppShell>
      )}
    </QueryClientProvider>
  );
}
