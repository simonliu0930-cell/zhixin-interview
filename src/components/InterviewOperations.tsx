import { useEffect,useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { CalendarPlus, Plus } from 'lucide-react';
import { Button } from './ui/button';
import { showToast } from './Toast';
import { useTasks } from '../lib/tasks';
import { book, date, load, save, prefix, risks, transition, update } from '../sandbox/store';
import type { InterviewListItem as Row, RiskLevel } from '../types/interview';
import './operations.css';
export function useRosterActions(rows: Row[], enabled: boolean, preview = false) {
  const client = useQueryClient();
  const loc = useLocation();
  const state = { from: loc.pathname + loc.search };
  const [ids, set] = useState<number[]>([]);
  const clear = () => set([]);
  function advance(selected: number[]) {
    update((items) =>
      items
        .filter((r) => selected.includes(r.id))
        .forEach((r) => {
          if (r.stage === 'confirm') transition(r, 'report');
          else if (r.stage === 'report') transition(r, 'interview');
          else if (r.stage === 'risk') transition(r, 'done');
          else if (r.stage === 'interview') transition(r, 'record');
        }),
    );
    clear();
    void client.invalidateQueries({ queryKey: ['interviews'] });
    showToast('访谈状态已更新', 'success');
  }
  const labels = { confirm: '确认', report: '报到', interview: '结束', record: '', done: '', risk: '已跟进' };
  return {
    clear,
    canView: (_r: Row) => true,
    canEdit: (_r: Row) => true,
    planAddAction: (
      <Button size="sm" variant="outline" asChild>
        <Link state={state} to="/interviews/new?plan=1">
          <CalendarPlus />
          添加访谈计划
        </Link>
      </Button>
    ),
    createActions: (
      <Button size="sm" asChild>
        <Link state={state} to="/interviews/new">
          <Plus />
          新增访谈
        </Link>
      </Button>
    ),
    checkbox: (r: Row) => (
      <input
        aria-label={'选择' + r.studentName}
        type="checkbox"
        checked={ids.includes(r.id)}
        onChange={(e) => set(e.target.checked ? [...ids, r.id] : ids.filter((id) => id !== r.id))}
      />
    ),
    selectAll: (
      <input
        aria-label="全选"
        type="checkbox"
        checked={!!rows.length && rows.every((r) => ids.includes(r.id))}
        onChange={(e) => set(e.target.checked ? rows.map((r) => r.id) : [])}
      />
    ),
    toolbar: ids.length > 0 && (
      <div className="flex items-center gap-4 p-3">
        已选 {ids.length} 项
        {Object.entries(labels)
          .filter(([key, label]) => label && rows.some((r) => ids.includes(r.id) && r.stage === key))
          .map(([key, label]) => (
            <Button
              key={key}
              size="sm"
              onClick={() =>
                advance(rows.filter((r) => ids.includes(r.id) && r.stage === key).map((r) => r.id))
              }
            >
              批量{label}
            </Button>
          ))}
        <button onClick={clear}>取消选择</button>
      </div>
    ),
    menu: (r: Row) => (
      <>
        {labels[r.stage] && <button onClick={() => advance([r.id])}>{labels[r.stage]}</button>}
        {!['confirm', 'report'].includes(r.stage) && (
          <Link state={state} to={'/interviews/' + r.id + '/record'}>
            {r.hasRecord ? '编辑记录' : r.stage === 'record' ? '补充记录' : '访谈记录'}
          </Link>
        )}
      </>
    ),
  };
}
export function OperationForm({
  row,
  create,
  close,
  saved,
}: {
  row?: Row;
  create: boolean;
  close: () => void;
  saved: () => void;
}) {
  const { rows } = useTasks();
  const plan = useLocation().search.includes('plan=1');
  const students = [...new Map(rows.map((r) => [r.studentId, r])).values()];
  const draftKey = 'draft.' + row?.id;
  const draft = load(draftKey, {
    content: String(row?.raw.content || ''),
    result: String(row?.raw.result || ''),
  });
  const [content, setContent] = useState(draft.content);
  const [result, setResult] = useState(draft.result);
  const [query, setQuery] = useState('');
  const masked=rows[0]?.studentName==='******'
  useEffect(()=>{if(masked)setQuery('')},[masked])
  const [ai, setAi] = useState(false);
  const template = load('template', '本次讨论：\n学生的想法：\n约定事项：');
  return (
    <form
      className="local-form"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const value = (name: string) => String(data.get(name) || '').trim();
        if (create) {
          if (!value('topic')) return showToast('请填写主题', 'error');
          update((items) => {
            let time = new Date(value('time'));
            for (const id of data.getAll('student')) {
              book(
                items,
                String(id),
                new Date(time.getTime() - time.getTimezoneOffset() * 60000)
                  .toISOString()
                  .slice(0, 16)
                  .replace('T', ' '),
                value('topic'),
              );
              time.setMinutes(time.getMinutes() + 30);
            }
          });
        } else {
          if (!content.trim()) return showToast('请填写访谈内容', 'error');
          update((items) => {
            const r = items.find((x) => x.id === row!.id)!;
            Object.assign(r.raw, { content, result });
            r.useAi = ai;
            r.reviewConfirmed = true;
            transition(r, value('stage') === 'risk' ? 'risk' : 'done', value('risk') as RiskLevel);
          });
        }
        if (row) localStorage.removeItem(prefix + draftKey);
        saved();
      }}
    >
      <h2>{create ? (plan ? '添加访谈计划' : '新增访谈') : row!.studentName + ' · 访谈记录'}</h2>
      {create ? (
        <>
          <input placeholder="搜索姓名或学号" value={query} onChange={(e) => setQuery(e.target.value)} />
          <label>
            {plan ? '选择学生（可多选，每人间隔 30 分钟）' : '选择学生'}
            <select multiple={plan} name="student" required>
              {students
                .filter((r) => (r.studentName + r.studentNumber).includes(query))
                .map((r) => (
                  <option key={r.studentId} value={r.studentId}>
                    {r.studentName} · {r.studentNumber} · {r.college}
                    {r.className} · 序号 {r.studentId}
                  </option>
                ))}
            </select>
          </label>
          <label>
            预约时间
            <input type="datetime-local" required name="time" defaultValue={date(1).replace(' ', 'T')} />
          </label>
          <label>
            访谈主题
            <input required name="topic" placeholder="例如：新学期适应回访" />
          </label>
        </>
      ) : (
        <>
          <aside>
            {row!.studentNumber} · {row!.college}
            {row!.className} · {String(row!.raw.topic)}
            <br />
            上次记录　{String(row!.raw.history)}
          </aside>
          <div className="flex flex-wrap gap-3">
            <Button variant="outline" type="button" onClick={() => setContent(content + template)}>
              插入记录模板
            </Button>
            <Button
              variant="outline"
              type="button"
              onClick={() => {
                save(draftKey, { content, result });
                showToast('草稿已保存在本机');
              }}
            >
              保存草稿
            </Button>
            <Button variant="outline" type="button" onClick={() => setAi(true)}>
              AI 辅助访谈
            </Button>
          </div>
          {ai && (
            <aside>
              本地模拟 · {load('prompt', '从学生视角提出开放式问题')}
              <br />
              {String(row!.raw.tip)}
              <br />
              <button type="button" onClick={() => setResult(result + '下次回访：' + row!.raw.tip)}>
                ＋ 加入访谈分析
              </button>
              <br />
              <button
                type="button"
                onClick={() =>
                  setContent(
                    content +
                      '\n教师：上次我们聊到' +
                      row!.raw.topic +
                      '，最近有什么变化？\n学生：我试着把想法写下来，再找信任的人一起聊，感觉比之前更容易开口了。',
                  )
                }
              >
                ＋ 插入模拟转录片段
              </button>
            </aside>
          )}
          <label>
            访谈内容
            <textarea
              rows={5}
              required
              value={content}
              onChange={(e) => {
                setContent(e.target.value);
                save(draftKey, { content: e.target.value, result });
              }}
            />
          </label>
          <label>
            访谈分析
            <textarea
              rows={3}
              required={load('required', false)}
              value={result}
              onChange={(e) => {
                setResult(e.target.value);
                save(draftKey, { content, result: e.target.value });
              }}
            />
          </label>
          <label>
            教师评估
            <select name="risk" defaultValue={row!.riskLevel}>
              {Object.entries(risks).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label>
            访谈状态
            <select name="stage" defaultValue={row!.stage === 'risk' ? 'risk' : 'done'}>
              <option value="done">已完成</option>
              <option value="risk">需跟进</option>
            </select>
          </label>
          {ai && (
            <label className="!flex">
              <input className="!w-auto" type="checkbox" required />
              已人工复核辅助内容
            </label>
          )}
        </>
      )}
      <div className="flex justify-end gap-3">
        <Button variant="outline" type="button" onClick={close}>
          取消
        </Button>
        <Button type="submit">{create ? '保存预约' : '保存访谈记录'}</Button>
      </div>
    </form>
  );
}
