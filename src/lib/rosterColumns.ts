export type CompactColumnKey =
  | 'compactStudent'
  | 'compactOrg'
  | 'compactProgress'
  | 'compactAssessment'
  | 'compactTimeline';

export type FieldColumnKey =
  | 'number'
  | 'studentName'
  | 'college'
  | 'studentNumber'
  | 'phoneNumber'
  | 'gender'
  | 'major'
  | 'className'
  | 'level'
  | 'enrollmentYear'
  | 'schoolStatus'
  | 'counselor'
  | 'attentionLabel'
  | 'interviewCount'
  | 'address'
  | 'noticeCount'
  | 'scheduledTime'
  | 'interviewer'
  | 'stage'
  | 'confirmStatusLabel'
  | 'reportStatusLabel'
  | 'recordStatusLabel'
  | 'interviewStatusLabel'
  | 'conclusion'
  | 'crisisLabel'
  | 'source'
  | 'sourceDetail'
  | 'assessmentLevel'
  | 'testResult'
  | 'warning'
  | 'riskLabel'
  | 'aiRiskLabel'
  | 'ivWayLabel'
  | 'ivDepartmentLabel'
  | 'ivTypeLabel'
  | 'createdBy'
  | 'createdAt';

export type RosterColumnKey = CompactColumnKey | FieldColumnKey;

export interface RosterColumn {
  key: RosterColumnKey;
  label: string;
  width: number;
  group: string;
  defaultHidden?: boolean;
}

export interface RosterFieldColumn extends RosterColumn {
  key: FieldColumnKey;
}

/** 固定的紧凑列：把相关字段合并成两行，始终保持默认两行表的观感。 */
export const COMPACT_COLUMNS: RosterColumn[] = [
  { key: 'compactStudent', label: '学生', width: 142, group: '紧凑组合' },
  { key: 'compactOrg', label: '年级 / 班级', width: 160, group: '紧凑组合' },
  { key: 'compactProgress', label: '访谈进度', width: 128, group: '紧凑组合' },
  { key: 'compactAssessment', label: '来源测评', width: 156, group: '紧凑组合' },
  { key: 'compactTimeline', label: '创建时间 / 访谈人', width: 160, group: '紧凑组合' },
];

/** 旧版三张列表的全部原始数据列，以及新版补充的评估列。 */
const ROSTER_FIELDS: RosterFieldColumn[] = [
  { key: 'studentName', label: '姓名', width: 100, group: '学生档案' },
  { key: 'studentNumber', label: '学号', width: 115, group: '学生档案' },
  { key: 'number', label: '访谈编号', width: 170, group: '访谈安排' },
  { key: 'college', label: '年级', width: 130, group: '学生档案' },
  { key: 'phoneNumber', label: '手机号码', width: 125, group: '学生档案' },
  { key: 'gender', label: '性别', width: 64, group: '学生档案', defaultHidden: true },

  { key: 'major', label: '学部', width: 120, group: '学生档案', defaultHidden: true },
  { key: 'className', label: '班级', width: 110, group: '学生档案', defaultHidden: true },
  { key: 'level', label: '层次', width: 96, group: '学生档案' },
  { key: 'enrollmentYear', label: '入学年份', width: 90, group: '学生档案' },
  { key: 'schoolStatus', label: '学籍状态', width: 92, group: '学生档案', defaultHidden: true },
  { key: 'counselor', label: '班主任', width: 90, group: '学生档案' },

  { key: 'attentionLabel', label: '关注等级', width: 90, group: '关注与评估' },
  { key: 'interviewCount', label: '访谈次数', width: 90, group: '记录与统计' },
  { key: 'address', label: '访谈地址', width: 190, group: '访谈安排', defaultHidden: true },
  { key: 'noticeCount', label: '通知次数', width: 90, group: '记录与统计' },
  { key: 'scheduledTime', label: '访谈日期', width: 200, group: '访谈安排' },
  { key: 'interviewer', label: '访谈人', width: 110, group: '访谈安排' },

  { key: 'stage', label: '访谈进度', width: 100, group: '访谈进度与结果' },
  { key: 'confirmStatusLabel', label: '确认状态', width: 96, group: '访谈进度与结果' },
  { key: 'reportStatusLabel', label: '报到状态', width: 96, group: '访谈进度与结果' },
  { key: 'recordStatusLabel', label: '访谈情况', width: 96, group: '访谈进度与结果' },
  { key: 'interviewStatusLabel', label: '访谈状态', width: 96, group: '访谈进度与结果' },
  { key: 'conclusion', label: '访谈结论', width: 120, group: '访谈进度与结果' },
  { key: 'crisisLabel', label: '是否危机', width: 90, group: '访谈进度与结果' },

  { key: 'source', label: '系统来源', width: 100, group: '来源与测评' },
  { key: 'sourceDetail', label: '来源名称', width: 130, group: '来源与测评', defaultHidden: true },
  { key: 'assessmentLevel', label: '测评预警等级', width: 130, group: '来源与测评' },
  { key: 'testResult', label: '查看测评', width: 100, group: '来源与测评' },
  { key: 'warning', label: '预警明细', width: 100, group: '来源与测评', defaultHidden: true },

  { key: 'riskLabel', label: '教师评估', width: 118, group: '关注与评估' },
  { key: 'aiRiskLabel', label: 'AI 建议', width: 118, group: '关注与评估', defaultHidden: true },

  { key: 'ivWayLabel', label: '访谈方式', width: 96, group: '访谈安排' },
  { key: 'ivDepartmentLabel', label: '访谈部门', width: 100, group: '访谈安排' },
  { key: 'ivTypeLabel', label: '访谈类型', width: 100, group: '访谈安排' },

  { key: 'createdBy', label: '添加人', width: 96, group: '记录与统计', defaultHidden: true },
  { key: 'createdAt', label: '添加时间', width: 170, group: '记录与统计', defaultHidden: true },
];

