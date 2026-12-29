import { Link, useSearchParams } from 'react-router-dom';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BookOpenCheck,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock3,
  FileText,
  LoaderCircle,
  MessageCircle,

  Play,
  Radar,
  RefreshCw,
  Search,
  SendHorizontal,
  ShieldCheck,
  Sparkles,
  Square,
  Star,
  Target,
  UserRound,
  X,
} from 'lucide-react';
import { TalkLabBooks } from '../components/TalkLabBooks';
import { TalkLabIllustration } from '../components/TalkLabIllustration';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Textarea } from '../components/ui/textarea';
import {
  fetchTalkRecords,
  fetchTeachingDetail,
  fetchTeachingList,
  fetchTrainingCategories,
  fetchTrainingHistory,
  fetchTrainingList,
  fetchTrainingReport,
  finishSimulationTraining,
  finishTeachingStudy,
  getTalkLabErrorMessage,
  streamSimulationTalk,
  type ReportAbility,

  type TalkRecord,
  type TalkRecordsResult,
  type TeachingItem,
  type TrainingCase,
  type TrainingCategory,
  type TrainingReport,
} from '../lib/talkLabApi';
import './talkLab.css';

type MainTab = 'assessment' | 'teaching' | 'training';

const labTabs = [
  { id: 'assessment', label: '能力评估', icon: Radar },
  { id: 'teaching', label: '技巧教学', icon: BookOpenCheck },
  { id: 'training', label: '模拟实战', icon: MessageCircle },
] as const;

const assessmentDimensions = ['倾听能力', '中立客观能力', '危机干预能力', '影响能力', '提问能力'];
type TrainingView = 'cases' | 'chat' | 'report' | 'records';
type TeachingView = 'list' | 'detail' | 'books';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  streaming?: boolean;
}



function teachingProgress(item: TeachingItem): number {
  if (item.total_seconds && item.study_times) {
    return Math.min(Math.floor((Number(item.study_times) / Number(item.total_seconds)) * 100), 100);
  }
  return Number(item.finish_status) === 2 ? 100 : 0;
}

function recordRole(record: TalkRecord, index: number): 'user' | 'assistant' {
  const from = (record.fromAccount || '').toLowerCase();
  const to = (record.toAccount || '').toLowerCase();
  if (from === 'assistant' || from === 'ai') return 'assistant';
  if (from === 'user' || from === 'student' || from === 'teacher') return 'user';
  if (to === 'assistant' || to === 'ai') return 'user';
  if (to === 'user' || to === 'student' || to === 'teacher') return 'assistant';
  return index % 2 === 0 ? 'user' : 'assistant';
}

function radarScore(value: number | string): number {
  const number = Number(value) || 0;
  const normalized = number > 5 ? number / 20 : number;
  return Math.max(0, Math.min(5, normalized));
}

/** 报告和首页使用同一评分比例，待评估时仅画参考网格。 */
function RadarChart({ data, overview = false, pending = false }: {
  data: TrainingReport['radarData'];
  overview?: boolean;
  pending?: boolean;
}) {
  const list = data.length >= 3 ? data : [];
  if (!list.length) return null;
  const size = 330;
  const center = 165;
  const radius = 104;
  const point = (index: number, value = 5) => {
    const angle = -Math.PI / 2 + (Math.PI * 2 * index) / list.length;
    const ratio = value / 5;
    return [center + Math.cos(angle) * radius * ratio, center + Math.sin(angle) * radius * ratio] as const;
  };
  const polygon = (values: number[]) =>
    values.map((value, index) => point(index, value).join(',')).join(' ');
  const scoreValues = list.map((item) => radarScore(item.value));
  return (
    <div className="tl-radar-wrap">
      <svg viewBox={overview ? '-26 0 382 330' : `0 0 ${size} ${size}`} role="img" aria-label="能力雷达图">
        {[5, 4, 3, 2, 1].map((level) => (
          <polygon
            key={level}
            points={polygon(list.map(() => level))}
            fill={level === 5 ? '#f5f8ff' : 'none'}
            stroke="#cddcf5"
            strokeWidth="1"
          />
        ))}
        {list.map((_, index) => {
          const [x, y] = point(index);
          return <line key={index} x1={center} y1={center} x2={x} y2={y} stroke="#cddcf5" />;
        })}
        {overview && list.map((item, index) => {
          const [x, y] = point(index, 6.7);
          return (
            <text key={item.name} x={x} y={y} textAnchor="middle" fill="#405579" fontSize="14">
              {item.name}
              {!pending && <tspan x={x} dy="18" fill="#4F75E3" fontWeight="600">{item.value}</tspan>}
            </text>
          );
        })}
        {!pending && <polygon
          points={polygon(scoreValues)}
          fill="rgba(107, 147, 245, 0.22)"
          stroke="#5e86e5"
          strokeWidth="2"
        />}
        {pending && <circle cx={center} cy={center} r="4" fill="#5B82E6" />}
        {!pending && scoreValues.map((value, index) => {
          const [x, y] = point(index, value);
          return <circle key={index} cx={x} cy={y} r="3.5" fill="#fff" stroke="#5e86e5" strokeWidth="2" />;
        })}
      </svg>
      {!overview && <div className="tl-radar-legend">
        {list.map((item, index) => (
          <div key={`${item.name}-${index}`}>
            <span>{item.name}</span>
            <strong>{Math.round(radarScore(item.value) * 20)}</strong>
          </div>
        ))}
      </div>}
    </div>
  );
}

