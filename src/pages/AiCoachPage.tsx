import {
  BookOpen,
  Copy,
  Download,
  History,
  Home,
  ListChecks,
  RefreshCw,
  SendHorizontal,
  Square,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import aiRobot from '../assets/ai-robot.png';
import { Button } from '../components/ui/button';
import { showToast } from '../components/Toast';
import {
  clearWorkIdentity,
  fetchWorkIdentity,
  fetchWorkTalkDetail,
  fetchWorkTalks,
  loadMarkdownRenderer,
  streamWorkChat,
  workDownloadUrl,
  WorkApiError,
  type WorkConfirmField,
  type WorkIdentity,
  type WorkResource,
  type WorkTalkItem,
} from '../lib/aiWorkApi';
import {
  coachBucketKey,
  readBucket,
  removeBucket,
  writeBucket,
  type CoachMode,
} from '../lib/aiCoachStorage';
import {
  fetchAssistantHistory,
  fetchTeachingList,
  streamCourseAssistant,
  type TeachingItem,
} from '../lib/talkLabApi';
import './aiCoach.css';

/** 工作台能力卡片：文案与提问复刻原 /aichat/screen 首页「直接使用」六卡（沙盒模拟回答）。 */
const WORK_CARDS = [
  { icon: '📊', name: '数据统计查询', desc: '咨询、测评、危机、来访统计', tip: '本月咨询量如何？', prompt: '帮我统计本月的咨询量、测评完成情况和危机干预数据' },
  { icon: '🧑‍🎓', name: '学生档案查询', desc: '按姓名/学号查档案与测评记录', tip: '试试姓名或学号', prompt: '帮我查询学生（姓名或学号）的心理档案，包括咨询、测评和关注记录' },
  { icon: '🧠', name: '心理画像分析', desc: '多维度AI分析学生心理状态', tip: 'AI 生成分析结论', prompt: '帮我分析学生（姓名或学号）的心理画像' },
  { icon: '📄', name: 'AI 报告生成', desc: '访谈/危机/咨询/家校 Word 报告', tip: '生成后可下载', prompt: '根据学生（姓名或学号）的访谈记录，生成一份心理访谈报告' },
  { icon: '📚', name: '专业知识库', desc: '心理学专业知识检索问答', tip: '基于知识库回答', prompt: '基于专业知识库，学生考试焦虑严重时有哪些干预建议？' },
  { icon: '✅', name: '事务办理', desc: '预约咨询、创建访谈、重点关注', tip: '确认后才会执行', prompt: '帮学生（姓名或学号）预约心理咨询' },
];

/** 前往功能页面卡片：名称与说明复刻原 /aichat/screen；沙盒内点击展示演示说明弹窗，不跳真实线上域名。 */
const JUMP_CARDS = [
  { icon: '🧠', name: '心理画像分析页', desc: 'AI 异常分析、心理旅程、画像预警', demo: '真实系统中该页展示学生心理画像与预警列表。沙盒内可在「心理画像分析」卡片体验虚构画像问答，或前往访谈名单查看学生档案。' },
  { icon: '📝', name: '测评报告AI解读', desc: '测评报告的AI解读结论', demo: '真实系统中该页提供测评报告的 AI 解读。沙盒内可在访谈详情的「测评预警」卡片查看虚构预警示例。' },
  { icon: '🎧', name: '咨询转写/合规检查', desc: '咨询记录AI转写与合规检查', demo: '真实系统中该页管理咨询转写与合规检查。沙盒内可在访谈记录页开启 AI 转录抽屉，体验纯前端模拟转写与三栏总结。' },
  { icon: '📈', name: 'AI 使用统计', desc: 'AI 问答量与用量统计', demo: '真实系统中该页统计 AI 问答量。沙盒内可用「数据统计查询」卡片查看虚构统计口径演示。' },
  { icon: '⚠️', name: 'AI 预警管理', desc: 'AI 对话风险预警处理', demo: '真实系统中该页处理 AI 对话风险预警。沙盒内可在访谈名单按风险等级筛选虚构学生，体验跟进流程。' },
  { icon: '💬', name: '畅聊管理', desc: '学生端AI畅聊记录管理', demo: '真实系统中该页管理学生端 AI 畅聊记录。沙盒内可在谈心实验室的模拟实战中体验虚构情境对话与复盘报告。' },
];

/** 提升访谈技巧卡片（三条提问，样式与其余卡片组统一）。 */
const SKILL_CARDS = [
  { icon: '🗣️', name: '初次访谈需要收集什么信息？', desc: '基本信息、来访诉求与背景资料', tip: '初访信息清单' },
  { icon: '🛟', name: '列出自杀风险评估必须问的问题。', desc: '风险识别与危机干预必问清单', tip: '高危评估必问' },
  { icon: '📋', name: '访谈过程中需要遵守哪些规则？', desc: '保密、边界与伦理注意事项', tip: '保密与伦理边界' },
];

interface ConfirmPayload {
  pendingId: number;
  title: string;
  submitText: string;
  fields: WorkConfirmField[];
}

interface CoachMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  streaming?: boolean;
  stopped?: boolean;
  error?: string;
  messageId?: number;
  clarify?: Array<{ name: string; parent?: string }>;
  confirm?: ConfirmPayload | null;
  embed?: { url: string; title?: string } | null;
  downloads?: Array<{ name: string; url: string }>;
}

interface PendingItem {
  id: number;
  title: string;
}

interface JumpDemo {
  icon: string;
  name: string;
  desc: string;
  demo: string;
}

