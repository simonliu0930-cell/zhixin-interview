/**
 * AI 工作台沙盒 adapter：与源项目 aiWorkApi 同名接口，但全部为纯前端模拟。
 * 零网络请求、零真实凭证：身份、会话、流式回答、产物下载均由本地虚构数据生成。
 * 会话与消息持久化在 sandbox store（localStorage），随「重置演示数据」一并清空。
 */
import { load, save } from '../sandbox/store.ts';

export interface WorkIdentity {
  schoolId: number;
  userId: number;
  roleGroupId: number;
}

export interface WorkTalkItem {
  talk_id: number;
  title: string;
  created_at: number;
}

export interface WorkHistoryMessage {
  id: number;
  role: string;
  content: string;
  feedback: number;
}

/** 写操作确认表单字段（沙盒内为受控演示数据）。 */
export interface WorkConfirmField {
  name: string;
  label?: string;
  type?: string;
  value?: string;
  placeholder?: string;
  required?: boolean;
  readonly?: boolean;
  options?: Array<string | { label?: string; value?: string }>;
}

export type WorkResource =
  | { action: 'open_page'; url: string; title?: string; external?: boolean | string }
  | { action: 'download_file'; fileId: string; filename?: string }
  | { action: 'clarify_page'; candidates: Array<{ name: string; parent?: string }> }
  | { action: 'confirm'; title?: string; submit_text?: string; fields: WorkConfirmField[] }
  | { action: 'embed_page'; url: string; title?: string };

export interface WorkStreamCallbacks {
  onTalkId?: (talkId: number) => void;
  onStatus?: (text: string) => void;
  onDelta?: (text: string) => void;
  onResource?: (resource: WorkResource) => void;
  onMeta?: (messageId: number) => void;
}

export interface WorkStreamResult {
  talkId: number;
  content: string;
  messageId: number;
  aborted: boolean;
  errorMessage: string;
}

export class WorkApiError extends Error {
  code: number;

  constructor(message: string, code = -1) {
    super(message);
    this.name = 'WorkApiError';
    this.code = code;
  }
}

/** 沙盒固定身份：虚构学校与教师账号，与名单数据一致。 */
const SANDBOX_IDENTITY: WorkIdentity = { schoolId: 1, userId: 1, roleGroupId: 1 };

export function fetchWorkIdentity(_signal?: AbortSignal): Promise<WorkIdentity> {
  return Promise.resolve({ ...SANDBOX_IDENTITY });
}

export function clearWorkIdentity(): void {
  // 沙盒身份恒定，无需失效处理。
}

interface StoredTalk {
  talk_id: number;
  title: string;
  created_at: number;
  messages: WorkHistoryMessage[];
}

const talksKey = 'coach.work.talks';
const readTalks = (): StoredTalk[] => load<StoredTalk[]>(talksKey, []);
const writeTalks = (items: StoredTalk[]) => save(talksKey, items);

/** 历史会话列表（分页，仅沙盒本地）。 */
export async function fetchWorkTalks(page = 1, limit = 30): Promise<{ list: WorkTalkItem[]; count: number }> {
  const all = readTalks().slice().sort((a, b) => b.created_at - a.created_at);
  return {
    list: all.slice((page - 1) * limit, page * limit).map(({ talk_id, title, created_at }) => ({ talk_id, title, created_at })),
    count: all.length,
  };
}

/** 历史会话消息详情（只读文本，不重建资源卡片）。 */
export async function fetchWorkTalkDetail(talkId: number): Promise<WorkHistoryMessage[]> {
  return readTalks().find((t) => t.talk_id === talkId)?.messages || [];
}

/** 产物下载：沙盒内生成一次性 Blob 地址，内容为虚构演示文本。 */
const downloadUrls = new Map<string, string>();
export function workDownloadUrl(fileId: string): string {
  return downloadUrls.get(fileId) || '';
}

function makeDownload(filename: string, body: string): { fileId: string; url: string } {
  const fileId = 'sandbox-' + Date.now() + '-' + Math.floor(Math.random() * 1e6);
  const url = URL.createObjectURL(new Blob([body], { type: 'text/plain;charset=utf-8' }));
  downloadUrls.set(fileId, url);
  return { fileId, url };
}

const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      window.clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    }, { once: true });
  });