/** 用最近一次完成的报告展示个人能力，避免把后端维度累加值当作单次评分。 */
function AssessmentPanel({ onSelect, onAuthFailure }: {
  onSelect: (tab: MainTab) => void;
  onAuthFailure: (error: unknown) => boolean;
}) {
  const [result, setResult] = useState<{ total: number; latest?: TrainingReport } | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    /** 历史按最近对话时间倒序，最多再请求一次报告详情。 */
    async function loadAssessment() {
      try {
        const history = await fetchTrainingHistory();
        if (!active) return;
        if (!Array.isArray(history?.list)) throw new Error('训练记录格式异常');
        const first = history.list[0];
        const latest = first ? await fetchTrainingReport(first.talkId) : undefined;
        if (active) setResult({ total: history.total, latest });
      } catch (reason) {
        if (active && !onAuthFailure(reason)) setError('暂时无法加载能力评估，请稍后重试。');
      }
    }
    // 避免开发模式重复挂载时发出两次历史请求。
    const timer = window.setTimeout(loadAssessment, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [attempt, onAuthFailure]);

  const latest = result?.latest;
  const values = Array.isArray(latest?.radarData)
    ? latest.radarData.filter(item => item?.name && item.value != null && String(item.value).trim() && Number.isFinite(Number(item.value)))
    : [];
  const pending = values.length < 3;
  const dimensions = pending ? assessmentDimensions.map(name => ({ name, value: 0 })) : values;
  return (
    <section className="tl-assessment tl-tab-panel" role="tabpanel">
      <div className="tl-assessment-copy">
        <h2>个人谈心能力评估</h2>
        {error ? (
          <div role="alert">
            <p>{error}</p>
            <Button variant="outline" onClick={() => { setError(''); setAttempt(attempt + 1); }}>
              <RefreshCw size={15} />重新加载
            </Button>
          </div>
        ) : !result ? (
          <p role="status">正在读取训练记录…</p>
        ) : (
          <>
            <div className="tl-assessment-status">
              <span>{pending ? '待评估' : '最近一次评估'}</span>
              已完成 {result.total} 次训练
            </div>
            {latest && <strong>{latest.subject}</strong>}
            <p>{!latest ? '完成一次模拟实战后，就能在这里查看五项谈心能力的评估结果。'
              : pending ? '本次训练的评估尚未完成，请稍后再查看。'
              : latest.feedback || '雷达图展示最近一次已完成训练的各项得分。'}</p>
            <div className="tl-assessment-actions">
              <Button onClick={() => onSelect('training')}><Play size={15} />去模拟实战</Button>
              <Button variant="outline" onClick={() => onSelect('teaching')}>学习技巧课程</Button>
            </div>
          </>
        )}
      </div>
      <RadarChart data={dimensions} overview pending={pending} />
    </section>
  );
}

function AbilityDetails({ abilities }: { abilities: ReportAbility[] }) {
  const [active, setActive] = useState(0);
  if (!abilities.length) return <div className="tl-empty-inline">暂无能力评估数据</div>;
  const current = abilities[Math.min(active, abilities.length - 1)];
  return (
    <div className="tl-ability">
      <div className="tl-ability-tabs" role="tablist" aria-label="能力评估维度">
        {abilities.map((ability, index) => (
          <button
            type="button"
            role="tab"
            aria-selected={index === active}
            key={`${ability.name}-${index}`}
            onClick={() => setActive(index)}
          >
            <span>{ability.name}</span>
            <strong>{ability.score ?? 0}</strong>
          </button>
        ))}
      </div>
      <div className="tl-ability-panel">
        <h4>{current.name}包含的技巧</h4>
        {current.mzjq?.length ? (
          current.mzjq.map((item, index) => (
            <div className="tl-skill-hit" key={`${item.mzjq}-${index}`}>
              <span>{index + 1}</span>
              <div>
                <strong>{item.mzjq || '已命中技巧'}</strong>
                <p>{item.mzjqdp || '暂无详细说明'}</p>
              </div>
            </div>
          ))
        ) : (
          <div className="tl-empty-inline">暂无具体技巧说明</div>
        )}
      </div>
    </div>
  );
}

function MessageBubble({ message, avatar }: { message: ChatMessage; avatar?: string }) {
  const isUser = message.role === 'user';
  return (
    <div className={`tl-message ${isUser ? 'is-user' : 'is-ai'}`}>
      {!isUser && (
        <div className="tl-chat-avatar">
          {avatar ? <img src={avatar} alt="学生头像" /> : <UserRound size={18} />}
        </div>
      )}
      <div className="tl-message-bubble">
        {message.content || (message.streaming ? '正在思考…' : '')}
        {message.streaming && message.content && <span className="tl-typing-cursor" />}
      </div>
      {isUser && (
        <div className="tl-chat-avatar is-user">
          <UserRound size={18} />
        </div>
      )}
    </div>
  );
}