/** 列设置中的业务分组顺序；字段仍按原始列顺序展示，避免影响表格现有列序。 */
export const ROSTER_GROUP_ORDER = [
  '学生档案',
  '访谈安排',
  '访谈进度与结果',
  '来源与测评',
  '关注与评估',
  '记录与统计',
] as const;

export type RosterStageScope = 'all' | 'confirm' | 'report' | 'interview';

export interface RosterStageConfig {
  scope: RosterStageScope;
  columns: RosterFieldColumn[];
  defaultHidden: FieldColumnKey[];
  storageKey: string;
}

const ROSTER_FIELD_BY_KEY = new Map(ROSTER_FIELDS.map((column) => [column.key, column]));

/** 旧版三张访谈列表各自的列顺序；没有对应业务含义的列不混入阶段表。 */
const STAGE_FIELD_KEYS: Record<RosterStageScope, FieldColumnKey[]> = {
  confirm: [
    'number',
    'studentName',
    'college',
    'studentNumber',
    'gender',
    'major',
    'className',
    'level',
    'enrollmentYear',
    'schoolStatus',
    'counselor',
    'attentionLabel',
    'interviewCount',
    'address',
    'noticeCount',
    'scheduledTime',
    'interviewer',
    'confirmStatusLabel',
    'source',
    'sourceDetail',
    'testResult',
    'warning',
    'ivWayLabel',
    'ivDepartmentLabel',
    'ivTypeLabel',
    'createdBy',
    'createdAt',
    'riskLabel',
    'aiRiskLabel',
  ],
  report: [
    'number',
    'studentName',
    'college',
    'studentNumber',
    'gender',
    'major',
    'className',
    'level',
    'enrollmentYear',
    'schoolStatus',
    'counselor',
    'attentionLabel',
    'interviewCount',
    'address',
    'scheduledTime',
    'interviewer',
    'reportStatusLabel',
    'interviewStatusLabel',
    'source',
    'sourceDetail',
    'testResult',
    'warning',
    'ivWayLabel',
    'ivDepartmentLabel',
    'ivTypeLabel',
    'createdBy',
    'createdAt',
    'riskLabel',
    'aiRiskLabel',
  ],
  interview: [
    'number',
    'studentName',
    'college',
    'studentNumber',
    'phoneNumber',
    'gender',
    'major',
    'className',
    'level',
    'enrollmentYear',
    'schoolStatus',
    'counselor',
    'attentionLabel',
    'interviewCount',
    'address',
    'scheduledTime',
    'conclusion',
    'interviewer',
    'recordStatusLabel',
    'interviewStatusLabel',
    'crisisLabel',
    'source',
    'sourceDetail',
    'assessmentLevel',
    'testResult',
    'warning',
    'ivWayLabel',
    'ivDepartmentLabel',
    'ivTypeLabel',
    'createdBy',
    'createdAt',
    'riskLabel',
    'aiRiskLabel',
  ],
  all: [
    'number',
    'studentName',
    'college',
    'studentNumber',
    'phoneNumber',
    'gender',
    'major',
    'className',
    'level',
    'enrollmentYear',
    'schoolStatus',
    'counselor',
    'attentionLabel',
    'interviewCount',
    'address',
    'noticeCount',
    'scheduledTime',
    'conclusion',
    'interviewer',
    'confirmStatusLabel',
    'reportStatusLabel',
    'recordStatusLabel',
    'interviewStatusLabel',
    'crisisLabel',
    'source',
    'sourceDetail',
    'assessmentLevel',
    'testResult',
    'warning',
    'ivWayLabel',
    'ivDepartmentLabel',
    'ivTypeLabel',
    'createdBy',
    'createdAt',
    'riskLabel',
    'aiRiskLabel',
  ],
};