/** 按提问关键词选择沙盒演示回答（全部虚构，仅供交互演示）。 */
function mockAnswer(question: string): { text: string; resource?: WorkResource } {
  if (/预约|办理|创建访谈|重点关注/.test(question) && !/学生姓名：|预约时间：/.test(question)) {
    return {
      text: '好的，我来帮您发起预约。请核对以下信息后确认提交（沙盒演示，不会写入真实系统）：',
      resource: {
        action: 'confirm',
        title: '预约心理咨询（沙盒演示）',
        submit_text: '确认提交',
        fields: [
          { name: 'student', label: '学生姓名', type: 'text', value: '沈沐禾', required: true },
          { name: 'time', label: '预约时间', type: 'text', value: '明天 16:30', required: true },
          { name: 'note', label: '备注', type: 'textarea', placeholder: '可填写关注主题（虚构）' },
        ],
      },
    };
  }
  if (/学生姓名：/.test(question)) {
    const name = question.match(/学生姓名：([^\n]+)/)?.[1] || '沈沐禾';
    const { fileId } = makeDownload(
      '预约确认单-沙盒演示.txt',
      `知心访谈沙盒演示预约单\n学生：${name}\n时间：${question.match(/预约时间：([^\n]+)/)?.[1] || '明天 16:30'}\n说明：本单据为纯前端虚构数据，不代表真实预约。`,
    );
    return {
      text: `已为 **${name}** 完成沙盒预约演示，确认单已生成，可点击下方产物下载查看。`,
      resource: { action: 'download_file', fileId, filename: '预约确认单-沙盒演示.txt' },
    };
  }
  if (/统计|咨询量|测评完成|危机干预数据/.test(question)) {
    return {
      text: '本月沙盒演示统计（虚构数据）：\n\n- 咨询预约：**12** 次，已完成 **9** 次\n- 测评完成：**24** 人，覆盖率 **100%**\n- 危机干预：**0** 起，重点关注 **2** 人\n\n以上数字仅用于演示统计口径，不代表任何真实学校数据。',
    };
  }
  if (/报告/.test(question)) {
    const { fileId } = makeDownload(
      '心理访谈报告-沙盒演示.txt',
      '知心访谈沙盒演示报告\n\n一、访谈主题：考前压力（虚构情境）\n二、访谈内容：学生自述复习安排与情绪变化。\n三、访谈分析：压力水平可控，建议拆分复习目标。\n四、访谈结果：师生约定一周后回访。\n\n本报告为纯前端虚构内容，不构成心理诊断或正式风险评估。',
    );
    return {
      text: '已根据沙盒访谈记录生成演示报告，包含访谈内容、分析与结果四部分，可点击下方产物下载。报告为虚构内容，仅供演示。',
      resource: { action: 'download_file', fileId, filename: '心理访谈报告-沙盒演示.txt' },
    };
  }
  if (/画像/.test(question)) {
    return {
      text: '沙盒心理画像演示（虚构）：\n\n- **学习状态**：近期测验前紧张，复习计划偏满\n- **同伴关系**：小组合作意愿良好，表达略谨慎\n- **支持资源**：家庭沟通顺畅，喜爱自然社团\n\n建议结合访谈核实后再作判断，本画像不构成正式评估。',
    };
  }
  if (/档案|查询学生/.test(question)) {
    return {
      text: '请确认要查询的学生（沙盒虚构名单）：',
      resource: {
        action: 'clarify_page',
        candidates: [
          { name: '沈沐禾', parent: '初一年级' },
          { name: '江知遥', parent: '初二年级' },
          { name: '陆星澄', parent: '初三年级' },
        ],
      },
    };
  }
  if (/沈沐禾|江知遥|陆星澄/.test(question)) {
    const name = question.match(/沈沐禾|江知遥|陆星澄/)?.[0] || '沈沐禾';
    return {
      text: `**${name}** 的沙盒档案摘要（虚构）：\n\n- 最近访谈主题：考前压力 / 同伴相处\n- 测评状态：学期适应问卷已完成\n- 关注等级：常规关注\n\n如需完整档案，请前往访谈名单查看该生记录。`,
    };
  }
  if (/知识库|考试焦虑|干预建议/.test(question)) {
    return {
      text: '基于沙盒专业知识库的演示回答：\n\n1. **正常化情绪**：先承认焦虑的普遍性，避免说教。\n2. **拆分目标**：把复习任务拆成可完成的小步骤。\n3. **身体调节**：练习腹式呼吸与规律作息。\n4. **社会支持**：鼓励与信任的同学、老师交流。\n\n若焦虑持续影响生活，建议转介专业心理老师评估。',
    };
  }
  if (/自杀|风险评估|危机/.test(question)) {
    return {
      text: '自杀风险评估必问清单（培训演示，非真实个案）：\n\n1. 最近是否觉得活着没意思、或有过不想活的念头？\n2. 是否想过伤害自己？有没有具体计划？\n3. 是否准备过工具或时间？过去是否有过尝试？\n4. 现在有什么让你牵挂、愿意留下来的理由？\n5. 愿意和我一起联系家长与心理老师，制定安全约定吗？\n\n**提示**：任何肯定回答都应立即启动危机流程并人工复核，AI 内容仅供参考。',
    };
  }
  if (/初次访谈|收集什么信息/.test(question)) {
    return {
      text: '初次访谈建议收集的信息：\n\n- **基本信息**：年级班级、家庭结构、近期生活变化\n- **来访诉求**：学生自己最想讨论的一件事\n- **背景资料**：睡眠、饮食、学习节奏与同伴关系\n- **支持系统**：信任的老师、朋友与家人\n- **风险线索**：情绪低落持续时间、有无自伤念头\n\n用开放式提问开始，先建立关系再深入。',
    };
  }
  if (/规则|保密|伦理|边界/.test(question)) {
    return {
      text: '访谈过程中需要遵守的规则：\n\n1. **保密原则**：说明保密例外（自伤/伤人/受虐须上报）。\n2. **尊重边界**：不强迫回答，允许随时暂停。\n3. **价值中立**：不评判、不说教，先倾听复述。\n4. **知情同意**：录音或 AI 辅助前须取得同意。\n5. **及时转介**：超出能力范围时联系专业心理老师。',
    };
  }
  return {
    text: '收到您的提问（沙盒演示）。我可以演示统计查询、档案查询、心理画像、报告生成、知识库问答与事务办理六类能力，也可以回答访谈技巧问题。试试点击首页卡片，或补充学生姓名、时间等上下文后再发送。',
  };
}

