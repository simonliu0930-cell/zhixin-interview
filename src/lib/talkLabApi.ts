export interface TalkLabBook {
  id: number;
  yw_cbid: string;
  book_name: string;
  author: string;
  cover_image: string;
  description: string | null;
}

export interface TeachingItem {
  id: number;
  teaching_name: string;
  cover_img: string;
  lecture_content: string;
  skill_definition: string;
  skill_steps: string;
  skill_examples: string;
  skill_misunderstanding: string;
  course_summary: string;
  video_url?: string;
  total_seconds?: number;
  finish_status: number;
  study_times: number;
  finish_time: string | number;
}

export interface TrainingCategory {
  id: number;
  name: string;
  children?: Array<{ id: number; name: string }>;
}

export interface TrainingCase {
  caseId: number;
  cateId: number;
  subject: string;
  recommendStar: number;
  summary: string;
  coverImg: string;
  chatAvatar: string;
  chatBgimg: string;
  tags: string;
  isTrained: number;
  trainTimes: number;
}

export interface TalkRecord {
  recordId: number;
  talkId: number;
  caseId: number;
  roleId: number;
  chatContent: string;
  fromAccount: string;
  toAccount: string;
  finishReason: string;
  estimate: number;
  estimateStatus: string;
  earlyStatus: number;
  originData: unknown;
  createdAt: string;
  updatedAt: string;
}

export interface TalkRecordsResult {
  talkId: number;
  caseId: number;
  caseInfo: Partial<TrainingCase> & { subject?: string; summary?: string };
  isEnd: number;
  lastChatTime: string;
  page: number;
  pageSize: number;
  total: number;
  hasMore: number;
  list: TalkRecord[];
}

export interface ReportAbility {
  name: string;
  score: number | string;
  mzjq?: Array<{ mzjq: string; mzjqdp: string }>;
}

export interface ReportCardItem {
  title: string;
  content: string;
}

export interface TrainingReport {
  talkId: number;
  caseId: number;
  subject: string;
  rounds: number;
  chatTime: string;
  feedback: string;
  radarData: Array<{ name: string; value: number | string }>;
  abilityDetail: ReportAbility[];
  processData: Array<{ name: string; value: string }>;
  ggbx: ReportCardItem[];
  gjjy: ReportCardItem[];
}

export interface SimulationStreamResult {
  talkId: string;
  content: string;
  aborted: boolean;
}

