import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
  ClipboardCheck,
  FilePenLine,
  UsersRound,
} from 'lucide-react';
import { InterviewLoadError } from '../components/InterviewLoadError';
import { PageHeader } from '../components/PageHeader';
import { useRosterActions } from '../components/InterviewOperations';
import { InterviewDetailButton } from '../components/InterviewDetailDialog';
import { Button } from '../components/ui/button';
import { matchesTask, tasks, useTasks } from '../lib/tasks';
import { filterDashboardRows } from '../lib/dashboardScope';
import { useAccountIdentity } from '../lib/accountContext';
import './roster.css';
import './workbench.css';

const icons: Record<string, typeof UsersRound> = {
  confirm: UsersRound,
  report: CheckCircle2,
  interview: CalendarClock,
  record: FilePenLine,
  done: ClipboardCheck,
};

/** 任务卡直接切换访谈业务队列。 */
export function DashboardPage() {
  const { rows, count, preview, warning, isLoading, isError, error, refetch } = useTasks();
  const account = useAccountIdentity();
  const [filter, setFilter] = useState('all');
  const scopeLoading = !preview && !account.loaded;
  const scopedRows = preview ? rows : filterDashboardRows(rows, account);
  const queue = scopedRows.filter((r) =>
    filter === 'all' ? r.stage !== 'done' : matchesTask(r, filter),
  );
  const visible = queue.slice(0, 8);
  const ops = useRosterActions(visible, preview || !isError, preview);
  const path = (stage: string) => '/interviews?stage=' + stage + (preview ? '&preview=1' : '');
  if (!preview && isError)
    return (
      <>
        <InterviewLoadError error={error} retry={() => refetch()} />
        {import.meta.env.DEV && <Link to="/?preview=1">预览示例工作台</Link>}
      </>
    );
  return (
    <div className="workbench">
      <PageHeader
        title="访谈工作台"
        actions={
          <>
            {ops.planAddAction || (
              <Button
                variant="outline"
                size="sm"
                className="text-[13px]"
                disabled
                title="当前账号没有添加访谈计划权限"
              >
                <CalendarPlus />
                添加访谈计划
              </Button>
            )}
            {ops.createActions}
          </>
        }
      />
      {warning && <div className="task-note">{warning}</div>}
      <section aria-label="按任务筛选" className="task-switch">
        {tasks.map(([key, title]) => {
          const Icon = icons[key];
          return (
            <button
              key={key}
              aria-pressed={filter === key}
              onClick={() => {
                ops.clear();
                setFilter(filter === key ? 'all' : key);
              }}
            >
              <span>
                <Icon size={16} />
                {title}
              </span>
              <strong>{scopeLoading ? '—' : count(key, scopedRows)}</strong>
            </button>
          );
        })}
      </section>
      <div className="bench-columns workbench-columns">
        <section className="task-panel">
          <header>
            <h2>
              {tasks.find(([key]) => key === filter)?.[1] || '我的待办'} <small>{queue.length}</small>
            </h2>
            <Link to={path(filter)}>
              查看名单 <ArrowRight size={14} />
            </Link>
          </header>
          {ops.toolbar}
          {visible.map((r) => (
            <div className="bench-row" key={r.id} data-stage={r.stage}>
              <div>{ops.checkbox(r)}</div>
              <div>
                <strong>{r.studentName}</strong>
                <small>
                  {r.studentNumber} · {r.college}
                </small>
              </div>
              <div>
                <span className="bench-stage">{r.statusLabel}</span>
                <small>{r.source + ' · ' + r.interviewTime.slice(5, 16)}</small>
              </div>
              <div className="row-actions">
                {ops.menu(r)}
                {ops.canView(r) && (
                  <InterviewDetailButton row={r} canView canEdit={ops.canEdit(r)} />
                )}
              </div>
            </div>
          ))}
          {!visible.length && (
            <div className="p-8 text-center text-muted-foreground">
              {isLoading || scopeLoading ? '正在读取任务…' : '暂无匹配任务'}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