let messageSeq = 0;
const nextMessageId = (): string => `coach-${Date.now()}-${++messageSeq}`;

/** 会话键：work:<talk_id> 与 talklab:<teaching_id> 严格命名空间隔离。 */
function sessionKeyOf(mode: CoachMode, workTalkId: number, teachingId: number | null): string {
  return mode === 'work' ? `work:${workTalkId || 'new'}` : `talklab:${teachingId || 'picker'}`;
}

/** 写操作确认表单（对话内卡片）：提交后拼成新一轮消息发回。 */
function ConfirmCard({ payload, onSubmit, onCancel }: {
  payload: ConfirmPayload;
  onSubmit: (values: Record<string, string>) => void;
  onCancel: () => void;
}) {
  const [values, setValues] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    payload.fields.forEach((field) => {
      initial[field.name] = field.value || '';
    });
    return initial;
  });
  const [invalid, setInvalid] = useState(false);

  /** 必填校验后回传字段键值；select 回传选项文本。 */
  function submit() {
    const missing = payload.fields.some((field) => field.required && !field.readonly && !values[field.name]);
    if (missing) {
      setInvalid(true);
      return;
    }
    onSubmit(values);
  }

  return (
    <div className="coach-confirm" role="group" aria-label={payload.title}>
      <div className="coach-confirm-title">{payload.title}</div>
      {payload.fields.map((field) => {
        const label = field.label || field.name;
        const value = values[field.name] ?? '';
        return (
          <label className="coach-confirm-field" key={field.name}>
            <span>
              {label}
              {field.required ? <em aria-hidden="true"> *</em> : null}
            </span>
            {field.readonly ? (
              <span className="coach-confirm-readonly">{value}</span>
            ) : field.type === 'textarea' ? (
              <textarea
                value={value}
                placeholder={field.placeholder || ''}
                onChange={(event) => setValues((current) => ({ ...current, [field.name]: event.target.value }))}
              />
            ) : field.type === 'select' ? (
              <select
                value={value}
                onChange={(event) => setValues((current) => ({ ...current, [field.name]: event.target.value }))}
              >
                <option value="">请选择</option>
                {(field.options || []).map((option, index) => {
                  const optionLabel = typeof option === 'object' ? option.label || '' : String(option);
                  return <option key={`${optionLabel}-${index}`} value={optionLabel}>{optionLabel}</option>;
                })}
              </select>
            ) : (
              <input
                type={field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'}
                value={value}
                placeholder={field.placeholder || ''}
                onChange={(event) => setValues((current) => ({ ...current, [field.name]: event.target.value }))}
              />
            )}
          </label>
        );
      })}
      {invalid ? <p className="coach-confirm-invalid" role="alert">请填写必填项</p> : null}
      <div className="coach-confirm-actions">
        <Button size="sm" onClick={submit}>{payload.submitText}</Button>
        <Button size="sm" variant="outline" onClick={onCancel}>取消</Button>
      </div>
    </div>
  );
}

