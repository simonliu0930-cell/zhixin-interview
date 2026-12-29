import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { OperationForm } from '../components/InterviewOperations';
import { showToast } from '../components/Toast';
import { recordActionLabel } from '../lib/interviewActions';
import { useTasks } from '../lib/tasks';

/** 新增访谈与访谈记录/编辑记录共用独立页面，保留应用总侧边栏。 */
export function InterviewFormPage({ create = false }: { create?: boolean }) {
  const params = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const client = useQueryClient();
  const { rows, preview, isLoading, isError, warning } = useTasks();
  const row = create ? undefined : rows.find((r) => r.id === Number(params.id));
  const state = location.state as { from?: string } | null;
  const from = state?.from;
  const fallback = '/interviews' + (preview ? '?preview=1' : '');
  const backTarget =
    from &&
    from.startsWith('/') &&
    !from.startsWith('//') &&
    !/^\/interviews\/(new|\d+\/record)(\?|$)/.test(from)
      ? from
      : fallback;
  if (!create && !row) {
    return (
      <section className="interview-form-page">
        <div className="interview-form-missing">
          <Link to={backTarget} className="back-icon-btn" aria-label="返回名单" title="返回名单">
            <ArrowLeft size={16} />
          </Link>
          <div className="mt-4">
            {isLoading
              ? '正在读取…'
              : isError
                ? '无法读取访谈名单，请从访谈名单进入。'
                : warning || '当前可访问的名单中未找到此访谈'}
          </div>
        </div>
      </section>
    );
  }
  const action = create ? 'adduser' : row!.hasRecord ? 'editiv' : 'addiv';
  const label = create ? '新增访谈' : recordActionLabel(action as 'addiv' | 'editiv', row!);
  return (
    <OperationForm
      row={row}
      create={create}
      close={() => navigate(backTarget, { replace: true })}
      saved={() => {
        void client.invalidateQueries({ queryKey: ['interviews'] });
        showToast(label + '成功', 'success');
        navigate(backTarget, {
          replace: true,
          state: { ...(state || {}), notice: label + '成功' },
        });
      }}
    />
  );
}
