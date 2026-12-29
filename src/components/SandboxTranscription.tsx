import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MutableRefObject,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { AudioLines, Info, LoaderCircle, Mic, RotateCcw, Sparkles, Upload, X } from 'lucide-react';
import { Button } from './ui/button';
import { showToast } from './Toast';
import { risks } from '../sandbox/store';
import type { InterviewListItem as Row } from '../types/interview';
import './transcription.css';

/** 表单可被 AI 总结覆盖的字段集合（沙盒访谈评估板块）。 */
export interface TranscriptionFormValues {
  content: string;
  result: string;
  outcome: string;
  risk: string;
  types: string[];
  conclusion: string;
}

export interface TranscriptionController {
  /** 教师手动修改被覆盖字段后调用，撤销失效。 */
  invalidateUndo(): void;
}

type Sentence = { speaker: number; text: string; recorded_at: number };
type Summary = {
  interview_content: string;
  interview_result: string;
  interview_outcome: string;
  suggestions: { problem_types: string[]; iv_psy_abnormal: string; risk_assessment_code: string };
};
type View = 'choice' | 'upload' | 'realtime-ready' | 'realtime-recording' | 'transcript';
type UploadState = 'empty' | 'selected' | 'uploading' | 'processing';

const DRAWER_MIN_WIDTH = 360;
const DRAWER_MAX_WIDTH = 760;
const FORM_MIN_WIDTH = 400;
const DRAWER_SPLIT_QUERY = '(min-width: 1064px)';

const TYPE_OPTIONS = ['学习压力', '同伴关系', '亲子沟通', '情绪困扰', '适应问题'];
const CONCLUSION_OPTIONS = ['未见异常', '一般关注', '重点关注', '待评估'];

/** 沙盒模拟对话脚本：基于虚构访谈主题生成师生交替语句。 */
function mockDialogue(row: Row): Sentence[] {
  const topic = String(row.raw.topic || '近况交流');
  const note = String(row.raw.history || '').split(' · ')[1] || '最近状态有一些起伏。';
  const tip = String(row.raw.tip || '先了解对方希望讨论的具体情境。');
  const lines: Array<[number, string]> = [
    [0, `上次我们聊到「${topic}」，最近有什么变化？`],
    [1, note],
    [0, '听起来这段时间你一直在努力调整，哪一次让你感觉从容一些？'],
    [1, '有几次我把想法写下来之后，感觉没那么乱了。'],
    [0, tip],
    [1, '我愿意先试一件小事，从明天开始。'],
    [0, '很好，我们把这件小事记下来，下次一起回看。'],
    [1, '嗯，谢谢老师，我知道下一步可以怎么做了。'],
  ];
  const base = Date.now() - lines.length * 45_000;
  return lines.map(([speaker, text], i) => ({ speaker, text, recorded_at: base + i * 45_000 }));
}

/** 沙盒模拟三栏总结：访谈内容 / 访谈分析 / 访谈结果 + 分类建议。 */
function mockSummary(row: Row, dialogue: Sentence[]): Summary {
  const studentLines = dialogue.filter((s) => s.speaker === 1).map((s) => s.text);
  const topic = String(row.raw.topic || '近况交流');
  const tip = String(row.raw.tip || '');
  const result = String(row.raw.result || '');
  const types = TYPE_OPTIONS.filter((t) =>
    topic.includes('考前') || topic.includes('学习') ? t === '学习压力'
      : topic.includes('同伴') ? t === '同伴关系'
        : topic.includes('亲子') ? t === '亲子沟通'
          : topic.includes('适应') || topic.includes('班级') ? t === '适应问题'
            : t === '情绪困扰',
  );
  const conclusion =
    row.riskLevel === 'none' ? '未见异常'
      : row.riskLevel === 'yellow' ? '一般关注'
        : row.riskLevel === 'orange' || row.riskLevel === 'red' ? '重点关注'
          : '待评估';
  return {
    interview_content:
      `本次访谈围绕「${topic}」展开。学生自述：${studentLines.slice(0, 2).join(' ') || '近期状态平稳。'} ` +
      '睡眠与饮食基本规律，学习节奏可按计划推进，愿意主动表达想法。',
    interview_result:
      (tip ? `建议：${tip} ` : '') +
      '总体判断：压力水平可控，情绪表达顺畅，暂无危机线索。下一步以拆分小目标与规律作息为主，持续观察。',
    interview_outcome:
      (result ? `上次约定回顾：${result} ` : '') +
      '师生共识：先尝试一件可完成的小事，一周后回访核对进展；如有需要可联系心理中心。',
    suggestions: {
      problem_types: types.length ? types : ['情绪困扰'],
      iv_psy_abnormal: conclusion,
      risk_assessment_code: row.riskLevel,
    },
  };
}