/** 各阶段默认额外展示的附加列（核心 5 列已包含姓名、学号、年级、班级、学部、访谈进度、来源名称、预警等级、访谈人、添加时间，不再重复勾选）。 */
const STAGE_DEFAULT_VISIBLE: Record<RosterStageScope, FieldColumnKey[]> = {
  all: ['number', 'attentionLabel', 'scheduledTime', 'confirmStatusLabel', 'reportStatusLabel', 'riskLabel', 'crisisLabel'],
  confirm: ['number', 'phoneNumber', 'counselor', 'scheduledTime', 'confirmStatusLabel', 'noticeCount'],
  report: ['number', 'phoneNumber', 'scheduledTime', 'address', 'ivWayLabel', 'reportStatusLabel', 'noticeCount'],
  interview: ['number', 'conclusion', 'riskLabel', 'attentionLabel', 'crisisLabel', 'testResult', 'interviewCount'],
};

function createStageConfig(scope: RosterStageScope): RosterStageConfig {
  const visibleSet = new Set(STAGE_DEFAULT_VISIBLE[scope]);
  const columns = STAGE_FIELD_KEYS[scope].map((key) => ({
    ...ROSTER_FIELD_BY_KEY.get(key)!,
    defaultHidden: !visibleSet.has(key),
  }));
  return {
    scope,
    columns,
    defaultHidden: columns
      .filter((column) => column.defaultHidden)
      .map((column) => column.key),
    storageKey: `zhixin.v1.columns.v6.${scope}`,
  };
}

const STAGE_CONFIGS: Record<RosterStageScope, RosterStageConfig> = {
  all: createStageConfig('all'),
  confirm: createStageConfig('confirm'),
  report: createStageConfig('report'),
  interview: createStageConfig('interview'),
};

/** 把页面任务阶段映射为旧版对应的名单模板。 */
export function getRosterStageScope(stage: string): RosterStageScope {
  if (stage === 'confirm' || stage === 'declined') return 'confirm';
  if (stage === 'report') return 'report';
  if (stage === 'interview' || stage === 'record' || stage === 'done') return 'interview';
  return 'all';
}

export function getRosterStageConfig(scope: RosterStageScope): RosterStageConfig {
  return STAGE_CONFIGS[scope];
}

/** 兼容旧代码的全量字段集合；页面按当前阶段使用 getRosterStageConfig。 */
export const ROSTER_COLUMNS: RosterFieldColumn[] = STAGE_CONFIGS.all.columns;

export const DEFAULT_HIDDEN_COLUMNS: FieldColumnKey[] = STAGE_CONFIGS.all.defaultHidden;

/** 旧版单一存储键保留为兼容常量；新数据按阶段独立保存，避免互相污染。 */
export const COLUMN_STORAGE_KEY = 'zhixin.v1.columns.v4';

/** 初始固定左侧的列：仅固定「学生」列，为中间数据列留出充足的横向滚动视口。 */
export const DEFAULT_PINNED_COLUMNS: RosterColumnKey[] = ['compactStudent'];

/** 原始固定列始终排在前面；用户后来固定的其他列按固定顺序接在其后。 */
export function orderPinnedColumns(pinned: RosterColumnKey[]): RosterColumnKey[] {
  const unique = Array.from(new Set(pinned));
  const base = new Set(DEFAULT_PINNED_COLUMNS);
  return [
    ...DEFAULT_PINNED_COLUMNS.filter((key) => unique.includes(key)),
    ...unique.filter((key) => !base.has(key)),
  ];
}

export const PINNED_STORAGE_KEY = 'zhixin.v1.columns.pinned.v2';
