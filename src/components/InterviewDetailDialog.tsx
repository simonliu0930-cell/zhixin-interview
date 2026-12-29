import { useRef, useState } from 'react';

import { AlertTriangle, ClipboardCheck, X } from 'lucide-react';
import { AssessmentInfo } from './AssessmentInfo';

import { assessmentKey } from '../lib/tasks';

import type { InterviewListItem } from '../types/interview';

type DetailWarningItem = {
  scale: string;
  item: string;
  reason: string;
};

type DetailAssessmentWarning = {
  levelText: string;
  warnings: DetailWarningItem[];
  emptyMessage: string;
};

export function InterviewDetailBody({
  row,
  canView,
  canEdit,
  enabled = true,
}: {
  row: InterviewListItem;
  canView: boolean;
  canEdit: boolean;
  enabled?: boolean;
}) {
  const assessmentWarning: DetailAssessmentWarning = {
    levelText: row.assessmentLevel,
    warnings: row.warningCount
      ? [{ scale: row.sourceDetail, item: row.riskLabel, reason: String(row.raw.topic) }]
      : [],
    emptyMessage: '暂无预警明细',
  };
  const fields = [
    ['预约时间', row.scheduledTime],
    ['访谈主题', row.raw.topic],
    ['历史访谈笔记', row.raw.history],
    ['访谈内容', row.raw.content],
    ['访谈分析', row.raw.result],
    ['访谈结果', row.raw.outcome],
    ['问题类型', Array.isArray(row.raw.types) ? (row.raw.types as string[]).join('、') : ''],
    ['访谈结论', row.raw.conclusion],
    ['教师评估', row.riskLabel],
    ['AI 辅助要点 · 模拟', row.raw.tip],
  ];
  return (
    <div className="bench-columns interview-detail-body">
      <section className="task-panel">
        <header>
          <h2>
            <ClipboardCheck size={17} />
            访谈档案
          </h2>
          <span>{row.statusLabel}</span>
        </header>
        <div className="p-5">
          <div className="mb-3 font-medium">
            {row.studentNumber} · {row.college} · {row.major} · {row.className}
          </div>
          <div className="mb-4 flex flex-wrap gap-x-5 gap-y-1 text-slate-600">
            {row.number && <span>编号：{row.number}</span>}
            <span>来源：{row.sourceDetail === '-' ? row.source : row.sourceDetail}</span>
            {assessmentKey(row) && <AssessmentInfo row={row} preview={false} />}
            <span>访谈人：{row.interviewer}</span>
            <span>创建于：{row.interviewTime}</span>
          </div>
          {fields.map(([title, text]) => (
            <div key={String(title)} className="archive-field">
              <h3>{String(title)}</h3>
              <div className="archive-field-value">{String(text || '待填写')}</div>
            </div>
          ))}
        </div>
      </section>
      {assessmentWarning && (
        <section className="task-panel detail-warning-panel" aria-labelledby="detail-warning-title">
          <header>
            <h2 id="detail-warning-title">
              <AlertTriangle size={16} />
              测评预警
            </h2>
          </header>
          <div className="p-5">
            <div className="archive-field">
              <h3>测评预警等级</h3>
              <div className="archive-field-value">{assessmentWarning.levelText}</div>
            </div>
            <div className="archive-field">
              <h3>测评预警明细</h3>
              {assessmentWarning.warnings.length > 0 ? (
                <ul className="detail-warning-list">
                  {assessmentWarning.warnings.map((warning, index) => (
                    <li key={index} className="detail-warning-item">
                      <div className="detail-warning-item-head">
                        <strong className="detail-warning-scale">{warning.scale}</strong>
                        <span className="detail-warning-metric">{warning.item}</span>
                      </div>
                      <div className="detail-warning-reason">{warning.reason}</div>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="archive-field-value">{assessmentWarning.emptyMessage}</div>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

/** 表格操作列「详情」入口：以弹窗展示只读详情，打开时才请求数据。 */
export function InterviewDetailButton({
  row,
  canView,
  canEdit,
}: {
  row: InterviewListItem;
  canView: boolean;
  canEdit: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [opened, setOpened] = useState(false);
  return (
    <>
      <a
        href={import.meta.env.BASE_URL + 'interviews/' + row.id}
        role="button"
        onClick={(event) => {
          event.preventDefault();
          setOpened(true);
          dialog.current?.showModal();
        }}
      >
        详情
      </a>
      <dialog
        ref={dialog}
        aria-label={row.studentName + '的访谈详情'}
        className="operation-dialog interview-detail-dialog fixed inset-0 m-auto max-h-[90dvh] w-[min(920px,96vw)] overflow-auto rounded-lg bg-white p-5 text-left text-sm font-normal shadow-lg backdrop:bg-black/30"
        onClose={() => setOpened(false)}
      >
        <div className="operation-heading">
          <strong>{row.studentName}的访谈详情</strong>
          <button type="button" aria-label="关闭" onClick={() => dialog.current?.close()}>
            <X size={18} />
          </button>
        </div>
        {opened && <InterviewDetailBody row={row} canView={canView} canEdit={canEdit} />}
      </dialog>
    </>
  );
}
