import type { InterviewListItem as Row, InterviewStage, RiskLevel } from '../types/interview';
export const prefix = 'zhixin.v1.';
export function load<T>(key: string, fallback: T): T {
  const value = localStorage.getItem(prefix + key);
  return value ? JSON.parse(value) : fallback;
}
export function save(key: string, value: unknown) {
  localStorage.setItem(prefix + key, JSON.stringify(value));
}
export const teacher = '林致远老师';
export const school = '青禾中学心理健康中心';
export const risks = {
  none: '常规关注',
  yellow: '一般关注',
  orange: '重点关注',
  red: '高度关注',
  unknown: '待评估',
};
const labels = {
  confirm: '待确认',
  report: '待报到',
  interview: '待访谈',
  record: '待补记录',
  risk: '需跟进',
  done: '已完成',
};
export function transition(r: Row, stage: InterviewStage, risk: RiskLevel = r.riskLevel) {
  const done = stage === 'done' || stage === 'risk';
  const confirmed = stage !== 'confirm',
    arrived = confirmed && stage !== 'report';
  Object.assign(r, {
    stage,
    statusLabel: labels[stage],
    hasRecord: done,
    riskLevel: risk,
    riskLabel: risks[risk],
    attentionLabel: risks[risk],
    confirmStatusLabel: confirmed ? '已确认' : '待确认',
    reportStatusLabel: arrived ? '已报到' : '未报到',
    recordStatusLabel: done ? '已记录' : '未记录',
    interviewStatusLabel: labels[stage],
    conclusion: done ? labels[stage] : '待评估',
  });
  Object.assign(r.raw, {
    confirm_status: confirmed ? 3 : 1,
    report_status: arrived ? 2 : 1,
    status: done || stage === 'record' ? 1 : 2,
    record_status: done ? 2 : 1,
  });
}
export function date(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16).replace('T', ' ');
}
const scenarios = [
  [
    '考前压力',
    '最近两次周测前反复核对错题，睡前仍在想排名。',
    '询问哪一次复习感到从容，了解当时的安排。',
    '尝试把晚间复习拆成两个小目标。',
  ],
  [
    '同伴相处',
    '小组分工有分歧，担心表达意见会被误解。',
    '邀请描述最近一次顺利合作的细节。',
    '愿意在下次讨论前写下自己的想法。',
  ],
  [
    '适应新班级',
    '课间多留在座位，提到很喜欢学校的自然社团。',
    '从感兴趣的活动切入，了解熟悉的同伴。',
    '计划与同桌一起参加社团开放日。',
  ],
  [
    '亲子沟通',
    '周末安排与家长意见不同，希望有自主阅读时间。',
    '请对方说说希望家人理解的具体需要。',
    '商定用一张时间表讨论周末安排。',
  ],
  [
    '课堂表达',
    '上台前比较紧张，小组内交流时较自在。',
    '回顾一次敢于举手的经历，关注当时的支持。',
    '先在熟悉的伙伴面前做一分钟分享。',
  ],
  [
    '作息调整',
    '近期晚间排练结束较迟，早读时感觉疲倦。',
    '梳理排练和休息的时间，确认可调整环节。',
    '准备记录一周作息，下次一起回看。',
  ],
  [
    '兴趣与选择',
    '喜欢绘画，也想尝试机器人比赛，担心时间不够。',
    '比较两项活动分别带来的乐趣与压力。',
    '分别体验一次后再作选择。',
  ],
  [
    '运动会失利',
    '接力赛后反复想起交棒失误，担心拖累队友。',
    '了解队友赛后实际说了什么。',
    '愿意找队友聊聊下次配合的方法。',
  ],
];
export function seed(): Row[] {
  return '沈沐禾 江知遥 陆星澄 季予安 苏晚晴 方景川 夏初弦 许云舒 周清越 叶思齐 陈言溪 温南乔 宋景和 乔雨棠 贺临舟 余书宁 孟予桐 安时雨 唐一苇 纪星野 何若竹 程念初 谢嘉树 顾青屿'
    .split(' ')
    .map((studentName, i) => {
      const stage = (['interview', 'confirm', 'report', 'record', 'risk', 'interview', 'done'] as const)[
        i % 7
      ];
      const risk = stage === 'risk' ? 'orange' : i % 3 ? 'none' : 'yellow';
      const [topic, note, tip, result] = scenarios[i % 8];
      const grade = ['初一', '初二', '初三'][i % 3],
        time = date((i % 5) - 3);
      const r: Row = {
        id: i + 1,
        studentId: String(i + 1),
        studentName,
        studentNumber: 'QH-' + (2601 + i),
        number: 'FT-' + (101 + i),
        college: grade + '年级',
        major: '初中部',
        className: 1 + (i % 4) + '班',
        gender: i % 2 ? '男' : '女',
        level: '初中',
        schoolStatus: '在读',
        enrollmentYear: String(new Date().getFullYear() - (i % 3)),
        counselor: teacher,
        source: '心理测评',
        sourceDetail: i % 2 ? '学期适应问卷' : '校园生活自评',
        stage,
        statusLabel: '',
        interviewer: teacher,
        createdBy: teacher,
        interviewTime: time,
        createdAt: time,
        scheduledTime: date(stage === 'done' ? -1 : 1),
        address: '青禾谈心室',
        ivWayLabel: '线下',
        ivTypeLabel: '个体访谈',
        ivDepartmentLabel: '心理中心',
        assessmentLevel: risks[risk],
        warningCount: risk === 'none' ? 0 : 1,
        riskLevel: risk,
        riskLabel: '',
        riskAvailable: true,
        aiRiskLevel: risk,
        aiRiskLabel: risks[risk],
        attentionLabel: '',
        hasRecord: false,
        useAi: true,
        reviewConfirmed: true,
        noticeCount: 0,
        interviewCount: '2',
        raw: { topic, tip, history: date(-14 - i) + ' · ' + note, source_id: (i % 2) + 1 },
      };
      transition(r, stage);
      if (i === 5) r.statusLabel = r.interviewStatusLabel = '访谈中';
      if (r.hasRecord) Object.assign(r.raw, { content: note, result });
      return r;
    });
}
export function rows(): Row[] {
  if (!localStorage.getItem(prefix + 'rows')) save('rows', seed());
  return load<Row[]>('rows', []);
}
export function update(fn: (items: Row[]) => void) {
  const items = rows();
  fn(items);
  save('rows', items);
}
export function project(r: Row, masked: boolean) {
  return masked ? { ...r, studentName: '******', studentNumber: '******' } : r;
}
export function book(items: Row[], studentId: string, time: string, topic: string) {
  const original = items.find((x) => x.studentId === studentId)!;
  const id = Math.max(...items.map((x) => x.id)) + 1;
  const r = {
    ...original,
    id,
    number: 'FT-' + (100 + id),
    source: '教师预约',
    sourceDetail: topic,
    interviewTime: date(),
    createdAt: date(),
    scheduledTime: time,
    noticeCount: 0,
    assessmentLevel: '待评估',
    warningCount: 0,
    aiRiskLevel: 'unknown' as const,
    aiRiskLabel: '待评估',
    raw: {
      topic,
      history: original.raw.content || original.raw.history,
      tip: '先了解对方希望讨论的具体情境，再一起确定本次访谈目标。',
    },
  };
  transition(r, 'confirm', 'unknown');
  items.unshift(r);
}