export function TalkLabPage() {
  const [search] = useSearchParams();
  const tab = search.get('tab');
  const [mainTab, setMainTab] = useState<MainTab>(tab === 'training' || tab === 'teaching' ? tab : 'assessment');

 const user={userId:1,maxTrainTimes:0}
 const isLoggedIn=true
 const refreshUserDetail=useCallback(async()=>{},[])
 const handleAuthFailure=useCallback((_error:unknown)=>false,[])
 const [teachingView, setTeachingView] = useState<TeachingView>('list');
  const [teachingItems, setTeachingItems] = useState<TeachingItem[]>([]);
  const [teachingLoading, setTeachingLoading] = useState(false);
  const [teachingError, setTeachingError] = useState('');
  const [selectedTeaching, setSelectedTeaching] = useState<TeachingItem | null>(null);
  const [teachingDetailLoading, setTeachingDetailLoading] = useState(false);
  const [teachingDetailError, setTeachingDetailError] = useState('');
  const [finishingTeaching, setFinishingTeaching] = useState(false);
  const studyStartedAt = useRef(0);

  const [trainingView, setTrainingView] = useState<TrainingView>('cases');
  const [categories, setCategories] = useState<TrainingCategory[]>([]);
  const [selectedChildren, setSelectedChildren] = useState<number[]>([]);
  const [trainingName, setTrainingName] = useState('');
  const [trainingItems, setTrainingItems] = useState<TrainingCase[]>([]);
  const [trainTotal, setTrainTotal] = useState(0);
  const [trainingLoading, setTrainingLoading] = useState(false);
  const [trainingError, setTrainingError] = useState('');
  const [trainingPage, setTrainingPage] = useState(1);

  const [activeCase, setActiveCase] = useState<TrainingCase | null>(null);
  const [chatStarted, setChatStarted] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatSending, setChatSending] = useState(false);
  const [chatTalkId, setChatTalkId] = useState('');
  const [chatError, setChatError] = useState('');
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);
  const [pendingMainTab, setPendingMainTab] = useState<MainTab | null>(null);
  const [finishingTraining, setFinishingTraining] = useState(false);
  const chatAbortRef = useRef<AbortController | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const [report, setReport] = useState<TrainingReport | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState('');
  const [records, setRecords] = useState<TalkRecordsResult | null>(null);
  const [recordsLoading, setRecordsLoading] = useState(false);
  const [recordsError, setRecordsError] = useState('');

  const maxTrainTimes = Number(user?.maxTrainTimes || 0);
  const trainingLimitReached = maxTrainTimes > 0 && trainTotal >= maxTrainTimes;

  const categoryCateIds = useMemo(() => selectedChildren.join(','), [selectedChildren]);


  const loadTeachings = useCallback(async () => {
    setTeachingLoading(true);
    setTeachingError('');
    try {
      const list = await fetchTeachingList(1, 100, 1);
      setTeachingItems(Array.isArray(list) ? list : []);
    } catch (error) {
      if (!handleAuthFailure(error)) setTeachingError(getTalkLabErrorMessage(error, '技巧教学加载失败'));
    } finally {
      setTeachingLoading(false);
    }
  }, [handleAuthFailure]);

  const loadTraining = useCallback(
    async (page = 1, append = false, cateId = categoryCateIds, name = trainingName) => {
      setTrainingLoading(true);
      setTrainingError('');
      try {
        const result = await fetchTrainingList({
          page,
          page_size: 10,
          cate_id: cateId,
          name,
        });
        const incoming = Array.isArray(result?.list) ? result.list : [];
        setTrainingItems((current) => (append ? [...current, ...incoming] : incoming));
        setTrainTotal(Number(result?.trainTotal || 0));
        setTrainingPage(page);
      } catch (error) {
        if (!handleAuthFailure(error)) setTrainingError(getTalkLabErrorMessage(error, '实战案例加载失败'));
      } finally {
        setTrainingLoading(false);
      }
    },
    [categoryCateIds, handleAuthFailure, trainingName],
  );

  const loadReport = useCallback(
    async (talkId: number) => {
      setTrainingView('report');
      setReportLoading(true);
      setReportError('');
      setReport(null);
      try {
        const result = await fetchTrainingReport(talkId);
        setReport(result);
      } catch (error) {
        if (!handleAuthFailure(error)) setReportError(getTalkLabErrorMessage(error, '评估报告加载失败'));
      } finally {
        setReportLoading(false);
      }
    },
    [handleAuthFailure],
  );

  const loadRecords = useCallback(
    async (talkId: number) => {
      setTrainingView('records');
      setRecordsLoading(true);
      setRecordsError('');
      setRecords(null);
      try {
        const result = await fetchTalkRecords(talkId, 1, 200);
        setRecords(result);
      } catch (error) {
        if (!handleAuthFailure(error)) setRecordsError(getTalkLabErrorMessage(error, '对话记录加载失败'));
      } finally {
        setRecordsLoading(false);
      }
    },
    [handleAuthFailure],
  );

  useEffect(() => {
    if (!isLoggedIn) return;
    if (mainTab === 'teaching' && !teachingItems.length) void loadTeachings();
  }, [isLoggedIn, loadTeachings, mainTab, teachingItems.length]);

  useEffect(() => {
    if (!isLoggedIn || mainTab !== 'training') return;
    let active = true;
    Promise.all([fetchTrainingCategories(), refreshUserDetail()])
      .then(([result]) => {
        if (active) setCategories(Array.isArray(result) ? result : []);
      })
      .catch((error) => {
        if (active && !handleAuthFailure(error)) {
          setTrainingError(getTalkLabErrorMessage(error, '训练配置加载失败'));
        }
      });
    return () => {
      active = false;
    };
  }, [handleAuthFailure, isLoggedIn, mainTab, refreshUserDetail]);

  useEffect(() => {
    if (!isLoggedIn || mainTab !== 'training' || trainingView !== 'cases') return;
    void loadTraining(1, false);
    // 仅切换回案例列表时刷新；筛选项变化由按钮显式触发。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoggedIn, mainTab, trainingView]);


  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages]);

  useEffect(
    () => () => {
      chatAbortRef.current?.abort();
    },
    [],
  );

  const openTeaching = async (item: TeachingItem) => {
    setTeachingView('detail');
    setSelectedTeaching(item);
    setTeachingDetailError('');
    setTeachingDetailLoading(true);
    studyStartedAt.current = Date.now();
    try {
      const detail = await fetchTeachingDetail(item.id, 1);
      setSelectedTeaching(detail);
    } catch (error) {
      if (!handleAuthFailure(error)) setTeachingDetailError(getTalkLabErrorMessage(error, '教学详情加载失败'));
    } finally {
      setTeachingDetailLoading(false);
    }
  };

  const refreshTeachingAfterStudy = async (id: number, studyTimes: number) => {
    try {
      const detail = await fetchTeachingDetail(id, 1);
      setSelectedTeaching(detail);
      setTeachingItems((items) => items.map((item) => (item.id === id ? { ...item, ...detail } : item)));
    } catch (error) {
      if (!handleAuthFailure(error)) {
        setTeachingError(getTalkLabErrorMessage(error, '学习进度刷新失败'));
      }
    }
    return studyTimes;
  };

  const handleFinishTeaching = async () => {
    if (!selectedTeaching) return;
    setFinishingTeaching(true);
    setTeachingDetailError('');
    try {
      const seconds = Math.max(1, Math.floor((Date.now() - studyStartedAt.current) / 1000));
      await finishTeachingStudy(selectedTeaching.id, seconds, 2, 1);
      await refreshTeachingAfterStudy(selectedTeaching.id, seconds);
    } catch (error) {
      if (!handleAuthFailure(error)) setTeachingDetailError(getTalkLabErrorMessage(error, '完成学习失败'));
    } finally {
      setFinishingTeaching(false);
    }
  };

  const toggleCategory = (id: number) => {
    setSelectedChildren((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  };

  const applyTrainingFilter = () => {
    void loadTraining(1, false, categoryCateIds, trainingName);
  };

  const resetTrainingFilter = () => {
    setSelectedChildren([]);
    setTrainingName('');
    void loadTraining(1, false, '', '');
  };

  const openTrainingCase = (item: TrainingCase) => {
    if (trainingLimitReached) {
      setTrainingError(`训练次数已用完（${trainTotal}/${maxTrainTimes}），可继续学习技巧课程。`);
      return;
    }
    setActiveCase(item);
    setChatStarted(false);
    setMessages([]);
    setChatInput('');
    setChatTalkId('');
    setChatError('');
    setTrainingView('chat');
  };

  const hasUnfinishedChat = chatStarted && (messages.length > 0 || Boolean(chatTalkId));

  const closeChat = () => {
    if (hasUnfinishedChat) {
      setPendingMainTab(null);
      setLeaveConfirmOpen(true);
      return;
    }
    returnToCases();
  };

  const returnToCases = () => {
    chatAbortRef.current?.abort();
    setPendingMainTab(null);
    setLeaveConfirmOpen(false);
    setTrainingView('cases');
    void loadTraining(1, false);
  };

  /** 切换到技巧教学或模拟实战时恢复对应列表。 */
  const activateTab = (tab: MainTab) => {
    setMainTab(tab);
    if (tab === 'training') {
      setTrainingView('cases');
      setTrainingError('');
    } else if (tab === 'teaching') {
      setTeachingView('list');
    }
  };

  const confirmLeaveChat = () => {
    chatAbortRef.current?.abort();
    setLeaveConfirmOpen(false);
    setChatStarted(false);
    setMessages([]);
    setChatInput('');
    setChatTalkId('');
    setChatError('');
    if (pendingMainTab) {
      activateTab(pendingMainTab);
      setPendingMainTab(null);
      return;
    }
    setTrainingView('cases');
    void loadTraining(1, false);
  };

  const switchMainTab = (nextTab: MainTab) => {
    if (nextTab === mainTab) return;
    if (mainTab === 'training' && trainingView === 'chat' && hasUnfinishedChat) {
      setPendingMainTab(nextTab);
      setLeaveConfirmOpen(true);
      return;
    }
    activateTab(nextTab);
  };

  const startChat = () => {
    setChatStarted(true);
    setMessages([]);
    setChatInput('');
    setChatTalkId('');
    setChatError('');
  };

  const stopChat = () => {
    chatAbortRef.current?.abort();
  };

  const sendMessage = async () => {
    if (!activeCase || !chatInput.trim() || chatSending) return;
    if (!chatStarted) setChatStarted(true);
    const question = chatInput.trim();
    const userId = `${Date.now()}-user`;
    const assistantId = `${Date.now()}-assistant`;
    setChatInput('');
    setChatError('');
    setMessages((current) => [
      ...current,
      { id: userId, role: 'user', content: question },
      { id: assistantId, role: 'assistant', content: '', streaming: true },
    ]);
    setChatSending(true);
    const controller = new AbortController();
    chatAbortRef.current = controller;
    try {
      const result = await streamSimulationTalk({
        talkId: chatTalkId,
        caseId: activeCase.caseId,
        question,
        signal: controller.signal,
        onTalkId: (value) => setChatTalkId(value),
        onDelta: (delta) => {
          setMessages((current) =>
            current.map((message) =>
              message.id === assistantId
                ? { ...message, content: message.content + delta, streaming: true }
                : message,
            ),
          );
        },
      });
      if (result.talkId) setChatTalkId(result.talkId);
      setMessages((current) =>
        current.map((message) =>
          message.id === assistantId
            ? {
                ...message,
                content:
                  message.content ||
                  (result.aborted ? '（对话已停止）' : '（本次响应没有可显示的文本）'),
                streaming: false,
              }
            : message,
        ),
      );
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        setMessages((current) =>
          current.map((message) =>
            message.id === assistantId
              ? { ...message, content: message.content || '（对话已停止）', streaming: false }
              : message,
          ),
        );
      } else {
        const message = getTalkLabErrorMessage(error, '聊天服务暂时不可用');
        setChatError(message);
        setMessages((current) =>
          current.map((item) =>
            item.id === assistantId && !item.content
              ? { ...item, content: '本次消息未收到回复。', streaming: false }
              : item.id === assistantId
                ? { ...item, streaming: false }
                : item,
          ),
        );
      }
    } finally {
      chatAbortRef.current = null;
      setChatSending(false);
      setMessages((current) =>
        current.map((message) => (message.streaming ? { ...message, streaming: false } : message)),
      );
    }
  };

  const handleFinishTraining = async () => {
    if (!activeCase) return;
    if (!chatTalkId) {
      setChatError('还没有有效记录，请先完成至少一轮对话后再结束训练。');
      return;
    }
    setFinishingTraining(true);
    setChatError('');
    try {
      await finishSimulationTraining(Number(chatTalkId));
      setChatStarted(false);
      await loadReport(Number(chatTalkId));
      void loadTraining(1, false);
    } catch (error) {
      setChatError(getTalkLabErrorMessage(error, '结束训练失败，请稍后重试'));
    } finally {
      setFinishingTraining(false);
    }
  };

  return (
    <section className="talk-lab-page" aria-label="谈心实验室">
      <header className="tl-page-header">
        <TalkLabIllustration />
        <span className="tl-eyebrow">TALK LAB</span>
        <h1>谈心实验室</h1>
        <p>学习沟通技巧，在模拟实战中练习与复盘。</p>
      </header>

      <div className="tl-main-tabs" role="tablist" aria-label="谈心实验室功能">
        {labTabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={mainTab === id}
            className={mainTab === id ? 'is-active' : ''}
            onClick={() => switchMainTab(id)}
          >
            <Icon size={19} />
            <strong>{label}</strong>
          </button>
        ))}
      </div>

      {mainTab === 'assessment' && (
        <AssessmentPanel onSelect={switchMainTab} onAuthFailure={handleAuthFailure} />
      )}

      {mainTab === 'teaching' && (
        <div className="tl-tab-panel" role="tabpanel">
          {teachingView !== 'detail' && (
            <nav className="tl-study-nav" aria-label="学习内容">
              <button type="button" aria-pressed={teachingView === 'list'} onClick={() => setTeachingView('list')}>技巧课程</button>
              <button type="button" aria-pressed={teachingView === 'books'} onClick={() => setTeachingView('books')}>相关书籍</button>
            </nav>
          )}
          {teachingView === 'books' ? (
            <TalkLabBooks userId={user?.userId} onAuthFailure={handleAuthFailure} />
          ) : teachingView === 'list' ? (
            <>
              <div className="tl-section-heading">
                <div>
                  <p>共 {teachingItems.length} 项技巧，完整阅读后可标记为已完成。</p>
                </div>
                <Button variant="outline" size="sm" onClick={() => void loadTeachings()} disabled={teachingLoading}>
                  <RefreshCw size={15} className={teachingLoading ? 'tl-spin' : ''} />
                  刷新
                </Button>
              </div>
              {teachingError && (
                <div className="tl-notice is-error" role="alert">
                  <AlertCircle size={16} /><span>{teachingError}</span>
                </div>
              )}
              {teachingLoading && !teachingItems.length ? (
                <div className="tl-loading"><LoaderCircle className="tl-spin" />正在加载技巧课程…</div>
              ) : teachingItems.length ? (
                <div className="tl-teaching-grid">
                  {teachingItems.map((item) => {
                    const progress = teachingProgress(item);
                    const completed = Number(item.finish_status) === 2;
                    return (
                      <button
                        type="button"
                        className="tl-teaching-card"
                        key={item.id}
                        onClick={() => void openTeaching(item)}
                      >
                        <div className="tl-teaching-cover">
                          <TalkLabIllustration title={item.teaching_name} cover={item.cover_img} />
                          <span data-completed={completed}>{completed ? '已完成' : '未完成'}</span>
                        </div>
                        <div className="tl-teaching-copy">
                          <small>沟通技巧</small>
                          <h3>{item.teaching_name}</h3>
                          <p>{item.lecture_content || item.skill_definition || '查看课程详情'}</p>
                          <div className="tl-progress-line">
                            <div><span style={{ width: `${progress}%` }} /></div>
                            <strong>{progress}%</strong>
                          </div>
                        </div>
                        <ChevronRight size={18} className="tl-card-arrow" />
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="tl-empty"><TalkLabIllustration /><strong>暂无技巧课程</strong><span>稍后刷新再试</span></div>
              )}
            </>
          ) : (
            <div className="tl-detail-view">
              <button
                type="button"
                className="back-icon-btn"
                aria-label="返回技巧课程"
                title="返回技巧课程"
                onClick={() => setTeachingView('list')}
              >
                <ArrowLeft size={16} />
              </button>
              {teachingDetailLoading && !selectedTeaching ? (
                <div className="tl-loading"><LoaderCircle className="tl-spin" />正在加载课程详情…</div>
              ) : selectedTeaching ? (
                <article className="tl-article-card">
                  <header>
                    <div>
                      <span className="tl-card-kicker">技巧教学</span>
                      <h2>{selectedTeaching.teaching_name}</h2>
                      <Link className="coach-enter" to={`/ai-interview-assistant?teaching_id=${selectedTeaching.id}`}>请教谈心助教</Link>
                      <div className="tl-meta-row">
                        <span><Clock3 size={14} />学习时长 {selectedTeaching.study_times || 0} 秒</span>
                        <span data-completed={Number(selectedTeaching.finish_status) === 2}>
                          <CheckCircle2 size={14} />{Number(selectedTeaching.finish_status) === 2 ? '已完成' : '学习中'}
                        </span>
                      </div>
                    </div>
                    <span className="tl-detail-status">{Number(selectedTeaching.finish_status) === 2 ? '已掌握' : '可继续学习'}</span>
                  </header>
                  {teachingDetailError && (
                    <div className="tl-notice is-error"><AlertCircle size={16} /><span>{teachingDetailError}</span></div>
                  )}
                  {selectedTeaching.video_url && (
                    <video className="tl-video" controls src={selectedTeaching.video_url} />
                  )}
                  <div className="tl-article-sections">
                    <section>
                      <h3>课程导读</h3>
                      <p>{selectedTeaching.lecture_content || '暂无课程导读'}</p>
                    </section>
                    <section>
                      <h3>技巧定义</h3>
                      <p>{selectedTeaching.skill_definition || '暂无技巧定义'}</p>
                    </section>
                    <section>
                      <h3>操作步骤</h3>
                      <p>{selectedTeaching.skill_steps || '暂无操作步骤'}</p>
                    </section>
                    <section>
                      <h3>示例说明</h3>
                      <p>{selectedTeaching.skill_examples || '暂无示例说明'}</p>
                    </section>
                    <section className="tl-misunderstanding">
                      <h3>常见误区</h3>
                      <p>{selectedTeaching.skill_misunderstanding || '暂无常见误区'}</p>
                    </section>
                    <section>
                      <h3>课程总结</h3>
                      <p>{selectedTeaching.course_summary || '暂无课程总结'}</p>
                    </section>
                  </div>
                  <footer>
                    <span>{teachingDetailLoading ? '正在同步学习进度…' : '完整阅读后，可标记本课程为已完成。'}</span>
                    <Button onClick={() => void handleFinishTeaching()} disabled={finishingTeaching || teachingDetailLoading}>
                      {finishingTeaching ? <LoaderCircle className="tl-spin" size={16} /> : <Check size={16} />}
                      {Number(selectedTeaching.finish_status) === 2 ? '更新学习进度' : '完成学习'}
                    </Button>
                  </footer>
                </article>
              ) : (
                <div className="tl-empty"><FileText size={30} /><strong>课程不存在</strong></div>
              )}
            </div>
          )}
        </div>
      )}

      {mainTab === 'training' && (
        <div className="tl-tab-panel" role="tabpanel">
          {trainingView === 'cases' && (
            <>
              <div className="tl-section-heading">
                <div>
                  <h2>模拟实战</h2>
                  <p>选择虚构情境案例，练习如何开启对话、倾听与回应。</p>
                </div>
                <div className="tl-training-summary">
                  <span>已完成 <strong>{trainTotal}</strong> 次</span>
                  <span>上限 <strong>{maxTrainTimes || '不限'}</strong> 次</span>
                </div>
              </div>
              {trainingLimitReached && (
                <div className="tl-notice is-info">
                  <AlertCircle size={16} />
                  <span>训练次数已用完（{trainTotal}/{maxTrainTimes}），可继续学习技巧课程。</span>
                </div>
              )}
              {trainingError && (
                <div className="tl-notice is-error" role="alert"><AlertCircle size={16} /><span>{trainingError}</span></div>
              )}
              <div className="tl-filter-card">
                <div className="tl-search-box">
                  <Search size={16} />
                  <Input
                    value={trainingName}
                    onChange={(event) => setTrainingName(event.target.value)}
                    onKeyDown={(event) => { if (event.key === 'Enter') applyTrainingFilter(); }}
                    placeholder="搜索案例名称或关键词"
                  />
                </div>
                <div className="tl-category-filter">
                  {categories.map((category) => (
                    <div key={category.id}>
                      <strong>{category.name}</strong>
                      <span>{category.children?.length ? '' : '暂无子分类'}</span>
                      {category.children?.map((child) => (
                        <button
                          type="button"
                          key={child.id}
                          aria-pressed={selectedChildren.includes(child.id)}
                          onClick={() => toggleCategory(child.id)}
                        >
                          {child.name}
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
                <div className="tl-filter-actions">
                  <Button variant="ghost" size="sm" onClick={resetTrainingFilter}>重置</Button>
                  <Button size="sm" onClick={applyTrainingFilter} disabled={trainingLoading}>
                    {trainingLoading ? <LoaderCircle className="tl-spin" size={15} /> : <Search size={15} />}筛选案例
                  </Button>
                </div>
              </div>
              {trainingLoading && !trainingItems.length ? (
                <div className="tl-loading"><LoaderCircle className="tl-spin" />正在加载实战案例…</div>
              ) : trainingItems.length ? (
                <>
                  <div className="tl-case-grid">
                    {trainingItems.map((item) => (
                      <article className="tl-case-card" key={item.caseId}>
                        <div className="tl-case-cover">
                          <TalkLabIllustration training title={item.subject} cover={item.coverImg} />
                          <span data-trained={item.isTrained === 2}>{item.isTrained === 2 ? '已练习' : '未练习'}</span>
                        </div>
                        <div className="tl-case-body">
                          <div className="tl-case-title-row">
                            <h3>{item.subject}</h3>
                            <span className="tl-stars" aria-label={`${item.recommendStar || 0} 星推荐`}>
                              {Array.from({ length: Math.max(0, Number(item.recommendStar || 0)) }, (_, index) => (
                                <Star size={13} key={index} fill="currentColor" />
                              ))}
                            </span>
                          </div>
                          <p className="tl-case-summary" dangerouslySetInnerHTML={{ __html: item.summary || '暂无案例介绍' }} />
                          <div className="tl-tags">
                            {item.tags ? item.tags.split(',').filter(Boolean).map((tag) => (
                              <span key={tag}>{tag}</span>
                            )) : <span>情境沟通</span>}
                          </div>
                          <div className="tl-case-footer">
                            <span>{item.trainTimes || 0} 次练习</span>
                            <Button onClick={() => openTrainingCase(item)} disabled={trainingLimitReached}>
                              <Play size={15} />开始练习
                            </Button>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                  {trainingItems.length < 10 && !trainingLoading ? null : (
                    <div className="tl-load-more">
                      <Button
                        variant="outline"
                        onClick={() => void loadTraining(trainingPage + 1, true)}
                        disabled={trainingLoading}
                      >
                        {trainingLoading ? <LoaderCircle className="tl-spin" size={15} /> : null}加载更多
                      </Button>
                    </div>
                  )}
                </>
              ) : (
                <div className="tl-empty"><Search size={30} /><strong>暂无匹配案例</strong><span>可以调整分类或搜索关键词</span></div>
              )}
            </>
          )}

          {trainingView === 'chat' && activeCase && (
            <div className="tl-chat-layout">
              <aside className="tl-case-aside">
                <button
                  type="button"
                  className="back-icon-btn"
                  aria-label="返回案例列表"
                  title="返回案例列表"
                  onClick={closeChat}
                >
                  <ArrowLeft size={16} />
                </button>
                <div className="tl-case-intro-card">
                  <span className="tl-card-kicker">模拟情境</span>
                  <h2>{activeCase.subject}</h2>
                  <div className="tl-stars">
                    {Array.from({ length: Math.max(0, Number(activeCase.recommendStar || 0)) }, (_, index) => (
                      <Star size={14} key={index} fill="currentColor" />
                    ))}
                  </div>
                  <div className="tl-case-tags">{activeCase.tags?.split(',').filter(Boolean).map((tag) => <span key={tag}>{tag}</span>)}</div>
                  <p className="tl-case-summary-html" dangerouslySetInnerHTML={{ __html: activeCase.summary || '暂无案例介绍' }} />
                  <div className="tl-practice-tip">
                    <ShieldCheck size={17} />
                    <span>先倾听，再澄清，最后与对方共同寻找可行的小步骤。</span>
                  </div>
                  {chatStarted && (
                    <div className="tl-chat-status">
                      <span data-valid={Boolean(chatTalkId)}>{chatTalkId ? `已生成记录 #${chatTalkId}` : '尚未生成有效记录'}</span>
                      <small>退出会丢失本次未完成对话</small>
                    </div>
                  )}
                </div>
              </aside>

              <div className="tl-chat-card">
                <header>
                  <div>
                    <span className="tl-ai-dot" />
                    <div><strong>学生模拟对话</strong><small>根据案例情境进行真实练习</small></div>
                  </div>
                  {chatStarted && (
                    <div className="tl-chat-header-actions">
                      {chatSending ? (
                        <Button variant="outline" size="sm" onClick={stopChat}><Square size={13} />停止</Button>
                      ) : null}
                      <Button size="sm" onClick={() => void handleFinishTraining()} disabled={finishingTraining || !chatTalkId}>
                        {finishingTraining ? <LoaderCircle className="tl-spin" size={14} /> : null}结束训练
                      </Button>
                    </div>
                  )}
                </header>

                {chatError && (
                  <div className="tl-notice is-error tl-chat-error" role="alert">
                    <AlertCircle size={16} /><span>{chatError}</span>
                  </div>
                )}

                <div className="tl-message-area">
                  {!chatStarted ? (
                    <div className="tl-start-practice">
                      <div className="tl-start-icon"><MessageCircle size={28} /></div>
                      <h3>准备开始这次谈心练习</h3>
                      <p>点击开始后，你会以谈心者的身份与模拟学生进行面对面交流。</p>
                      <Button onClick={startChat}><Play size={16} />开始练习</Button>
                    </div>
                  ) : (
                    <>
                      {messages.length === 0 && (
                        <div className="tl-guide-bubble">
                          <Sparkles size={16} />
                          <span>你现在正在与学生进行面对面谈心，请先用一句自然温和的话开启交流。</span>
                        </div>
                      )}
                      {messages.map((message) => (
                        <MessageBubble key={message.id} message={message} avatar={activeCase.chatAvatar || undefined} />
                      ))}
                      <div ref={chatEndRef} />
                    </>
                  )}
                </div>

                {chatStarted && (
                  <footer className="tl-chat-composer">
                    <Textarea
                      value={chatInput}
                      onChange={(event) => setChatInput(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' && !event.shiftKey) {
                          event.preventDefault();
                          void sendMessage();
                        }
                      }}
                      placeholder="输入你要对学生说的话，Enter 发送，Shift + Enter 换行"
                      rows={2}
                      disabled={chatSending}
                    />
                    <Button
                      className="tl-send-button"
                      onClick={() => void sendMessage()}
                      disabled={!chatInput.trim() || chatSending}
                      aria-label="发送消息"
                    >
                      {chatSending ? <LoaderCircle className="tl-spin" size={18} /> : <SendHorizontal size={18} />}
                    </Button>
                  </footer>
                )}
              </div>
            </div>
          )}

          {trainingView === 'report' && (
            <div className="tl-report-view">
              <div className="tl-detail-topline">
                <Button variant="outline" size="sm" onClick={() => activateTab('training')}>
                  <ArrowLeft size={16} />返回案例列表
                </Button>
              </div>
              {reportLoading ? (
                <div className="tl-loading"><LoaderCircle className="tl-spin" />正在加载评估报告…</div>
              ) : reportError ? (
                <div className="tl-notice is-error"><AlertCircle size={16} /><span>{reportError}</span></div>
              ) : report ? (
                <>
                  <div className="tl-report-hero">
                    <div>
                      <span className="tl-card-kicker">训练场景</span>
                      <h2>{report.subject || '模拟实战报告'}</h2>
                      <p>以下是本次演练的综合反馈与能力复盘。</p>
                    </div>
                    <div className="tl-report-stats">
                      <div><small>练习时长</small><strong>{report.chatTime || '0秒'}</strong></div>
                      <div><small>对话轮次</small><strong>{report.rounds || 0}</strong></div>
                    </div>
                  </div>
                  <section className="tl-report-card">
                    <h3><Sparkles size={18} />综合反馈</h3>
                    <p className="tl-feedback-text">{report.feedback || '暂无综合反馈'}</p>
                  </section>
                  <section className="tl-report-card">
                    <div className="tl-report-title-row">
                      <h3><Target size={18} />能力评估</h3>
                      {report.talkId && (
                        <Button variant="outline" size="sm" onClick={() => void loadRecords(report.talkId)}>
                          <FileText size={14} />查看本次对话
                        </Button>
                      )}
                    </div>
                    {report.radarData?.length ? <RadarChart data={report.radarData} /> : <div className="tl-empty-inline">暂无雷达图数据</div>}
                    <AbilityDetails abilities={report.abilityDetail || []} />
                  </section>
                  <div className="tl-report-columns">
                    <section className="tl-report-card">
                      <h3><CheckCircle2 size={18} />关键步骤</h3>
                      {report.processData?.length ? (
                        <div className="tl-process-list">
                          {report.processData.map((item, index) => (
                            <div key={`${item.name}-${index}`}>
                              <span>{index + 1}</span>
                              <strong>{item.name}</strong>
                              <em>{item.value || '未知'}</em>
                            </div>
                          ))}
                        </div>
                      ) : <div className="tl-empty-inline">暂无关键步骤数据</div>}
                    </section>
                    <section className="tl-report-card">
                      <h3><Star size={18} />高光表现</h3>
                      {report.ggbx?.length ? report.ggbx.map((item, index) => (
                        <div className="tl-report-point" key={`${item.title}-${index}`}>
                          <span>{index + 1}</span><div><strong>{item.title || '表现亮点'}</strong><p>{item.content || '暂无说明'}</p></div>
                        </div>
                      )) : <div className="tl-empty-inline">本次暂无高光表现记录</div>}
                    </section>
                    <section className="tl-report-card">
                      <h3><Sparkles size={18} />改进建议</h3>
                      {report.gjjy?.length ? report.gjjy.map((item, index) => (
                        <div className="tl-report-point" key={`${item.title}-${index}`}>
                          <span>{index + 1}</span><div><strong>{item.title || '改进方向'}</strong><p>{item.content || '暂无说明'}</p></div>
                        </div>
                      )) : <div className="tl-empty-inline">本次暂无改进建议</div>}
                    </section>
                  </div>
                </>
              ) : null}
            </div>
          )}

          {trainingView === 'records' && (
            <div className="tl-records-view">
              <div className="tl-detail-topline">
                <Button variant="outline" size="sm" onClick={() => setTrainingView('report')}>
                  <ArrowLeft size={16} />返回本次评估报告
                </Button>
              </div>
              <div className="tl-records-card">
                <header>
                  <div>
                    <span className="tl-card-kicker">本次对话</span>
                    <h2>{records?.caseInfo?.subject || '模拟训练对话'}</h2>
                  </div>
                  {records?.total !== undefined && <span>{records.total} 条记录</span>}
                </header>
                {recordsError && <div className="tl-notice is-error"><AlertCircle size={16} /><span>{recordsError}</span></div>}
                {recordsLoading ? (
                  <div className="tl-loading"><LoaderCircle className="tl-spin" />正在加载对话记录…</div>
                ) : records?.list?.length ? (
                  <div className="tl-record-messages">
                    {records.list.map((record, index) => (
                      <MessageBubble
                        key={record.recordId || index}
                        avatar={records.caseInfo?.chatAvatar || undefined}
                        message={{
                          id: String(record.recordId || index),
                          role: recordRole(record, index),
                          content: record.chatContent || '',
                        }}
                      />
                    ))}
                  </div>
                ) : <div className="tl-empty-inline">暂无对话记录</div>}
              </div>
            </div>
          )}
        </div>
      )}

      {leaveConfirmOpen && (
        <div className="tl-modal-mask" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) {
            setPendingMainTab(null);
            setLeaveConfirmOpen(false);
          }
        }}>
          <div className="tl-modal" role="dialog" aria-modal="true" aria-labelledby="tl-leave-title">
            <div className="tl-modal-icon"><X size={21} /></div>
            <h3 id="tl-leave-title">确认退出练习？</h3>
            <p>退出后聊天记录不保存，视为无效练习，是否确认退出？</p>
            <div className="tl-modal-actions">
              <Button variant="outline" onClick={() => {
                setPendingMainTab(null);
                setLeaveConfirmOpen(false);
              }}>继续练习</Button>
              <Button variant="destructive" onClick={confirmLeaveChat}>仍然退出</Button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