export async function streamSimulationTalk(params: {
  talkId: string;
  caseId: number;
  question: string;
  signal?: AbortSignal;
  onTalkId?: (talkId: string) => void;
  onDelta?: (content: string) => void;
}): Promise<SimulationStreamResult> {
  const id = Number(params.talkId) || Date.now();
  params.onTalkId?.(String(id));
  const all = sessions();
  const session = all.find((s) => s.id === id) ?? {
    id,
    caseId: params.caseId,
    finished: false,
    lines: [] as string[],
  };
  if (!all.includes(session)) all.unshift(session);
  const scenario = lessons[params.caseId - 1];
  const replies = [
    scenario[2],
    scenario[3],
    '能先听我讲完吗？我还没有想好要怎么做。',
    '如果先试一件小事，我想我可以从明天开始。',
  ];
  const answer =
    session.lines.length === 0
      ? replies[0]
      : /理解|听起来|感受/.test(params.question)
        ? '嗯，您说到了我最在意的地方。' + scenario[3]
        : replies[1 + ((session.lines.length / 2 - 1) % 3)];
  let content = '';
  for (const ch of answer) {
    if (params.signal?.aborted) break;
    content += ch;
    params.onDelta?.(ch);
    await new Promise((resolve) => setTimeout(resolve, 35));
  }
  session.lines.push(params.question, content || '（已停止）');
  save('sessions', all);
  return { talkId: String(id), content, aborted: !!params.signal?.aborted };
}
import { load, save } from '../sandbox/store';
const lessons = [
  [
    '倾听与复述',
    '当考试没有达到预期',
    '我明明花了很多时间，看到成绩还是觉得自己什么都没做好。',
    '其实我怕爸妈觉得我没有认真学。',
    '你很在乎努力有没有被看见，我理解得对吗？',
  ],
  [
    '开放式提问',
    '午休时总是一个人',
    '同桌最近都和别人一起去吃饭，我就自己去了。',
    '我也想加入，但又怕他们觉得我多余。',
    '如果能选，你希望明天的午休是什么样的？',
  ],
  [
    '澄清与总结',
    '不敢参加班会演讲',
    '排练时还好，一看到台下那么多同学就忘词了。',
    '要是能先在几个朋友面前练习就好了。',
    '我们谈到了担心和可尝试的办法，还有什么遗漏吗？',
  ],
];
type Session = { id: number; caseId: number; finished: boolean; lines: string[] };
const sessions = () => load<Session[]>('sessions', []);
export function getTalkLabErrorMessage(_e: unknown, fallback: string) {
  return fallback;
}
export async function fetchTrainingCategories() {
  return [
    { id: 1, name: '校园情境', children: ['学习', '同伴', '表达'].map((name, i) => ({ id: i + 1, name })) },
  ];
}
export async function fetchTrainingList({
  cate_id,
  name,
  page,
}: {
  cate_id: string;
  name: string;
  page: number;
  page_size: number;
}) {
  const history = sessions().filter((s) => s.finished);
  const list = lessons
    .map(([tags, subject, summary], i) => {
      const caseId = i + 1,
        trainTimes = history.filter((s) => s.caseId === caseId).length;
      return {
        caseId,
        cateId: caseId,
        subject,
        summary,
        tags,
        recommendStar: 5,
        coverImg: '',
        chatAvatar: '',
        chatBgimg: '',
        isTrained: trainTimes ? 2 : 1,
        trainTimes,
      };
    })
    .filter(
      (c) =>
        page === 1 && (!cate_id || cate_id.split(',').includes(String(c.caseId))) && c.subject.includes(name),
    );
  return { list, trainTotal: history.length };
}
export async function finishSimulationTraining(id: number) {
  const all = sessions();
  all.find((s) => s.id === id)!.finished = true;
  save('sessions', all);
}
export async function fetchTrainingHistory() {
  const list = sessions()
    .filter((s) => s.finished)
    .map((s) => ({ talkId: s.id }));
  return { total: list.length, list };
}
export async function fetchTrainingReport(talkId: number): Promise<TrainingReport> {
  const { lines, caseId } = sessions().find((s) => s.id === talkId)!;
  const turns = lines.filter((_, i) => i % 2 === 0).join('');
  const radarData = ['倾听能力', '中立客观能力', '危机干预能力', '影响能力', '提问能力'].map((name, i) => ({
    name,
    value:
      50 +
      Math.min(20, lines.length * 3) +
      ([/听|感到|理解/, /是否|也许/, /支持|帮助/, /一起|尝试/, /怎么|什么|如何/][i].test(turns) ? 20 : 0),
  }));
  const feedback = '练习反馈仅按轮次和关键词模拟，不代表真实能力。';
  return {
    talkId,
    caseId,
    subject: lessons[caseId - 1][1],
    rounds: lines.length / 2,
    chatTime: '本地练习',
    feedback,
    radarData,
    abilityDetail: radarData.map(({ name, value }) => ({
      name,
      score: value,
      mzjq: [{ mzjq: '练习示例', mzjqdp: lessons[caseId - 1][4] }],
    })),
    processData: [{ name: '交流轮次', value: String(lines.length / 2) }],
    ggbx: [{ title: '复盘', content: feedback }],
    gjjy: [{ title: '下次试试', content: lessons[caseId - 1][4] }],
  };
}
export async function fetchTalkRecords(
  talkId: number,
  page: number,
  pageSize: number,
): Promise<TalkRecordsResult> {
  const { lines, caseId } = sessions().find((s) => s.id === talkId)!;
  return {
    talkId,
    caseId,
    caseInfo: { subject: lessons[caseId - 1][1] },
    isEnd: 2,
    lastChatTime: new Date(talkId).toLocaleString(),
    page,
    pageSize,
    total: lines.length,
    hasMore: 0,
    list: lines.map((chatContent, i) => ({
      recordId: i + 1,
      talkId,
      caseId,
      roleId: i % 2,
      chatContent,
      fromAccount: i % 2 ? 'assistant' : 'user',
      toAccount: '',
      finishReason: '',
      estimate: 0,
      estimateStatus: '',
      earlyStatus: 0,
      originData: null,
      createdAt: '',
      updatedAt: '',
    })),
  };
}
export async function fetchTeachingList(..._args: number[]): Promise<TeachingItem[]> {
  return lessons.map(([teaching_name, lecture_content, quote, need, skill_examples], i) => {
    const id = i + 1,
      study_times = load('lesson' + id, 0);
    return {
      id,
      teaching_name,
      cover_img: '',
      lecture_content,
      skill_definition: '当对方说「' + quote + '」时，留意可能还没说出口的想法：「' + need + '」',
      skill_steps: '先停顿，复述听到的内容，再请对方核对。',
      skill_examples,
      skill_misunderstanding: '避免抢答或替对方下结论。',
      course_summary: '用自己的话练习一次，再对照示例。',
      finish_status: study_times ? 2 : 1,
      study_times,
      finish_time: '',
    };
  });
}
export async function fetchTeachingDetail(id: number, _type: number) {
  return (await fetchTeachingList())[id - 1];
}
export async function finishTeachingStudy(id: number, ..._args: number[]) {
  save('lesson' + id, load('lesson' + id, 0) + 1);
}
export async function fetchTalkLabBooks(page: number, _size: number) {
  return page > 1
    ? []
    : lessons.map(([book_name, subject, quote, need, example], i) => ({
        id: i + 1,
        book_name,
        description: subject + ' · ' + quote + ' 可能的心声：' + need + ' 练习回答：' + example,
        cover_image: '',
        author: '知心访谈 · 练习手册',
        yw_cbid: '',
      }));
}
export async function fetchTalkLabBook(id: number) {
  return (await fetchTalkLabBooks(1, 10))[id - 1];
}