/** AI 助教首页 + 对话页：默认工作台通用助手，携带 teaching_id 时走谈心助教（沙盒自动进入，免二次登录）。 */
export function AiCoachPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlTeachingId = Number(searchParams.get('teaching_id') || 0) || null;

  const [mode, setMode] = useState<CoachMode>(urlTeachingId ? 'talklab' : 'work');
  const [teachingId, setTeachingId] = useState<number | null>(urlTeachingId);
  const [view, setView] = useState<'home' | 'chat'>(urlTeachingId ? 'chat' : 'home');
  const [messages, setMessages] = useState<CoachMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [contextOpen, setContextOpen] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);

  const [workIdentity, setWorkIdentity] = useState<WorkIdentity | null>(null);
  const [workNotice, setWorkNotice] = useState('');
  const [workTalkId, setWorkTalkId] = useState(0);
  const [talks, setTalks] = useState<WorkTalkItem[]>([]);
  const [talksCount, setTalksCount] = useState(0);
  const [talksPage, setTalksPage] = useState(1);
  const [talksLoading, setTalksLoading] = useState(false);
  const [talksError, setTalksError] = useState('');
  const [talkSearch, setTalkSearch] = useState('');

  /** 沙盒固定身份：虚构学校与教师账号，免登录、零真实登录接口调用。 */
  const talkUser = { userId: 1, schoolId: 1, maxTrainTimes: 0 };
  const [teachings, setTeachings] = useState<TeachingItem[]>([]);
  const [teachingsLoading, setTeachingsLoading] = useState(false);
  const [teachingsError, setTeachingsError] = useState('');

  const [steps, setSteps] = useState<string[]>([]);
  const [pending, setPending] = useState<PendingItem[]>([]);
  const [artifacts, setArtifacts] = useState<Array<{ name: string; url: string }>>([]);
  const [question, setQuestion] = useState('');
  const [jumpDemo, setJumpDemo] = useState<JumpDemo | null>(null);
  const jumpDialogRef = useRef<HTMLDialogElement>(null);
  const [renderMd, setRenderMd] = useState<(text: string) => string>(() => (text: string) => {
    const box = document.createElement('div');
    box.textContent = text || '';
    return box.innerHTML.replace(/\n/g, '<br>');
  });

  const abortRef = useRef<AbortController | null>(null);
  const requestKeyRef = useRef('');
  const pendingSeqRef = useRef(0);
  const seenFilesRef = useRef<Set<string>>(new Set());
  const homeInputRef = useRef<HTMLTextAreaElement | null>(null);
  const chatInputRef = useRef<HTMLTextAreaElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const focusPendingRef = useRef(false);
  const modeRef = useRef(mode);
  modeRef.current = mode;

  const workBucket = (name: string): string =>
    coachBucketKey(workIdentity?.userId || 0, workIdentity?.schoolId || 0, 'work', name);
  const talkBucket = (name: string): string =>
    coachBucketKey(talkUser.userId, talkUser.schoolId, 'talklab', name);
  const bucketFor = (target: CoachMode, name: string): string =>
    target === 'work' ? workBucket(name) : talkBucket(name);

  /** 中止当前流并丢弃过时分片：切换会话、切换来源、停止共用。 */
  const abortActive = useCallback(() => {
    requestKeyRef.current = '';
    abortRef.current?.abort();
    abortRef.current = null;
    setSending(false);
  }, []);

  useEffect(() => () => abortActive(), [abortActive]);

  useEffect(() => {
    let active = true;
    loadMarkdownRenderer().then((renderer) => {
      if (active) setRenderMd(() => renderer);
    });
    return () => {
      active = false;
    };
  }, []);

  /** 沙盒工作台身份：本地恒定下发，失败仅局部提示。 */
  const ensureWorkIdentity = useCallback(async (): Promise<WorkIdentity | null> => {
    try {
      const identity = await fetchWorkIdentity();
      setWorkIdentity(identity);
      setWorkNotice('');
      return identity;
    } catch (error) {
      setWorkNotice(error instanceof Error ? error.message : '沙盒工作台身份读取失败');
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchWorkIdentity()
      .then((identity) => {
        if (active) {
          setWorkIdentity(identity);
          setWorkNotice('');
        }
      })
      .catch((error) => {
        if (active) setWorkNotice(error instanceof Error ? error.message : '沙盒工作台身份读取失败');
      });
    return () => {
      active = false;
    };
  }, []);

  /** 谈心模式课程列表：选择器与历史抽屉共用。 */
  const loadTeachings = useCallback(async () => {
    setTeachingsLoading(true);
    setTeachingsError('');
    try {
      const list = await fetchTeachingList(1, 100, 1);
      setTeachings(Array.isArray(list) ? list : []);
    } catch {
      setTeachingsError('课程列表加载失败');
    } finally {
      setTeachingsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (mode === 'talklab' && !teachings.length && !teachingsLoading) void loadTeachings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  /** 工作台历史列表（分页，沙盒本地）。 */
  const loadTalks = useCallback(async (page: number, append: boolean) => {
    setTalksLoading(true);
    setTalksError('');
    try {
      const result = await fetchWorkTalks(page, 30);
      setTalks((current) => (append ? [...current, ...result.list] : result.list));
      setTalksCount(result.count);
      setTalksPage(page);
    } catch (error) {
      setTalksError(error instanceof Error ? error.message : '历史会话加载失败');
    } finally {
      setTalksLoading(false);
    }
  }, []);

  const resetContext = useCallback((nextQuestion = '') => {
    setSteps([]);
    setPending([]);
    setArtifacts([]);
    setQuestion(nextQuestion);
    seenFilesRef.current = new Set();
  }, []);

  const pushStep = useCallback((text: string) => {
    if (!text) return;
    setSteps((current) => {
      if (current.length && current[current.length - 1] === text) return current;
      const next = [...current, text];
      return next.length > 20 ? next.slice(-20) : next;
    });
  }, []);

  const finishSteps = useCallback((label: string) => {
    setSteps((current) => {
      const next = current.map((step) => step.replace(/^正在/, '已完成 '));
      if (label) next.push(label);
      return next.length > 20 ? next.slice(-20) : next;
    });
  }, []);

  /** 打开工作台历史会话（只读文本，不重建资源卡片）。 */
  const openWorkTalk = useCallback(async (id: number, title?: string) => {
    abortActive();
    setMode('work');
    setTeachingId(null);
    setWorkTalkId(id);
    setView('chat');
    setHistoryLoading(true);
    resetContext(title || '');
    try {
      const list = await fetchWorkTalkDetail(id);
      setMessages(list.map((item) => ({
        id: nextMessageId(),
        role: item.role === 'user' ? 'user' : 'assistant',
        content: item.content || '',
        messageId: item.id || 0,
      })));
      const lastUser = [...list].reverse().find((item) => item.role === 'user');
      setQuestion(lastUser?.content || '');
      writeBucket(coachBucketKey(workIdentity?.userId || 0, workIdentity?.schoolId || 0, 'work', 'selectedTalk'), id);
    } catch (error) {
      setMessages([]);
      setWorkNotice(error instanceof Error ? error.message : '会话消息加载失败');
    } finally {
      setHistoryLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abortActive, resetContext, workIdentity?.userId, workIdentity?.schoolId]);

  /** 进入谈心助教来源：携带课程 ID 时加载该课程历史，否则展示课程选择器。 */
  const switchToTalklab = useCallback((id: number | null) => {
    abortActive();
    setMode('talklab');
    setTeachingId(id);
    setView('chat');
    setMessages([]);
    resetContext();
    setSearchParams(id ? { teaching_id: String(id) } : {}, { replace: true });
    setInput(readBucket<string>(talkBucket('draft')) || '');
    if (id) {
      setHistoryLoading(true);
      fetchAssistantHistory(id)
        .then((result) => {
          setMessages(result.records.map((record) => ({
            id: nextMessageId(),
            role: record.from_account === 'user' ? 'user' : 'assistant',
            content: record.chat_content || '',
            messageId: record.id || 0,
          })));
          const lastUser = [...result.records].reverse().find((record) => record.from_account === 'user');
          setQuestion(lastUser?.chat_content || '');
        })
        .catch(() => {
          setWorkNotice('谈心助教历史加载失败');
        })
        .finally(() => setHistoryLoading(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abortActive, resetContext, setSearchParams, talkUser.userId, talkUser.schoolId]);

  /** 回到工作台通用助手：恢复分桶内选中会话，无选中则回首页。 */
  const switchToWork = useCallback(() => {
    abortActive();
    setMode('work');
    setTeachingId(null);
    setSearchParams({}, { replace: true });
    setMessages([]);
    resetContext();
    setInput(readBucket<string>(workBucket('draft')) || '');
    const saved = readBucket<number>(workBucket('selectedTalk')) || 0;
    if (saved > 0) {
      void openWorkTalk(saved);
    } else {
      setWorkTalkId(0);
      setView('home');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abortActive, resetContext, setSearchParams, openWorkTalk, workIdentity?.userId, workIdentity?.schoolId]);

  /** 返回 15 卡首页：中止当前流、清选中会话但保留草稿，侧栏入口与顶栏按钮共用。 */
  const goHome = useCallback(() => {
    abortActive();
    setMode('work');
    setTeachingId(null);
    setSearchParams({}, { replace: true });
    removeBucket(workBucket('selectedTalk'));
    setWorkTalkId(0);
    setMessages([]);
    resetContext();
    setView('home');
    setInput(readBucket<string>(workBucket('draft')) || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abortActive, resetContext, setSearchParams, workIdentity?.userId, workIdentity?.schoolId]);

  /** 侧栏「AI 助教」在已处于本页时携带 coachHome 标记，点击即回首页。 */
  const location = useLocation();
  useEffect(() => {
    const state = location.state as { coachHome?: number } | null;
    if (state?.coachHome) goHome();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.state]);

  /** 浏览器前进/后退或外部链接改变 teaching_id 时同步来源。 */
  useEffect(() => {
    if (urlTeachingId && (mode !== 'talklab' || teachingId !== urlTeachingId)) {
      switchToTalklab(urlTeachingId);
    } else if (!urlTeachingId && mode === 'talklab' && teachingId) {
      setTeachingId(null);
      setMessages([]);
      resetContext();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlTeachingId]);

  /** 首屏恢复分桶草稿与选中会话（仅工作台模式首挂）。 */
  useEffect(() => {
    if (modeRef.current !== 'work') return;
    setInput(readBucket<string>(workBucket('draft')) || '');
    const saved = readBucket<number>(workBucket('selectedTalk')) || 0;
    if (saved > 0) void openWorkTalk(saved);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workIdentity?.userId, workIdentity?.schoolId]);

  useEffect(() => {
    if (mode === 'work' && view === 'chat' && !talks.length && !talksLoading && !talksError) {
      void loadTalks(1, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, view]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ block: 'nearest' });
  }, [messages, sending]);

  /** 卡片填入提问后聚焦当前可见输入框。 */
  useEffect(() => {
    if (!focusPendingRef.current) return;
    focusPendingRef.current = false;
    const target = view === 'home' ? homeInputRef.current : chatInputRef.current;
    target?.focus();
  }, [view, mode, input]);

  /** 功能页面卡片：沙盒内展示演示说明弹窗，绝不跳真实线上域名。 */
  useEffect(() => {
    const dialog = jumpDialogRef.current;
    if (!dialog) return;
    if (jumpDemo && !dialog.open) dialog.showModal();
    if (!jumpDemo && dialog.open) dialog.close();
  }, [jumpDemo]);

  /** 新建对话语义按模式区分：工作台开新 talk；谈心回到课程选择。 */
  function newConversation() {
    abortActive();
    setMessages([]);
    resetContext();
    if (mode === 'work') {
      setWorkTalkId(0);
      removeBucket(workBucket('selectedTalk'));
      setView('chat');
    } else {
      setTeachingId(null);
      setSearchParams({}, { replace: true });
    }
    focusPendingRef.current = true;
    setInput('');
  }

  /** 资源指令处理：沙盒内下载/澄清/确认走本地模拟，页面类资源降级为演示说明弹窗。 */
  function handleResource(resource: WorkResource, botId: string, key: string) {
    if (requestKeyRef.current !== key) return;
    if (resource.action === 'open_page' || resource.action === 'embed_page') {
      setJumpDemo({
        icon: '🧭',
        name: resource.title || '功能页面',
        desc: '该页面属于真实线上系统，未包含在公开沙盒中。',
        demo: '沙盒内不打开任何真实线上地址。您可以返回 AI 助教首页体验六类能力卡片，或前往访谈名单、谈心实验室查看虚构演示数据。',
      });
      return;
    }
    if (resource.action === 'download_file') {
      if (seenFilesRef.current.has(resource.fileId)) return;
      seenFilesRef.current.add(resource.fileId);
      const name = resource.filename || 'report.txt';
      const url = workDownloadUrl(resource.fileId);
      setArtifacts((current) => (current.some((item) => item.url === url) ? current : [...current, { name, url }].slice(-20)));
      setMessages((current) => current.map((message) => (
        message.id === botId
          ? { ...message, downloads: [...(message.downloads || []), { name, url }] }
          : message
      )));
      return;
    }
    if (resource.action === 'clarify_page') {
      setMessages((current) => current.map((message) => (
        message.id === botId ? { ...message, clarify: resource.candidates } : message
      )));
      return;
    }
    if (resource.action === 'confirm') {
      const title = resource.title || '请确认操作';
      const pendingId = ++pendingSeqRef.current;
      setPending((current) => [...current, { id: pendingId, title }]);
      setMessages((current) => current.map((message) => (
        message.id === botId
          ? {
            ...message,
            confirm: {
              pendingId,
              title,
              submitText: resource.submit_text || '确认提交',
              fields: resource.fields,
            },
          }
          : message
      )));
    }
  }

  /** 发送提问：请求级 sessionKey + AbortController，过时分片一律丢弃。 */
  async function send(override?: string) {
    if (sending) {
      showToast('请等待当前回复完成', 'info');
      return;
    }
    const text = (override != null ? override : input).trim();
    if (!text) {
      showToast('请输入内容后再发送', 'info');
      return;
    }
    if (mode === 'talklab' && !teachingId) {
      showToast('请先选择要请教的课程', 'info');
      return;
    }
    const key = sessionKeyOf(mode, workTalkId, teachingId);
    const isNewWorkTalk = mode === 'work' && workTalkId === 0;
    const botId = nextMessageId();
    const controller = new AbortController();
    abortRef.current = controller;
    requestKeyRef.current = key;
    setSending(true);
    setQuestion(text);
    setSteps([]);
    setView('chat');
    setMessages((current) => [
      ...current,
      { id: nextMessageId(), role: 'user', content: text },
      { id: botId, role: 'assistant', content: '', streaming: true },
    ]);
    setInput('');
    writeBucket(bucketFor(mode, 'draft'), '');

    const alive = (): boolean => requestKeyRef.current === key;
    const patchBot = (patch: Partial<CoachMessage> | ((message: CoachMessage) => Partial<CoachMessage>)) => {
      if (!alive()) return;
      setMessages((current) => current.map((message) => {
        if (message.id !== botId) return message;
        const delta = typeof patch === 'function' ? patch(message) : patch;
        return { ...message, ...delta };
      }));
    };

    /** 收尾：停止/完成/失败统一释放发送锁并登记执行过程终态。 */
    const finalize = (aborted: boolean, errorMessage: string, finalTalkId?: number) => {
      if (!alive()) return;
      patchBot((message) => ({
        streaming: false,
        stopped: aborted || undefined,
        error: errorMessage || undefined,
        content: errorMessage && !message.content ? `请求出错：${errorMessage}` : message.content,
      }));
      if (aborted) {
        setSteps(['本次已停止']);
        showToast('已停止生成', 'info');
      } else if (errorMessage) {
        setSteps(['本次执行失败']);
      } else {
        finishSteps('本次已完成');
      }
      if (mode === 'work' && finalTalkId && finalTalkId > 0) {
        setWorkTalkId(finalTalkId);
        writeBucket(workBucket('selectedTalk'), finalTalkId);
        if (isNewWorkTalk) void loadTalks(1, false);
      }
      requestKeyRef.current = '';
      abortRef.current = null;
      setSending(false);
    };

    try {
      if (mode === 'work') {
        const identity = workIdentity || await ensureWorkIdentity();
        if (!identity) {
          finalize(false, workNotice || '沙盒工作台身份不可用');
          return;
        }
        const result = await streamWorkChat({
          identity,
          talkId: workTalkId,
          question: text,
          signal: controller.signal,
          callbacks: {
            onTalkId: (id) => {
              if (!alive()) return;
              setWorkTalkId(id);
              writeBucket(workBucket('selectedTalk'), id);
            },
            onStatus: (status) => {
              if (!alive()) return;
              pushStep(status);
            },
            onDelta: (delta) => patchBot((message) => ({ content: message.content + delta })),
            onResource: (resource) => handleResource(resource, botId, key),
            onMeta: (messageId) => patchBot({ messageId }),
          },
        });
        finalize(result.aborted, result.errorMessage, result.talkId);
      } else {
        const result = await streamCourseAssistant({
          teachingId: teachingId as number,
          question: text,
          signal: controller.signal,
          onDelta: (delta) => patchBot((message) => ({ content: message.content + delta })),
        });
        finalize(result.aborted, '');
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        finalize(true, '');
        return;
      }
      if (mode === 'work' && error instanceof WorkApiError && error.code === -99) {
        clearWorkIdentity();
        setWorkIdentity(null);
        setWorkNotice(error.message);
      }
      finalize(false, error instanceof Error ? error.message : '请求出错，请稍后重试');
    }
  }

  /** 停止生成：中止本地模拟流。 */
  function stop() {
    abortRef.current?.abort();
  }

  /** 确认表单提交：拼「标题 + 字段键值」作为新一轮消息发回。 */
  function submitConfirm(botId: string, payload: ConfirmPayload, values: Record<string, string>) {
    setPending((current) => current.filter((item) => item.id !== payload.pendingId));
    setMessages((current) => current.map((message) => (
      message.id === botId ? { ...message, confirm: null } : message
    )));
    const lines = [payload.title];
    payload.fields.forEach((field) => {
      lines.push(`${field.label || field.name}：${values[field.name] || ''}`);
    });
    void send(lines.join('\n'));
  }

  function cancelConfirm(botId: string, payload: ConfirmPayload) {
    setPending((current) => current.filter((item) => item.id !== payload.pendingId));
    setMessages((current) => current.map((message) => (
      message.id === botId ? { ...message, confirm: null } : message
    )));
  }

  function copyContent(content: string) {
    navigator.clipboard?.writeText(content)
      .then(() => showToast('已复制', 'success'))
      .catch(() => showToast('复制失败，请手动选择文本', 'error'));
  }

  /** 工作台能力卡片：切回工作台来源并填入提问、聚焦输入框。 */
  function fillWorkPrompt(prompt: string) {
    if (mode !== 'work') switchToWork();
    setInput(prompt);
    writeBucket(workBucket('draft'), prompt);
    focusPendingRef.current = true;
  }

  function onInputKeyDown(event: ReactKeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void send();
    }
  }

  function onInputChange(value: string) {
    setInput(value);
    writeBucket(bucketFor(mode, 'draft'), value);
  }

  const teachingName = teachings.find((item) => item.id === teachingId)?.teaching_name || '';
  const filteredTalks = talkSearch.trim()
    ? talks.filter((item) => (item.title || '').toLowerCase().includes(talkSearch.trim().toLowerCase()))
    : talks;

  /** 历史抽屉：工作台为会话列表，谈心为课程会话列表。 */
  const historyPanel = (
    <aside className="coach-panel coach-history" aria-label={mode === 'work' ? '历史会话' : '课程会话'}>
      <div className="coach-panel-head">
        <strong>{mode === 'work' ? '历史会话' : '课程会话'}</strong>
        <Button variant="ghost" size="icon" className="size-7" aria-label="收起历史" onClick={() => setHistoryOpen(false)}>
          <X size={15} />
        </Button>
      </div>
      {mode === 'work' ? (
        <>
          <input
            className="coach-search"
            type="text"
            placeholder="搜索已加载的会话"
            value={talkSearch}
            onChange={(event) => setTalkSearch(event.target.value)}
          />
          <div className="coach-panel-body">
            {talksError ? (
              <div className="coach-panel-empty" role="alert">
                <p>{talksError}</p>
                <Button variant="outline" size="sm" onClick={() => void loadTalks(1, false)}>重试</Button>
              </div>
            ) : filteredTalks.length ? (
              filteredTalks.map((item) => (
                <button
                  type="button"
                  key={item.talk_id}
                  className={`coach-talk-item${item.talk_id === workTalkId ? ' active' : ''}`}
                  onClick={() => {
                    if (sending) {
                      showToast('请等待当前回复完成', 'info');
                      return;
                    }
                    setHistoryOpen(false);
                    void openWorkTalk(item.talk_id, item.title);
                  }}
                >
                  <span>{item.title}</span>
                  <time>{item.created_at ? new Date(item.created_at * 1000).toLocaleString('zh-CN', { hour12: false }) : ''}</time>
                </button>
              ))
            ) : (
              <div className="coach-panel-empty">{talksLoading ? '加载中…' : '暂无历史会话'}</div>
            )}
            {!talksError && talks.length < talksCount ? (
              <Button variant="outline" size="sm" className="coach-more" disabled={talksLoading} onClick={() => void loadTalks(talksPage + 1, true)}>
                {talksLoading ? '加载中…' : '加载更多'}
              </Button>
            ) : null}
          </div>
        </>
      ) : (
        <div className="coach-panel-body">
          {teachingsError ? (
            <div className="coach-panel-empty" role="alert">
              <p>{teachingsError}</p>
              <Button variant="outline" size="sm" onClick={() => void loadTeachings()}>重试</Button>
            </div>
          ) : teachings.length ? (
            teachings.map((item) => (
              <button
                type="button"
                key={item.id}
                className={`coach-talk-item${item.id === teachingId ? ' active' : ''}`}
                onClick={() => {
                  setHistoryOpen(false);
                  switchToTalklab(item.id);
                }}
              >
                <span>{item.teaching_name}</span>
                <time>{item.finish_status === 2 ? '已学完' : '学习中'}</time>
              </button>
            ))
          ) : (
            <div className="coach-panel-empty">{teachingsLoading ? '加载中…' : '暂无课程'}</div>
          )}
        </div>
      )}
    </aside>
  );

  /** 上下文抽屉：当前会话 / 最近提问 / 执行过程 / 待确认 / 产物。 */
  const contextPanel = (
    <aside className="coach-panel coach-context" aria-label="上下文">
      <div className="coach-panel-head">
        <strong>上下文</strong>
        <Button variant="ghost" size="icon" className="size-7" aria-label="收起上下文" onClick={() => setContextOpen(false)}>
          <X size={15} />
        </Button>
      </div>
      <div className="coach-panel-body">
        <div className="coach-context-section">
          <div className="coach-context-title">当前会话</div>
          <div className="coach-context-item">
            {mode === 'work'
              ? (workTalkId ? `会话 #${workTalkId}` : '新会话')
              : (teachingId ? `谈心助教 · ${teachingName || `课程 ${teachingId}`}` : '待选择课程')}
          </div>
          <div className="coach-context-title">最近提问</div>
          <div className={question ? 'coach-context-item' : 'coach-context-empty'}>{question || '暂无'}</div>
        </div>
        <div className="coach-context-section">
          <div className="coach-context-title">执行过程</div>
          {steps.length ? steps.slice(-8).map((step, index) => (
            <div className="coach-context-item" key={`${step}-${index}`}>{step}</div>
          )) : <div className="coach-context-empty">暂无</div>}
        </div>
        <div className="coach-context-section">
          <div className="coach-context-title">待确认</div>
          {pending.length ? pending.map((item) => (
            <div className="coach-context-item" key={item.id}>待提交：{item.title}</div>
          )) : <div className="coach-context-empty">暂无</div>}
        </div>
        <div className="coach-context-section">
          <div className="coach-context-title">产物</div>
          {artifacts.length ? artifacts.map((item) => (
            <div className="coach-context-item" key={item.url}>
              <a href={item.url} target="_blank" rel="noopener noreferrer">{item.name}</a>
            </div>
          )) : <div className="coach-context-empty">暂无</div>}
        </div>
      </div>
    </aside>
  );

  const notice = workNotice;

  return (
    <section className="coach-page ai-workspace-page" aria-label="AI 助教">
      {view === 'home' ? (
        <div className="coach-home">
          <div className="coach-hero">
            <h1>老师您好，我是 AI 助教</h1>
            <p>点击下方卡片快速开始，或直接在底部输入框提问</p>
          </div>
          <div className="coach-composer">
            <textarea
              ref={homeInputRef}
              rows={2}
              value={input}
              placeholder="输入消息，Enter 发送，Shift+Enter 换行"
              aria-label="向 AI 助教提问"
              onChange={(event) => onInputChange(event.target.value)}
              onKeyDown={onInputKeyDown}
            />
            <Button onClick={() => void send()} disabled={sending || !input.trim()}>
              <SendHorizontal size={16} />
              发送
            </Button>
          </div>
          {notice ? (
            <div className="coach-notice" role="alert">
              <span>{notice}</span>
              <Button variant="outline" size="sm" onClick={() => void ensureWorkIdentity()}>
                <RefreshCw size={14} />
                重试
              </Button>
            </div>
          ) : null}
          <div className="coach-home-scroll">
            <div className="coach-group">
              <div className="coach-group-title">提升访谈技巧</div>
              <div className="coach-cards">
                {SKILL_CARDS.map((card) => (
                  <button type="button" className="coach-card" key={card.name} onClick={() => fillWorkPrompt(card.name)}>
                    <span className="coach-card-icon" aria-hidden="true">{card.icon}</span>
                    <strong>{card.name}</strong>
                    <p>{card.desc}</p>
                    <span className="coach-card-tip">{card.tip}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="coach-group">
              <div className="coach-group-title">直接使用（点击填入提问）</div>
              <div className="coach-cards">
                {WORK_CARDS.map((card) => (
                  <button type="button" className="coach-card" key={card.name} onClick={() => fillWorkPrompt(card.prompt)}>
                    <span className="coach-card-icon" aria-hidden="true">{card.icon}</span>
                    <strong>{card.name}</strong>
                    <p>{card.desc}</p>
                    <span className="coach-card-tip">{card.tip}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="coach-group">
              <div className="coach-group-title">前往功能页面（在主框架打开）</div>
              <div className="coach-cards">
                {JUMP_CARDS.map((card) => (
                  <button type="button" className="coach-card" key={card.name} onClick={() => setJumpDemo(card)}>
                    <span className="coach-card-icon" aria-hidden="true">{card.icon}</span>
                    <strong>{card.name}</strong>
                    <p>{card.desc}</p>
                    <span className="coach-card-tip">打开页面</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="coach-chat" data-history={historyOpen ? 'open' : 'closed'} data-context={contextOpen ? 'open' : 'closed'}>
          {historyOpen ? historyPanel : null}
          <div className="coach-center">
            <div className="coach-chat-head">
              <div className="coach-chat-actions">
                <Button variant="outline" size="sm" onClick={goHome}>
                  <Home size={14} />
                  返回首页
                </Button>
                <Button variant="outline" size="sm" onClick={newConversation}>新建对话</Button>
                <Button variant="outline" size="sm" aria-pressed={historyOpen} onClick={() => setHistoryOpen(!historyOpen)}>
                  <History size={14} />
                  历史
                </Button>
                <Button variant="outline" size="sm" aria-pressed={contextOpen} onClick={() => setContextOpen(!contextOpen)}>
                  <ListChecks size={14} />
                  上下文
                </Button>
              </div>
            </div>
            {notice ? (
              <div className="coach-notice" role="alert">
                <span>{notice}</span>
                <Button variant="outline" size="sm" onClick={() => void ensureWorkIdentity()}>
                  <RefreshCw size={14} />
                  重试
                </Button>
              </div>
            ) : null}
            {mode === 'talklab' && !teachingId ? (
              <div className="coach-picker">
                <h2>选择要请教的课程</h2>
                <p>谈心助教按课程提供服务，选择课程后继续该课程的对话。</p>
                {teachingsError ? (
                  <div className="coach-panel-empty" role="alert">
                    <p>{teachingsError}</p>
                    <Button variant="outline" size="sm" onClick={() => void loadTeachings()}>重试</Button>
                  </div>
                ) : teachingsLoading ? (
                  <p role="status">正在加载课程…</p>
                ) : teachings.length ? (
                  <div className="coach-picker-list">
                    {teachings.map((item) => (
                      <button type="button" key={item.id} className="coach-picker-item" onClick={() => switchToTalklab(item.id)}>
                        <BookOpen size={16} />
                        <span>{item.teaching_name}</span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p>暂无可请教的课程，可先前往谈心实验室学习技巧课程。</p>
                )}
                <Button variant="outline" onClick={switchToWork}>改用工作台通用助手</Button>
              </div>
            ) : (
              <div className="coach-messages" role="log" aria-label="对话消息" aria-live="polite">
                {historyLoading ? <div className="coach-panel-empty">正在加载会话消息…</div> : null}
                {!historyLoading && !messages.length ? (
                  <div className="coach-panel-empty">
                    {mode === 'work' ? '输入问题开始新会话，AI 助手可查询统计、档案并生成报告。' : '输入问题，向本课程助教请教谈心方法。'}
                  </div>
                ) : null}
                {messages.map((message) => (
                  <div key={message.id} className={`coach-msg ${message.role === 'user' ? 'is-user' : 'is-ai'}`}>
                    {message.role === 'assistant' ? <img className="coach-msg-avatar" src={aiRobot} alt="" /> : null}
                    <div className="coach-msg-body">
                      <div className="coach-bubble">
                        {message.role === 'user' ? (
                          message.content
                        ) : message.streaming && !message.content ? (
                          <span className="coach-thinking">{steps.length ? steps[steps.length - 1] : '正在思考'}</span>
                        ) : message.error && !message.content ? (
                          <span className="coach-error-text">{message.content || `请求出错：${message.error}`}</span>
                        ) : (
                          <div className="coach-markdown" dangerouslySetInnerHTML={{ __html: renderMd(message.content) }} />
                        )}
                        {message.stopped ? <span className="coach-stopped">（已停止生成）</span> : null}
                      </div>
                      {message.downloads?.length ? (
                        <div className="coach-downloads">
                          {message.downloads.map((file) => (
                            <a key={file.url} className="coach-download" href={file.url} download={file.name}>
                              <Download size={15} />
                              <span>{file.name}</span>
                              <em>点击下载</em>
                            </a>
                          ))}
                        </div>
                      ) : null}
                      {message.clarify?.length ? (
                        <div className="coach-clarify">
                          {message.clarify.map((candidate) => (
                            <button
                              type="button"
                              key={candidate.name}
                              className="coach-clarify-option"
                              disabled={sending}
                              onClick={() => void send(candidate.name)}
                            >
                              {candidate.name}
                              {candidate.parent ? <em>（{candidate.parent}）</em> : null}
                            </button>
                          ))}
                        </div>
                      ) : null}
                      {message.confirm ? (
                        <ConfirmCard
                          payload={message.confirm}
                          onSubmit={(values) => submitConfirm(message.id, message.confirm as ConfirmPayload, values)}
                          onCancel={() => cancelConfirm(message.id, message.confirm as ConfirmPayload)}
                        />
                      ) : null}
                      {message.embed ? (
                        <button
                          type="button"
                          className="coach-embed"
                          onClick={() => setJumpDemo({
                            icon: '🧭',
                            name: message.embed?.title || '表单',
                            desc: '该表单属于真实线上系统，未包含在公开沙盒中。',
                            demo: '沙盒内不打开任何真实线上地址。事务办理类能力可在对话内以确认卡片演示。',
                          })}
                        >
                          <span>{message.embed.title || '表单'}</span>
                          <em>沙盒演示说明</em>
                        </button>
                      ) : null}
                      {message.role === 'assistant' && !message.streaming && message.content ? (
                        <div className="coach-msg-actions">
                          <Button variant="ghost" size="sm" onClick={() => copyContent(message.content)}>
                            <Copy size={13} />
                            复制
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  </div>
                ))}
                <div ref={messagesEndRef} />
              </div>
            )}
            <div className="coach-inputbar">
              <textarea
                ref={chatInputRef}
                rows={1}
                value={input}
                placeholder="输入消息，Enter 发送，Shift+Enter 换行"
                aria-label="向 AI 助教提问"
                onChange={(event) => onInputChange(event.target.value)}
                onKeyDown={onInputKeyDown}
              />
              {sending ? (
                <Button variant="destructive" onClick={stop}>
                  <Square size={14} />
                  停止
                </Button>
              ) : (
                <Button onClick={() => void send()} disabled={!input.trim()}>
                  <SendHorizontal size={16} />
                  发送
                </Button>
              )}
            </div>
          </div>
          {contextOpen ? contextPanel : null}
          {historyOpen || contextOpen ? (
            <div className="coach-backdrop" aria-hidden="true" onClick={() => { setHistoryOpen(false); setContextOpen(false); }} />
          ) : null}
        </div>
      )}
      <dialog
        ref={jumpDialogRef}
        className="operation-dialog coach-jump-dialog fixed inset-0 m-auto max-h-[90dvh] w-[min(480px,94vw)] overflow-auto rounded-lg bg-white p-5 text-left text-sm font-normal shadow-lg backdrop:bg-black/30"
        aria-label="沙盒演示说明"
        onClose={() => setJumpDemo(null)}
      >
        {jumpDemo ? (
          <>
            <div className="operation-heading">
              <strong>{jumpDemo.icon} {jumpDemo.name} · 沙盒演示说明</strong>
              <button type="button" aria-label="关闭" onClick={() => jumpDialogRef.current?.close()}>
                <X size={18} />
              </button>
            </div>
            <p className="coach-jump-desc">{jumpDemo.desc}</p>
            <p className="coach-jump-demo">{jumpDemo.demo}</p>
            <div className="coach-jump-actions">
              <Button size="sm" onClick={() => { jumpDialogRef.current?.close(); navigate('/ai-workbench'); }}>
                打开沙盒 AI 工作台
              </Button>
              <Button size="sm" variant="outline" onClick={() => jumpDialogRef.current?.close()}>
                返回继续提问
              </Button>
            </div>
          </>
        ) : null}
      </dialog>
    </section>
  );
}