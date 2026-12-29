import { useState, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import type { InterviewListItem } from '../types/interview';

/** 按访谈 ID 定位来源快照，不以学生最近一次测评替代。 */
export function AssessmentInfo({
  row,
  preview,
  label,
}: {
  row: InterviewListItem;
  preview: boolean;
  label?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [opened, setOpened] = useState(false);
  const { data, isLoading, isError } = useQuery({
    queryKey: ['interviews', 'assessment', row.id],
    enabled: opened && !preview,
    retry: false,
    queryFn: async () => ({
      text: [row.sourceDetail, row.assessmentLevel],
      reasons: row.warningCount ? [String(row.raw.topic)] : [],
    }),
  });
  return (
    <>
      <button
        className="text-blue-700"
        onClick={() => {
          setOpened(true);
          dialog.current?.showModal();
        }}
      >
        {label ?? (row.assessmentLevel && row.assessmentLevel !== '-' ? row.assessmentLevel : row.source)}
      </button>
      <dialog
        ref={dialog}
        className="operation-dialog fixed inset-0 m-auto w-[min(500px,94vw)] rounded-lg bg-white p-5 shadow-lg backdrop:bg-black/30"
        onClose={() => setOpened(false)}
      >
        <div className="flex items-center justify-between">
          <strong>来源测评 · {row.studentName}</strong>
          <button aria-label="关闭" onClick={() => dialog.current?.close()}>
            <X size={18} />
          </button>
        </div>
        <div className="my-4">
          {data?.text.join(' · ') || [row.sourceDetail, row.assessmentLevel].join(' · ')}
        </div>
        {preview
          ? '示例数据 · ' + row.warningCount + ' 条预警'
          : isLoading
            ? '加载中…'
            : isError
              ? '无法读取测评明细'
              : data?.reasons.length
                ? data.reasons.map((reason, i) => (
                    <div key={i} className="whitespace-normal border-t py-2">
                      {reason}
                    </div>
                  ))
                : '暂无预警明细'}
      </dialog>
    </>
  );
}