/** 谈心助教（课程助手）沙盒会话：按课程隔离，纯前端模拟流式回答。 */
export interface AssistantHistoryRecord {
  id: number;
  from_account: 'user' | 'assistant';
  chat_content: string;
}

export interface AssistantHistoryResult {
  talk_id: number;
  records: AssistantHistoryRecord[];
}

export interface AssistantStreamResult {
  talkId: string;
  content: string;
  aborted: boolean;
}

interface CourseSession {
  teachingId: number;
  talk_id: number;
  records: AssistantHistoryRecord[];
}

const courseSessions = () => load<CourseSession[]>('coach.course.sessions', []);

export async function fetchAssistantHistory(teachingId: number): Promise<AssistantHistoryResult> {
  const session = courseSessions().find((s) => s.teachingId === teachingId);
  return { talk_id: session?.talk_id || 0, records: session?.records || [] };
}

function courseAnswer(teachingId: number, question: string): string {
  const lesson = lessons[(teachingId - 1) % lessons.length];
  const [name, subject, quote, need, example] = lesson;
  if (/怎么用|如何使用|步骤|怎么做/.test(question)) {
    return `「${name}」的练习步骤（沙盒演示）：\n\n1. 先停顿，给对方说完的空间。\n2. 用自己的话复述听到的内容，例如「${example}」。\n3. 请对方核对：「我理解得对吗？」\n4. 根据回应再追问一个开放式问题。\n\n可以在模拟实战的「${subject}」案例里练一次。`;
  }
  if (/例子|示例|举例/.test(question)) {
    return `以「${subject}」为例（虚构情境）：\n\n学生说：「${quote}」\n可能还没说出口的想法：「${need}」\n可以这样回应：「${example}」\n\n回应后留停顿，邀请学生补充或纠正。`;
  }
  return `关于「${name}」（沙盒演示）：\n\n这项技巧的重点是让对方感到被听见。面对「${subject}」这类情境，先复述事实与感受，再核对理解，最后才给建议。\n\n试试问我「怎么用」或「举个例子」，也可以直接去模拟实战练习。`;
}

export async function streamCourseAssistant(params: {
  teachingId: number;
  question: string;
  signal?: AbortSignal;
  onTalkId?: (talkId: string) => void;
  onDelta?: (content: string) => void;
}): Promise<AssistantStreamResult> {
  const all = courseSessions();
  let session = all.find((s) => s.teachingId === params.teachingId);
  if (!session) {
    session = { teachingId: params.teachingId, talk_id: Date.now(), records: [] };
    all.unshift(session);
  }
  params.onTalkId?.(String(session.talk_id));
  session.records.push({ id: session.records.length + 1, from_account: 'user', chat_content: params.question });
  const answer = courseAnswer(params.teachingId, params.question);
  let content = '';
  for (const ch of answer) {
    if (params.signal?.aborted) break;
    content += ch;
    params.onDelta?.(ch);
    await new Promise((resolve) => setTimeout(resolve, 22));
  }
  session.records.push({
    id: session.records.length + 1,
    from_account: 'assistant',
    chat_content: content || '（已停止）',
  });
  save('coach.course.sessions', all);
  return { talkId: String(session.talk_id), content, aborted: !!params.signal?.aborted };
}
