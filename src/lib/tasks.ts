import type { InterviewListItem as Row } from '../types/interview';
import { fetchInterviews } from './api';
import { useQuery } from '@tanstack/react-query';


export const tasks = [
  ['confirm', '待确认'],
  ['report', '待报到'],
  ['interview', '待访谈'],
  ['record', '待补记录'],
  ['done', '已完成'],
] as const;

/** 风险与业务进度独立匹配。 */
export function matchesTask(row: Row, task: string) {
  if (task === 'declined') return Number(row.raw.confirm_status) === 2;
  if (task === 'done') return row.stage === 'done' && Number(row.raw.confirm_status) !== 2;
  if (task === 'risk') return row.stage === 'risk';
  return task === 'all' || row.stage === task;
}

export function useTasks() {
  const preview = false;
  const query = useQuery({
    queryKey: ['interviews', 'roster'],
    enabled: !preview,
    retry: false,
    queryFn: () => fetchInterviews(),
  });
  const rows = query.isError ? [] : (query.data?.list ?? []);
  const records = rows.filter((r) => r.hasRecord);
  const missingRisk = !preview && records.some((r) => !r.riskAvailable);
  const unavailable = (stage: string) => stage === 'risk' && missingRisk;
  const count = (stage: string, list = rows) => {
    const n = list.filter((r) => matchesTask(r, stage)).length;
    return query.isLoading ? '—' : unavailable(stage) ? (n ? n + '+' : '—') : n;
  };
  return {
    ...query,
    preview,
    rows,
    count,
    unavailable,
    warning: preview ? '示例数据 · 操作仅供预览' : query.data?.warning,
  };
}

/** 按上游测评标识聚合，缺少标识时不合并同名测评。 */
export function assessmentKey(row: Row) {
  if (row.raw.source !== 'psychology' && row.source !== '心理测评') return '';
  return Number(row.raw.source_id) > 0 ? String(row.raw.source_id) : 'row-' + row.id;
}

/** 以访谈创建时间排序，同一测评可多次转入。 */
export function assessmentGroups(rows: Row[]) {
  const groups = new Map<string, Row[]>();
  for (const row of rows) {
    const key = assessmentKey(row);
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(row);
  }
  return [...groups]
    .map(([key, items]) => ({
      key,
      items,
      name: items[0].sourceDetail !== '-' ? items[0].sourceDetail : '来源测评未命名',
      latest: items
        .map((r) => r.interviewTime)
        .sort()
        .at(-1),
      pending: items.filter((r) => r.stage === 'confirm').length,
      recorded: items.filter((r) => r.hasRecord).length,
    }))
    .sort((a, b) => (b.latest || '').localeCompare(a.latest || ''));
}