/**
 * 发送工作台通用助手提问：纯前端模拟流式输出。
 * 请求级 AbortController 由调用方传入；停止/切换会话时中止并丢弃过时分片。
 */
export async function streamWorkChat(params: {
  identity: WorkIdentity;
  talkId: number;
  question: string;
  signal: AbortSignal;
  callbacks?: WorkStreamCallbacks;
}): Promise<WorkStreamResult> {
  const { callbacks } = params;
  const all = readTalks();
  let talk = all.find((t) => t.talk_id === params.talkId);
  if (!talk) {
    talk = {
      talk_id: params.talkId || Date.now(),
      title: params.question.slice(0, 24) || '新会话',
      created_at: Math.floor(Date.now() / 1000),
      messages: [],
    };
    all.unshift(talk);
  }
  const talkId = talk.talk_id;
  callbacks?.onTalkId?.(talkId);

  let content = '';
  let messageId = 0;
  let errorMessage = '';
  const userMessage: WorkHistoryMessage = { id: talk.messages.length + 1, role: 'user', content: params.question, feedback: 0 };
  talk.messages.push(userMessage);

  try {
    for (const status of ['正在理解问题', '正在检索沙盒演示数据', '正在生成回答']) {
      callbacks?.onStatus?.(status);
      await wait(260, params.signal);
    }
    const { text, resource } = mockAnswer(params.question);
    messageId = talk.messages.length + 1;
    callbacks?.onMeta?.(messageId);
    for (const ch of text) {
      await wait(18, params.signal);
      content += ch;
      callbacks?.onDelta?.(ch);
    }
    if (resource) {
      await wait(200, params.signal);
      callbacks?.onResource?.(resource);
    }
    talk.messages.push({ id: messageId, role: 'assistant', content, feedback: 0 });
    writeTalks(all);
    return { talkId, content, messageId, aborted: false, errorMessage };
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      if (content) talk.messages.push({ id: talk.messages.length + 1, role: 'assistant', content: content + '（已停止生成）', feedback: 0 });
      writeTalks(all);
      return { talkId, content, messageId, aborted: true, errorMessage };
    }
    errorMessage = error instanceof Error ? error.message : '沙盒助手请求出错';
    return { talkId, content, messageId, aborted: false, errorMessage };
  }
}

/** 站内地址校验：沙盒不打开任何旧页，仅保留校验工具供资源处理分支使用。 */
export function isSafeLegacyRelativeUrl(url: string): boolean {
  return Boolean(url) &&
    !/^(https?:)?\/\//i.test(url) &&
    !/javascript:/i.test(url) &&
    url.charAt(0) !== '/' &&
    url.charAt(0) !== '\\';
}

type MarkdownRenderer = (text: string) => string;

/** 先整体转义再做受限 Markdown 变换，保证任何情况下不注入不可信 HTML。 */
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderSandboxMarkdown(text: string): string {
  const lines = escapeHtml(text || '').split('\n');
  const out: string[] = [];
  let list: 'ul' | 'ol' | null = null;
  const closeList = () => {
    if (list) {
      out.push(`</${list}>`);
      list = null;
    }
  };
  const inline = (s: string) =>
    s
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/`([^`]+)`/g, '<code>$1</code>');
  for (const line of lines) {
    const ul = line.match(/^\s*[-*]\s+(.*)$/);
    const ol = line.match(/^\s*\d+[.、]\s*(.*)$/);
    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (ul || ol) {
      const kind = ul ? 'ul' : 'ol';
      if (list !== kind) {
        closeList();
        out.push(`<${kind}>`);
        list = kind;
      }
      out.push(`<li>${inline((ul || ol)![1])}</li>`);
      continue;
    }
    closeList();
    if (h) {
      const level = Math.min(4, h[1].length + 2);
      out.push(`<h${level}>${inline(h[2])}</h${level}>`);
    } else if (line.trim()) {
      out.push(`<p>${inline(line)}</p>`);
    }
  }
  closeList();
  return out.join('');
}

/** 沙盒 Markdown 渲染器：本地受限实现，不加载任何外部脚本。 */
export function loadMarkdownRenderer(): Promise<MarkdownRenderer> {
  return Promise.resolve(renderSandboxMarkdown);
}