function formatDuration(ms: number): string {
  const total = Math.floor(ms / 1000);
  const m = String(Math.floor(total / 60)).padStart(2, '0');
  const s = String(total % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return (bytes / 1024 / 1024).toFixed(1) + ' MB';
  return Math.max(1, Math.round(bytes / 1024)) + ' KB';
}

function formatSentenceTime(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/** 轻量感叹号 Tooltip（抽屉内）。 */
function InfoTip({ text, label }: { text: string; label: string }) {
  return (
    <span className="tr-info-tip">
      <button type="button" className="tr-info-tip-btn" aria-label={label}>
        <Info size={14} />
      </button>
      <span className="tr-info-tip-bubble" role="tooltip">{text}</span>
    </span>
  );
}

/**
 * 沙盒 AI 转录抽屉：完整复刻源项目胶囊入口 + 可拖宽抽屉 + 方式选择 / 实时录音 /
 * 上传音频 / 对话记录 / AI 三栏总结交互；录音、上传、转写、总结全部为纯前端模拟，
 * 零真实后端接口调用。
 */
export function SandboxTranscription({
  row,
  readForm,
  writeForm,
  entryHost,
  controllerRef,
}: {
  row: Row;
  readForm: () => TranscriptionFormValues;
  writeForm: (values: Partial<TranscriptionFormValues>) => void;
  entryHost?: HTMLDivElement | null;
  controllerRef?: MutableRefObject<TranscriptionController | null>;
}) {
  const drawerRef = useRef<HTMLElement>(null);
  const handleRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const preferredWidth = useRef<number | null>(null);
  const drag = useRef<{ pointerId: number; startX: number; startWidth: number } | null>(null);
  const undoSnapshot = useRef<TranscriptionFormValues | null>(null);
  const timers = useRef<number[]>([]);

  const [drawerWidth, setDrawerWidth] = useState(0);
  const [maxDrawerWidthLimit, setMaxDrawerWidthLimit] = useState(DRAWER_MAX_WIDTH);
  const [canResize, setCanResize] = useState(true);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<View>('choice');
  const [mode, setMode] = useState<'realtime' | 'upload'>('realtime');
  const [tab, setTab] = useState<'dialogue' | 'ai'>('dialogue');
  const [dialogue, setDialogue] = useState<Sentence[]>([]);
  const [elapsed, setElapsed] = useState(0);
  const [paused, setPaused] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [uploadState, setUploadState] = useState<UploadState>('empty');
  const [file, setFile] = useState<{ name: string; size: number } | null>(null);
  const [uploadPercent, setUploadPercent] = useState(0);
  const [statusText, setStatusText] = useState('');
  const [taskStatus, setTaskStatus] = useState(0);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryGenerated, setSummaryGenerated] = useState(false);
  const [canUndo, setCanUndo] = useState(false);
  const [draft, setDraft] = useState<{ content: string; result: string; outcome: string }>({ content: '', result: '', outcome: '' });
  const [choiceDraft, setChoiceDraft] = useState<{ types: string[]; conclusion: string; risk: string } | null>(null);

  const later = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timers.current.push(id);
    return id;
  }, []);

  useEffect(() => () => {
    timers.current.forEach((id) => { window.clearTimeout(id); window.clearInterval(id); });
  }, []);

  /** 取当前视口允许的最大宽度，优先为左侧表单保留至少 400px。 */
  const getMaximumWidth = useCallback(() => {
    const viewport = document.documentElement.clientWidth;
    const main = document.querySelector<HTMLElement>('.main');
    if (!main) return Math.floor(Math.min(DRAWER_MAX_WIDTH, viewport * 0.6, viewport - FORM_MIN_WIDTH));
    const style = window.getComputedStyle(main);
    const padding = parseFloat(style.paddingLeft || '0') * 2;
    const mainWidth = main.getBoundingClientRect().width;
    return Math.floor(Math.min(DRAWER_MAX_WIDTH, viewport * 0.6, mainWidth - padding - FORM_MIN_WIDTH));
  }, []);

  const stopDrag = useCallback(() => {
    const current = drag.current;
    if (!current) return;
    drag.current = null;
    document.body.classList.remove('ai-interview-resizing');
    const element = handleRef.current;
    if (element?.hasPointerCapture?.(current.pointerId)) element.releasePointerCapture(current.pointerId);
  }, []);

  const syncWidth = useCallback(() => {
    const body = document.body;
    const desktop = window.matchMedia(DRAWER_SPLIT_QUERY).matches;
    const limit = getMaximumWidth();
    if (!desktop || limit <= DRAWER_MIN_WIDTH) {
      setCanResize(false);
      stopDrag();
      body.style.removeProperty('--interview-drawer-width');
      setDrawerWidth(Math.round(Math.min(500, window.innerWidth * 0.46)));
      setMaxDrawerWidthLimit(DRAWER_MAX_WIDTH);
      return;
    }
    setCanResize(true);
    const defaultWidth = Math.min(500, window.innerWidth * 0.46);
    const width = Math.round(
      Math.min(limit, Math.max(DRAWER_MIN_WIDTH, preferredWidth.current === null ? defaultWidth : preferredWidth.current)),
    );
    body.style.setProperty('--interview-drawer-width', width + 'px');
    setDrawerWidth(width);
    setMaxDrawerWidthLimit(limit);
  }, [getMaximumWidth, stopDrag]);

  useEffect(() => {
    const body = document.body;
    body.classList.add('ai-interview-layout');
    syncWidth();
    window.addEventListener('resize', syncWidth);
    return () => {
      window.removeEventListener('resize', syncWidth);
      body.classList.remove('ai-interview-layout', 'ai-interview-expanded', 'ai-interview-resizing');
      body.style.removeProperty('--interview-drawer-width');
    };
  }, [syncWidth]);

  useEffect(() => {
    document.body.classList.toggle('ai-interview-expanded', open);
    if (!open) stopDrag();
  }, [open, stopDrag]);

  const wasOpen = useRef(false);
  useEffect(() => {
    // 抽屉收起后把焦点还给胶囊入口。
    if (wasOpen.current && !open) {
      const active = document.activeElement;
      if (!active || active === document.body || drawerRef.current?.contains(active)) {
        const capsule = (entryHost || document).querySelector<HTMLButtonElement>('.transcription-capsule');
        window.requestAnimationFrame(() => capsule?.focus({ preventScroll: true }));
      }
    }
    wasOpen.current = open;
  }, [open, entryHost]);

  useEffect(() => {
    if (!open) return;
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape' && !event.defaultPrevented && !document.querySelector('dialog[open]')) {
        setOpen(false);
      }
    }
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [open]);

  /** 对话区自动滚动到底部。 */
  useEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    window.requestAnimationFrame(() => {
      body.scrollTop = body.scrollHeight;
    });
  }, [dialogue, tab, view]);

  /** 实时录音：计时 + 定时追加模拟语句。 */
  useEffect(() => {
    if (view !== 'realtime-recording' || paused || finishing) return;
    const tick = window.setInterval(() => setElapsed((ms) => ms + 1000), 1000);
    const script = mockDialogue(row);
    let index = dialogue.length;
    const feed = window.setInterval(() => {
      if (index >= script.length) return;
      const sentence = { ...script[index], recorded_at: Date.now() };
      index += 1;
      setDialogue((current) => [...current, sentence]);
    }, 2200);
    return () => {
      window.clearInterval(tick);
      window.clearInterval(feed);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, paused, finishing, row.id]);

  function resetTask() {
    timers.current.forEach((id) => { window.clearTimeout(id); window.clearInterval(id); });
    timers.current = [];
    setView('choice');
    setTab('dialogue');
    setDialogue([]);
    setElapsed(0);
    setPaused(false);
    setFinishing(false);
    setUploadState('empty');
    setFile(null);
    setUploadPercent(0);
    setStatusText('');
    setTaskStatus(0);
    setSummary(null);
    setSummaryLoading(false);
    setSummaryGenerated(false);
    setCanUndo(false);
    undoSnapshot.current = null;
    setChoiceDraft(null);
  }

  function startRealtime() {
    setMode('realtime');
    setDialogue([]);
    setElapsed(0);
    setPaused(false);
    setView('realtime-recording');
    setTab('dialogue');
    setTaskStatus(40);
  }

  function finishRealtime() {
    setFinishing(true);
    setStatusText('正在保存转录内容并结束任务，请稍候...');
    later(() => {
      setFinishing(false);
      setTaskStatus(60);
      setView('transcript');
      setStatusText('转录已完成，可生成 AI 总结');
    }, 900);
  }

  function chooseFile(list: FileList | null) {
    const picked = list?.[0];
    if (!picked) return;
    setFile({ name: picked.name, size: picked.size });
    setUploadState('selected');
    setStatusText('录音文件已准备');
  }

  function useDemoFile() {
    setFile({ name: '沙盒示例录音-' + String(row.raw.topic || '访谈') + '.mp3', size: 3_460_000 });
    setUploadState('selected');
    setStatusText('示例录音已准备（沙盒虚构音频）');
  }

  function startUpload() {
    setUploadState('uploading');
    setUploadPercent(0);
    setStatusText('正在上传录音文件（沙盒模拟）');
    const step = window.setInterval(() => {
      setUploadPercent((percent) => {
        const next = Math.min(100, percent + 14);
        if (next >= 100) {
          window.clearInterval(step);
          setUploadState('processing');
          setStatusText('转录任务已提交，请勿关闭或重复提交。');
          later(() => {
            setMode('upload');
            setDialogue(mockDialogue(row));
            setTaskStatus(60);
            setView('transcript');
            setTab('dialogue');
            setStatusText('转录已完成，可生成 AI 总结');
            showToast('沙盒转录已完成', 'success');
          }, 1200);
        }
        return next;
      });
    }, 180);
    timers.current.push(step);
  }

  function generateSummary() {
    if (summaryLoading) return;
    setSummaryLoading(true);
    setTab('ai');
    setStatusText('正在生成AI总结');
    later(() => {
      const next = mockSummary(row, dialogue);
      setSummary(next);
      setDraft({ content: next.interview_content, result: next.interview_result, outcome: next.interview_outcome });
      setChoiceDraft(null);
      setSummaryGenerated(true);
      setSummaryLoading(false);
      setTaskStatus(70);
      setStatusText('AI总结已生成，请确认后覆盖或保存');
      showToast('AI总结已生成（沙盒演示）', 'success');
    }, 1400);
  }

  const currentChoices = () => {
    const suggestions = summary?.suggestions;
    return choiceDraft || {
      types: suggestions?.problem_types || [],
      conclusion: suggestions?.iv_psy_abnormal || '',
      risk: suggestions?.risk_assessment_code || '',
    };
  };

  /** 覆盖到表单：仅空白 / 全部；覆盖前快照供撤销。 */
  function overwrite(mode: 'blank' | 'all') {
    if (!summary) return;
    const choices = currentChoices();
    const before = readForm();
    const patch: Partial<TranscriptionFormValues> = {};
    const fill = (key: 'content' | 'result' | 'outcome', value: string) => {
      if (mode === 'all' || !before[key].trim()) patch[key] = value;
    };
    fill('content', draft.content);
    fill('result', draft.result);
    fill('outcome', draft.outcome);
    if (mode === 'all' || !before.types.length) patch.types = choices.types;
    if (mode === 'all' || !before.conclusion) patch.conclusion = choices.conclusion;
    if (mode === 'all' || before.risk === 'unknown') patch.risk = choices.risk;
    undoSnapshot.current = before;
    writeForm(patch);
    setCanUndo(true);
    showToast(mode === 'all' ? '已覆盖全部访谈评估字段，可撤销' : '已覆盖空白字段，可撤销', 'success');
  }

  function undoOverwrite() {
    if (!undoSnapshot.current) return;
    writeForm(undoSnapshot.current);
    undoSnapshot.current = null;
    setCanUndo(false);
    showToast('已撤销本次覆盖', 'info');
  }

  useEffect(() => {
    if (!controllerRef) return;
    controllerRef.current = {
      invalidateUndo() {
        undoSnapshot.current = null;
        setCanUndo(false);
      },
    };
    return () => {
      controllerRef.current = null;
    };
  }, [controllerRef]);

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || !event.isPrimary || drag.current || !open) return;
    const element = event.currentTarget;
    element.setPointerCapture(event.pointerId);
    const startWidth = drawerRef.current?.getBoundingClientRect().width ?? drawerWidth;
    drag.current = { pointerId: event.pointerId, startX: event.clientX, startWidth };
    document.body.classList.add('ai-interview-resizing');
    element.focus({ preventScroll: true });
    event.preventDefault();
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const current = drag.current;
    if (!current || event.pointerId !== current.pointerId) return;
    preferredWidth.current = Math.min(
      getMaximumWidth(),
      Math.max(DRAWER_MIN_WIDTH, current.startWidth + current.startX - event.clientX),
    );
    syncWidth();
  }

  function onPointerEnd(event: ReactPointerEvent<HTMLDivElement>) {
    if (drag.current && event.pointerId === drag.current.pointerId) stopDrag();
  }

  function onHandleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const step = event.key === 'ArrowLeft' ? 16 : -16;
    preferredWidth.current = Math.min(
      getMaximumWidth(),
      Math.max(DRAWER_MIN_WIDTH, (Number(event.currentTarget.getAttribute('aria-valuenow')) || drawerWidth) + step),
    );
    syncWidth();
  }

  const canRestart = open && view !== 'choice' && !(view === 'transcript' && finishing) &&
    !(view === 'realtime-recording' && !finishing);
  const hasSummaryContent = Boolean(summary && (summary.interview_content || summary.interview_result || summary.interview_outcome));
  const choices = currentChoices();

  const tabs = (
    <div className="tr-ai-tabs" data-active-tab={tab}>
      <button type="button" className={tab === 'dialogue' ? 'tr-ai-tab-on' : ''} onClick={() => setTab('dialogue')}>对话记录</button>
      <button type="button" className={tab === 'ai' ? 'tr-ai-tab-on' : ''} onClick={() => setTab('ai')}>AI总结</button>
    </div>
  );

  const dialogueHtml = dialogue.length ? (
    <div className="tr-ai-dialogue">
      {dialogue.map((sentence, i) => (
        <div className="tr-ai-sentence" key={i}>
          <b>发言人{sentence.speaker + 1}</b>
          <em className="tr-ai-sentence-time">{formatSentenceTime(sentence.recorded_at)}</em>
          <span>{sentence.text}</span>
        </div>
      ))}
    </div>
  ) : (
    <div className="tr-ai-empty-dialogue">暂无转录内容，完成录音后将自动生成</div>
  );

  const summaryBlock = summaryLoading ? (
    <div className="tr-ai-summary-empty"><span>正在生成AI总结...</span></div>
  ) : hasSummaryContent && summary ? (
    <div className="tr-ai-summary">
      <div className="tr-ai-summary-title">
        访谈评估
        <InfoTip
          label="访谈评估说明"
          text="沙盒演示：三栏总结由本地虚构数据生成，仅供交互演示，不构成心理诊断或正式风险评估。覆盖前请人工核对。"
        />
      </div>
      <div className="tr-ai-summary-field">
        <label className="tr-ai-summary-field-label">
          访谈内容
          <InfoTip
            label="访谈内容生成依据"
            text="本模块参考生物—心理—社会模型与 5P 个案概念化框架，对访谈中可追溯的事实与学生自述进行分类整理，辅助教师了解学生近期状态、身心表现及学习生活情况。内容仅供人工核对，不构成心理诊断或正式风险评估。"
          />
        </label>
        <textarea
          className="tr-ai-summary-input"
          placeholder="记录学生近况、身心变化，以及学习和生活情况。"
          value={draft.content}
          onChange={(event) => setDraft((current) => ({ ...current, content: event.target.value }))}
        />
      </div>
      <div className="tr-ai-summary-field">
        <label>访谈分析</label>
        <textarea
          className="tr-ai-summary-input"
          placeholder="概括总体判断和下一步建议。"
          value={draft.result}
          onChange={(event) => setDraft((current) => ({ ...current, result: event.target.value }))}
        />
      </div>
      <div className="tr-ai-summary-field">
        <label>访谈结果</label>
        <textarea
          className="tr-ai-summary-input"
          placeholder="记录师生共识、后续约定和待核实事项。"
          value={draft.outcome}
          onChange={(event) => setDraft((current) => ({ ...current, outcome: event.target.value }))}
        />
      </div>
      <div className="tr-ai-summary-field">
        <span className="tr-ai-summary-choice-title">问题类型</span>
        <div className="tr-ai-summary-options" role="group" aria-label="问题类型">
          {TYPE_OPTIONS.map((option) => (
            <label key={option}>
              <input
                type="checkbox"
                checked={choices.types.includes(option)}
                onChange={(event) => {
                  const next = event.target.checked
                    ? [...choices.types, option]
                    : choices.types.filter((t) => t !== option);
                  setChoiceDraft({ ...choices, types: next });
                }}
              />
              <span>{option}</span>
            </label>
          ))}
        </div>
      </div>
      <div className="tr-ai-summary-field">
        <span className="tr-ai-summary-choice-title">
          访谈结论
          <InfoTip label="AI 建议说明" text="以下为 AI 建议，依据不足时留空；请核对并按需改选后填入。" />
        </span>
        <div className="tr-ai-summary-options" role="group" aria-label="访谈结论">
          {CONCLUSION_OPTIONS.map((option) => (
            <label key={option}>
              <input
                type="radio"
                name="tr-conclusion"
                checked={choices.conclusion === option}
                onClick={() => setChoiceDraft({ ...choices, conclusion: choices.conclusion === option ? '' : option })}
                onChange={() => {}}
              />
              <span>{option}</span>
            </label>
          ))}
        </div>
      </div>
      <div className="tr-ai-summary-field">
        <span className="tr-ai-summary-choice-title">
          风险评估
          <InfoTip label="AI 建议说明" text="以下为 AI 建议，依据不足时留空；请核对并按需改选后填入。" />
        </span>
        <div className="tr-ai-summary-options" role="group" aria-label="风险评估">
          {Object.entries(risks).map(([value, label]) => (
            <label key={value}>
              <input
                type="radio"
                name="tr-risk"
                checked={choices.risk === value}
                onClick={() => setChoiceDraft({ ...choices, risk: choices.risk === value ? '' : value })}
                onChange={() => {}}
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </div>
      <div className="tr-ai-actions">
        <button type="button" className="tr-btn tr-btn-warm tr-btn-sm" onClick={generateSummary}>重新总结</button>
        <button type="button" className="tr-btn tr-btn-primary tr-btn-sm" onClick={() => overwrite('blank')}>仅覆盖空白</button>
        <button type="button" className="tr-btn tr-btn-normal tr-btn-sm" onClick={() => overwrite('all')}>覆盖全部</button>
      </div>
      <p className="tr-ai-summary-tip">仅覆盖「访谈评估」板块内的对应字段。覆盖后可撤销；手动修改本次覆盖的字段后，撤销失效。AI 生成内容仅供参考，存在遗漏或误判风险，请结合实际情况人工审核后再确认保存。</p>
    </div>
  ) : summaryGenerated ? (
    <div className="tr-ai-summary-empty">
      <div className="tr-ai-summary-warn">
        <b>访谈内容、访谈分析、访谈结果均未生成</b>
        <p>可能原因：对话记录较短、内容不清晰或缺少有效信息。您可以点击下方按钮重新生成；若对话记录明显不完整，建议重新录音转录后再生成总结，也可以关闭面板在表单中手动填写。</p>
      </div>
      <button type="button" className="tr-btn tr-btn-normal tr-btn-sm" onClick={generateSummary}>重新生成AI总结</button>
    </div>
  ) : taskStatus === 60 ? (
    dialogue.length ? (
      <div className="tr-ai-summary-empty">
        <button type="button" className="tr-btn tr-btn-normal" onClick={generateSummary}>生成AI总结</button>
        <p className="tr-ai-disclaimer">AI总结为辅助参考，生成后请老师核对并确认后再保存访谈记录。</p>
      </div>
    ) : (
      <div className="tr-ai-summary-empty"><span>没有内容，请重新开始语音转录</span></div>
    )
  ) : (
    <div className="tr-ai-summary-empty"><span>完成录音或上传转录后，可在此生成 AI 总结</span></div>
  );

  let body: ReactNode;
  if (view === 'choice') {
    body = (
      <div className="tr-ai-choice">
        <button type="button" className="tr-ai-choice-card" onClick={() => setView('realtime-ready')}>
          <span className="tr-ai-card-icon"><Mic size={22} /></span>
          <span>
            <b>实时录音转录</b>
            <em>边录音边生成访谈文字</em>
            <small><i>提示：</i>采集录音前，请确保已完成相关告知及授权。</small>
          </span>
        </button>
        <button type="button" className="tr-ai-choice-card" onClick={() => { setView('upload'); setTab('ai'); }}>
          <span className="tr-ai-card-icon"><Upload size={22} /></span>
          <span>
            <b>上传录音文件</b>
            <em>上传已有录音并生成总结</em>
          </span>
        </button>
        <p className="tr-ai-disclaimer">AI生成结果可能受录音质量、口音、多人交谈等因素影响。生成完成后，请老师核对转录内容、访谈总结及风险提示，确认无误后再应用到正式访谈记录。沙盒内录音与上传均为纯前端模拟，不采集真实音频。</p>
      </div>
    );
  } else if (view === 'realtime-ready') {
    body = (
      <div className="tr-ai-realtime-ready">
        <span className="tr-ai-mic"><Mic size={28} /></span>
        <h3>实时录音转录</h3>
        <p>开始后将实时采集语音并在右侧显示对话记录。</p>
        <button type="button" className="tr-btn tr-btn-normal" onClick={startRealtime}>开始录音</button>
      </div>
    );
  } else if (view === 'realtime-recording') {
    body = (
      <div className="tr-ai-realtime-col">
        {tabs}
        {tab === 'dialogue' ? dialogueHtml : (
          <div className="tr-ai-summary-empty"><span>结束录音后可生成 AI 总结</span></div>
        )}
        <div className="tr-ai-recorder">
          <span>{formatDuration(elapsed)}</span>
          <div className="tr-ai-recorder-actions">
            <button type="button" className="tr-btn tr-btn-primary" onClick={() => setPaused(!paused)}>
              {paused ? '继续录音' : '暂停录音'}
            </button>
            <button type="button" className="tr-btn tr-btn-warm" onClick={finishRealtime}>结束</button>
          </div>
        </div>
      </div>
    );
  } else if (view === 'upload') {
    body = tab === 'dialogue' ? (
      <>{tabs}{dialogueHtml}</>
    ) : (
      <>
        {tabs}
        {uploadState === 'empty' ? (
          <>
            <button type="button" className="tr-ai-upload-empty" onClick={() => fileRef.current?.click()}>
              <Upload size={30} />
              <b>点击选择音频文件导入</b>
              <span>格式：MP3、WAV、M4A、AAC</span>
              <span>音频文件大小≤200MB</span>
            </button>
            <div className="tr-ai-action-row">
              <button type="button" className="tr-btn tr-btn-primary tr-btn-sm" onClick={useDemoFile}>使用沙盒示例音频</button>
            </div>
            <div className="tr-ai-upload-notice">
              <b>上传前请确认：</b>
              <ol>
                <li>1. 录音内容与当前学生及本次访谈记录一致；</li>
                <li>2. 已按照学校相关要求完成录音告知或授权；</li>
                <li>3. 尽量减少噪声，多人同时说话时保持安静；</li>
                <li>4. 请勿上传与本次访谈无关的音频。</li>
              </ol>
            </div>
          </>
        ) : (
          <>
            <div className="tr-ai-file-card">
              <div className="tr-ai-file-icon"><AudioLines size={22} /></div>
              <div>
                <b>{file?.name || '录音文件'}</b>
                <span>{formatSize(file?.size || 0)}</span>
              </div>
            </div>
            <div className="tr-ai-upload-status">
              <b>{statusText || '录音文件已准备'}</b>
              {uploadState === 'uploading' || uploadState === 'processing' ? (
                <div className="tr-ai-progress"><div style={{ width: uploadPercent + '%' }} /></div>
              ) : null}
            </div>
            <div className="tr-ai-action-row">
              {uploadState === 'uploading' ? (
                <button type="button" className="tr-btn tr-btn-primary" onClick={() => { setUploadState('selected'); setStatusText('录音文件已准备'); }}>取消上传</button>
              ) : uploadState === 'processing' ? (
                <div className="tr-ai-process-note">转录任务已提交，请勿关闭或重复提交。</div>
              ) : uploadState === 'selected' ? (
                <>
                  <button type="button" className="tr-btn tr-btn-primary" onClick={() => { setUploadState('empty'); setFile(null); }}>重新选择</button>
                  <button type="button" className="tr-btn tr-btn-normal" onClick={startUpload}>上传录音文件</button>
                </>
              ) : null}
            </div>
          </>
        )}
        <input
          ref={fileRef}
          type="file"
          accept=".mp3,.wav,.m4a,.aac,audio/*"
          hidden
          onChange={(event) => {
            chooseFile(event.target.files);
            event.target.value = '';
          }}
        />
      </>
    );
  } else {
    // transcript
    body = (
      <>
        {tabs}
        {finishing ? (
          <>
            <div className="tr-ai-finishing"><LoaderCircle size={16} /><span>正在保存转录内容并结束任务，请稍候...</span></div>
            {dialogueHtml}
          </>
        ) : tab === 'dialogue' ? (
          <>
            {dialogueHtml}
            {dialogue.length && taskStatus >= 60 ? (
              <div className="tr-ai-dialogue-resummary">
                <button type="button" className="tr-btn tr-btn-warm tr-btn-sm" onClick={generateSummary}>重新总结</button>
                {hasSummaryContent ? (
                  <button type="button" className="tr-btn tr-btn-primary tr-btn-sm" onClick={() => setTab('ai')}>查看AI总结</button>
                ) : null}
              </div>
            ) : null}
          </>
        ) : (
          <>
            {summaryBlock}
            <div className="tr-ai-actions">
              {canUndo ? (
                <button type="button" className="tr-btn tr-btn-primary tr-btn-sm" onClick={undoOverwrite}>撤销本次覆盖</button>
              ) : null}
              {taskStatus === 60 || taskStatus === 70 ? (
                <button
                  type="button"
                  className="tr-btn tr-btn-warm tr-btn-sm"
                  onClick={() => {
                    const next = mode;
                    resetTask();
                    setMode(next);
                    setView(next === 'realtime' ? 'realtime-ready' : 'upload');
                    if (next === 'upload') setTab('ai');
                  }}
                >
                  {mode === 'realtime' ? '重新开始实时语音转录' : '重新上传，进行AI总结'}
                </button>
              ) : null}
            </div>
          </>
        )}
      </>
    );
  }

  const entry = (
    <>
      <button
        type="button"
        className="transcription-capsule"
        aria-controls="transcription-host"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <span className="transcription-capsule-icon" aria-hidden="true"><Mic size={20} strokeWidth={1.7} /></span>
        <span className="transcription-capsule-copy">
          <strong>开启 AI 转录</strong>
          <small>录音或上传音频，自动转写并总结</small>
        </span>
      </button>
      <p className="transcription-capsule-note">录音前请确认已取得知情同意。AI 草稿需由教师复核。</p>
    </>
  );

  return (
    <>
      {entryHost ? createPortal(entry, entryHost) : entry}
      <aside
        ref={drawerRef}
        className="transcription-drawer"
        data-open={open}
        aria-hidden={!open}
        aria-label="AI 转录助手"
      >
        <div className="transcription-drawer-head">
          <h3><Sparkles size={16} />AI 转录助手</h3>
          <div className="transcription-drawer-actions">
            {canRestart ? (
              <Button type="button" variant="ghost" size="sm" className="transcription-drawer-restart" onClick={resetTask}>
                <RotateCcw size={13} />
                重新开始
              </Button>
            ) : null}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="transcription-drawer-close"
              aria-label="收起 AI 转录助手"
              onClick={() => setOpen(false)}
            >
              <X size={18} />
            </Button>
          </div>
        </div>
        <div id="transcription-host" style={{ display: 'flex', flex: 1, minHeight: 0 }}>
          <div id="transcription-root">
            <div className="tr-ai-embedded">
              <div className="tr-ai-drawer-body" ref={bodyRef}>{body}</div>
            </div>
          </div>
        </div>
        <div
          ref={handleRef}
          className="ai-drawer-resize"
          role="separator"
          aria-label="调整 AI 总结抽屉宽度"
          aria-orientation="vertical"
          aria-controls="transcription-host"
          aria-valuemin={DRAWER_MIN_WIDTH}
          aria-valuemax={maxDrawerWidthLimit}
          aria-valuenow={drawerWidth}
          aria-valuetext={drawerWidth + ' 像素'}
          tabIndex={0}
          hidden={!canResize}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
          onLostPointerCapture={onPointerEnd}
          onKeyDown={onHandleKeyDown}
        />
      </aside>
    </>
  );
}