import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { useRosterActions } from '../components/InterviewOperations';
import { InterviewDetailBody } from '../components/InterviewDetailDialog';
import { useTasks } from '../lib/tasks';
import './workbench.css';

/** 直接访问详情地址时的兜底页面；名单中的「详情」入口以弹窗展示同一只读内容。 */
export function InterviewDetailPage() {
  const id = Number(useParams().id);
  const { rows, isLoading, isError, warning } = useTasks();
  const row = rows.find((r) => r.id === id);
  const ops = useRosterActions(row ? [row] : [], !!row);
  const back = (
    <Link to="/interviews" className="back-icon-btn" aria-label="返回名单" title="返回名单">
      <ArrowLeft size={16} />
    </Link>
  );
  if (!row || isError)
    return (
      <div className="task-panel p-6">
        {back}
        <div className="mt-4">{isLoading ? '正在读取…' : warning || '当前可访问的名单中未找到此访谈'}</div>
      </div>
    );
  return (
    <section className="workbench">
      <PageHeader
        title={row.studentName + '的访谈'}
        leading={back}
        actions={<div className="row-actions">{ops.menu(row)}</div>}
      />
      {ops.toolbar}
      <InterviewDetailBody row={row} canView={!!ops.canView(row)} canEdit={ops.canEdit(row)} />
    </section>
  );
}
