import { AssessmentInfo } from '../components/AssessmentInfo';
import { InterviewColumnMenu } from '../components/InterviewColumnMenu';
import { useRosterActions } from '../components/InterviewOperations';
import { InterviewDetailButton } from '../components/InterviewDetailDialog';
import { InterviewLoadError } from '../components/InterviewLoadError';
import { PageHeader } from '../components/PageHeader';
import * as Menu from '@radix-ui/react-dropdown-menu';
import * as Select from '@radix-ui/react-select';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Printer,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { assessmentKey, matchesTask, tasks, useTasks } from '../lib/tasks';
import {
  COMPACT_COLUMNS,
  DEFAULT_PINNED_COLUMNS,
  PINNED_STORAGE_KEY,
  ROSTER_COLUMNS,
  getRosterStageConfig,
  getRosterStageScope,
  type FieldColumnKey,
  type RosterColumnKey,
  type RosterStageConfig,
  type RosterStageScope,
  orderPinnedColumns,
} from '../lib/rosterColumns';
import type { InterviewListItem } from '../types/interview';
import { Link, useSearchParams } from 'react-router-dom';
import { Input } from '../components/ui/input';
import { Button } from '../components/ui/button';

import './roster.css';

const stageFilters = [
  { value: 'all', label: '全部' },
  ...tasks.map(([value, label]) => ({ value, label })),
  {value:'risk', label:'需跟进'}, { value: 'declined', label: '不参加' },
];

const PAGE_SIZE_OPTIONS = [10, 50, 100, 200, 300, 500] as const;
const PAGE_SIZE_STORAGE_KEY = 'zhixin.v1.roster.pageSize.v1';

/** 读取用户选择的每页条数；旧版默认 10 条/页，并支持 10–500 条切换。 */
function loadPageSize(): number {
  try {
    const saved = Number(localStorage.getItem(PAGE_SIZE_STORAGE_KEY));
    if (PAGE_SIZE_OPTIONS.some((option) => option === saved)) return saved;
  } catch {
    /* 使用默认值 */
  }
  return 10;
}

/** 生成与旧版分页器一致的页码序列，避免页数很多时占满工具栏。 */
function pageItems(current: number, pages: number): Array<number | 'ellipsis'> {
  if (pages <= 7) return Array.from({ length: pages }, (_, index) => index + 1);
  const items: Array<number | 'ellipsis'> = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(pages - 1, current + 1);
  if (start > 2) items.push('ellipsis');
  for (let page = start; page <= end; page += 1) items.push(page);
  if (end < pages - 1) items.push('ellipsis');
  items.push(pages);
  return items;
}

/** 读取当前阶段保存的隐藏列；各阶段独立保存，避免一个阶段的列偏好污染另一阶段。 */
function loadHiddenColumns(config: RosterStageConfig): FieldColumnKey[] {
  try {
    const raw = localStorage.getItem(config.storageKey);
    if (raw === null) return [...config.defaultHidden];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [...config.defaultHidden];
    const validKeys = new Set(config.columns.map((column) => column.key));
    return Array.from(
      new Set(
        parsed.filter(
          (item): item is FieldColumnKey =>
            typeof item === 'string' && validKeys.has(item as FieldColumnKey),
        ),
      ),
    );
  } catch {
    return [...config.defaultHidden];
  }
}

/** 读取用户保存的左侧固定列；默认固定姓名、学号、年级、编号对应的列。 */
function loadPinnedColumns(): RosterColumnKey[] {
  try {
    const raw = localStorage.getItem(PINNED_STORAGE_KEY);
    if (raw === null) return [...DEFAULT_PINNED_COLUMNS];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [...DEFAULT_PINNED_COLUMNS];
    const validKeys = new Set<RosterColumnKey>(
      [...COMPACT_COLUMNS, ...ROSTER_COLUMNS].map((column) => column.key),
    );
    return Array.from(
      new Set(
        parsed.filter(
          (item): item is RosterColumnKey =>
            typeof item === 'string' && validKeys.has(item as RosterColumnKey),
        ),
      ),
    );
  } catch {
    return [...DEFAULT_PINNED_COLUMNS];
  }
}

/** 按列定义渲染单元格；旧版三张表的全部列都在这里有一一对应。 */
function renderRosterColumn(row: InterviewListItem, key: RosterColumnKey, preview: boolean) {
  switch (key) {
    case 'compactStudent':
      return (
        <>
          <strong>{row.studentName}</strong>
          <small>{row.studentNumber || '-'}</small>
        </>
      );
    case 'compactOrg': {
      const detail = [row.major, row.className]
        .filter((value) => value && value !== '-')
        .join(' · ');
      return (
        <>
          {row.college || '-'}
          {detail ? <small>{detail}</small> : null}
        </>
      );
    }
    case 'compactProgress':
      return (
        <>
          <span
            className="roster-state"
            data-complete={row.statusLabel === '已访谈' || row.statusLabel === '已完成'}
            data-muted={row.statusLabel === '不参加'}
          >
            {row.statusLabel}
          </span>
        </>
      );
    case 'compactAssessment':
      return (
        <>
          {assessmentKey(row) ? <AssessmentInfo row={row} preview={preview} /> : row.source}
          {row.sourceDetail && row.sourceDetail !== '-' && <small>{row.sourceDetail}</small>}
        </>
      );
    case 'compactTimeline':
      return (
        <>
          {(row.interviewTime || '-').slice(0, 16)}
          <small>{row.interviewer || '-'}</small>
        </>
      );
    case 'number':
      return row.number || '-';
    case 'studentName':
      return <strong>{row.studentName}</strong>;
    case 'college':
      return row.college || '-';
    case 'studentNumber':
      return row.studentNumber || '-';
    case 'phoneNumber':
      return row.phoneNumber || '-';
    case 'gender':
      return row.gender || '-';
    case 'major':
      return row.major || '-';
    case 'className':
      return row.className || '-';
    case 'level':
      return row.level || '-';
    case 'enrollmentYear':
      return row.enrollmentYear || '-';
    case 'schoolStatus':
      return row.schoolStatus || '-';
    case 'counselor':
      return row.counselor || '-';
    case 'attentionLabel':
      return row.attentionLabel || '-';
    case 'interviewCount':
      return row.interviewCount || '-';
    case 'address':
      return row.address || '-';
    case 'noticeCount':
      return row.noticeCount == null ? '-' : row.noticeCount;
    case 'scheduledTime':
      return row.scheduledTime || '-';
    case 'interviewer':
      return row.interviewer || '-';
    case 'stage':
      return (
        <span
          className="roster-state"
          data-complete={row.statusLabel === '已访谈' || row.statusLabel === '已完成'}
          data-muted={row.statusLabel === '不参加'}
        >
          {row.statusLabel}
        </span>
      );
    case 'confirmStatusLabel':
      return row.confirmStatusLabel || '-';
    case 'reportStatusLabel':
      return row.reportStatusLabel || '-';
    case 'recordStatusLabel':
      return row.recordStatusLabel || '-';
    case 'interviewStatusLabel':
      return row.interviewStatusLabel || '-';
    case 'conclusion':
      return row.conclusion || '-';
    case 'crisisLabel':
      return row.crisisLabel || '-';
    case 'source':
      return row.source || '-';
    case 'sourceDetail':
      return row.sourceDetail || '-';
    case 'assessmentLevel':
      return row.assessmentLevel && row.assessmentLevel !== '-' ? row.assessmentLevel : '-';
    case 'testResult':
      return assessmentKey(row) ? (
        <AssessmentInfo row={row} preview={preview} label="查看测评" />
      ) : (
        '-'
      );
    case 'warning':
      if (!assessmentKey(row)) return '-';
      return row.warningCount > 0 ? (
        <AssessmentInfo row={row} preview={preview} label={'查看（' + row.warningCount + '）'} />
      ) : (
        '无'
      );
    case 'riskLabel':
      return row.riskAvailable === false
        ? '未提供'
        : row.riskLabel.replace('建议添加', '').replace('无需添加重点关注', '无需关注');
    case 'aiRiskLabel':
      return row.aiRiskLabel || '待评估';
    case 'ivWayLabel':
      return row.ivWayLabel || '-';
    case 'ivDepartmentLabel':
      return row.ivDepartmentLabel || '-';
    case 'ivTypeLabel':
      return row.ivTypeLabel || '-';
    case 'createdBy':
      return row.createdBy || '-';
    case 'createdAt':
      return row.createdAt || '-';
  }
}

const EMPTY_FILTER_VALUE = '__all__';

const filterOptions = {
  level: ['初中'],
  enrollmentYear: ['2022', '2023', '2024', '2025', '2026'],
  schoolStatus: ['在校', '休学', '毕业', '退学'],
  confirmStatus: ['未确认', '不参加', '已确认'],
  reportStatus: ['未报到', '已报到'],
  recordStatus: ['未访谈', '已访谈'],
  interviewStatus: ['访谈正常', '结束访谈'],
  interviewWay: ['线上', '线下'],
  interviewDepartment: ['中心访谈', '年级访谈'],
} as const;

type FilterKey =
  | 'number'
  | 'studentName'
  | 'studentNumber'
  | 'level'
  | 'enrollmentYear'
  | 'schoolStatus'
  | 'college'
  | 'major'
  | 'className'
  | 'confirmStatus'
  | 'reportStatus'
  | 'recordStatus'
  | 'interviewStatus'
  | 'createdAtStart'
  | 'createdAtEnd'
  | 'source'
  | 'interviewWay'
  | 'interviewDepartment'
  | 'interviewer'
  | 'interviewType'
  | 'conclusion';

type FilterValues = Record<FilterKey, string>;

const filterLabels: Record<FilterKey, string> = {
  number: '访谈编号',
  studentName: '姓名',
  studentNumber: '学号',
  level: '层次',
  enrollmentYear: '入学年份',
  schoolStatus: '学籍状态',
  college: '年级',
  major: '学部',
  className: '班级',
  confirmStatus: '确认状态',
  reportStatus: '报到状态',
  recordStatus: '访谈情况',
  interviewStatus: '访谈状态',
  createdAtStart: '加入时间起',
  createdAtEnd: '加入时间止',
  source: '系统来源',
  interviewWay: '访谈方式',
  interviewDepartment: '访谈部门',
  interviewer: '访谈人',
  interviewType: '访谈类型',
  conclusion: '访谈结论',
};

const initialFilters: FilterValues = {
  number: '',
  studentName: '',
  studentNumber: '',
  level: '',
  enrollmentYear: '',
  schoolStatus: '',
  college: '',
  major: '',
  className: '',
  confirmStatus: '',
  reportStatus: '',
  recordStatus: '',
  interviewStatus: '',
  createdAtStart: '',
  createdAtEnd: '',
  source: '',
  interviewWay: '',
  interviewDepartment: '',
  interviewer: '',
  interviewType: '',
  conclusion: '',
};

interface TextFilterDefinition {
  type: 'text';
  key: FilterKey;
  label: string;
  placeholder: string;
}

interface SelectFilterDefinition {
  type: 'select';
  key: FilterKey;
  label: string;
}

interface DateRangeFilterDefinition {
  type: 'dateRange';
  label: string;
}

type FilterDefinition =
  | TextFilterDefinition
  | SelectFilterDefinition
  | DateRangeFilterDefinition;

/** 按旧版三张名单分别还原筛选器顺序；阶段之间不共享不适用的字段。 */
const STAGE_FILTER_LAYOUTS: Record<RosterStageScope, FilterDefinition[]> = {
  confirm: [
    { type: 'text', key: 'number', label: '访谈编号', placeholder: '输入访谈编号' },
    { type: 'text', key: 'studentName', label: '姓名', placeholder: '输入学生姓名' },
    { type: 'text', key: 'studentNumber', label: '学号', placeholder: '输入学生学号' },
    { type: 'select', key: 'level', label: '层次' },
    { type: 'select', key: 'enrollmentYear', label: '入学年份' },
    { type: 'select', key: 'schoolStatus', label: '学籍状态' },
    { type: 'select', key: 'college', label: '年级' },
    { type: 'select', key: 'major', label: '学部' },
    { type: 'select', key: 'className', label: '班级' },
    { type: 'select', key: 'confirmStatus', label: '确认状态' },
    { type: 'dateRange', label: '加入时间' },
    { type: 'select', key: 'source', label: '系统来源' },
    { type: 'select', key: 'interviewWay', label: '访谈方式' },
    { type: 'select', key: 'interviewDepartment', label: '访谈部门' },
    { type: 'select', key: 'interviewer', label: '访谈人' },
  ],
  report: [
    { type: 'text', key: 'number', label: '访谈编号', placeholder: '输入访谈编号' },
    { type: 'text', key: 'studentName', label: '姓名', placeholder: '输入学生姓名' },
    { type: 'text', key: 'studentNumber', label: '学号', placeholder: '输入学生学号' },
    { type: 'select', key: 'level', label: '层次' },
    { type: 'select', key: 'enrollmentYear', label: '入学年份' },
    { type: 'select', key: 'schoolStatus', label: '学籍状态' },
    { type: 'select', key: 'college', label: '年级' },
    { type: 'select', key: 'major', label: '学部' },
    { type: 'select', key: 'className', label: '班级' },
    { type: 'select', key: 'reportStatus', label: '报到状态' },
    { type: 'dateRange', label: '加入时间' },
    { type: 'select', key: 'source', label: '系统来源' },
    { type: 'select', key: 'interviewWay', label: '访谈方式' },
    { type: 'select', key: 'interviewDepartment', label: '访谈部门' },
    { type: 'select', key: 'interviewer', label: '访谈人' },
  ],
  interview: [
    { type: 'text', key: 'number', label: '访谈编号', placeholder: '输入访谈编号' },
    { type: 'text', key: 'studentName', label: '姓名', placeholder: '输入学生姓名' },
    { type: 'text', key: 'studentNumber', label: '学号', placeholder: '输入学生学号' },
    { type: 'select', key: 'level', label: '层次' },
    { type: 'select', key: 'enrollmentYear', label: '入学年份' },
    { type: 'select', key: 'schoolStatus', label: '学籍状态' },
    { type: 'select', key: 'college', label: '年级' },
    { type: 'select', key: 'major', label: '学部' },
    { type: 'select', key: 'className', label: '班级' },
    { type: 'select', key: 'recordStatus', label: '访谈情况' },
    { type: 'select', key: 'interviewWay', label: '访谈方式' },
    { type: 'select', key: 'interviewStatus', label: '访谈状态' },
    { type: 'dateRange', label: '加入时间' },
    { type: 'select', key: 'source', label: '系统来源' },
    { type: 'select', key: 'interviewDepartment', label: '访谈部门' },
    { type: 'select', key: 'interviewType', label: '访谈类型' },
    { type: 'select', key: 'interviewer', label: '访谈人' },
    { type: 'select', key: 'conclusion', label: '访谈结论' },
  ],
  all: [
    { type: 'text', key: 'number', label: '访谈编号', placeholder: '输入访谈编号' },
    { type: 'text', key: 'studentName', label: '姓名', placeholder: '输入学生姓名' },
    { type: 'text', key: 'studentNumber', label: '学号', placeholder: '输入学生学号' },
    { type: 'select', key: 'level', label: '层次' },
    { type: 'select', key: 'enrollmentYear', label: '入学年份' },
    { type: 'select', key: 'schoolStatus', label: '学籍状态' },
    { type: 'select', key: 'college', label: '年级' },
    { type: 'select', key: 'major', label: '学部' },
    { type: 'select', key: 'className', label: '班级' },
    { type: 'select', key: 'confirmStatus', label: '确认状态' },
    { type: 'select', key: 'reportStatus', label: '报到状态' },
    { type: 'select', key: 'recordStatus', label: '访谈情况' },
    { type: 'select', key: 'interviewStatus', label: '访谈状态' },
    { type: 'select', key: 'interviewWay', label: '访谈方式' },
    { type: 'dateRange', label: '加入时间' },
    { type: 'select', key: 'source', label: '系统来源' },
    { type: 'select', key: 'interviewDepartment', label: '访谈部门' },
    { type: 'select', key: 'interviewType', label: '访谈类型' },
    { type: 'select', key: 'interviewer', label: '访谈人' },
    { type: 'select', key: 'conclusion', label: '访谈结论' },
  ],
};

function filterKeysForScope(scope: RosterStageScope): FilterKey[] {
  return STAGE_FILTER_LAYOUTS[scope].flatMap((definition) =>
    definition.type === 'dateRange'
      ? (['createdAtStart', 'createdAtEnd'] as FilterKey[])
      : [definition.key],
  );
}

/** 根据当前已加载名单生成筛选项，保证空数据也能正常展示。 */
function uniqueValues(values: Array<string | undefined>) {
  return Array.from(
    new Set(
      values
        .map((value) => (value || '').trim())
        .filter((value) => value && value !== '-'),
    ),
  ).sort((a, b) => a.localeCompare(b, 'zh-CN'));
}

/** 把已应用的筛选同步到查询参数，刷新页面后仍能保留。 */
function filtersFromParams(params: URLSearchParams, keys: FilterKey[]): FilterValues {
  const next = { ...initialFilters };
  keys.forEach((key) => {
    next[key] = params.get('filter.' + key) || '';
  });
  return next;
}

/** 统一样式的自定义下拉，避免展开后回退到浏览器系统样式。 */
function FilterSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="roster-advanced-field">
      <span>{label}</span>
      <Select.Root
        value={value || EMPTY_FILTER_VALUE}
        onValueChange={(next) => onChange(next === EMPTY_FILTER_VALUE ? '' : next)}
      >
        <Select.Trigger className="roster-filter-select-trigger" aria-label={label}>
          <Select.Value />
          <Select.Icon className="roster-source-chevron">
            <ChevronDown size={14} strokeWidth={2.2} />
          </Select.Icon>
        </Select.Trigger>
        <Select.Portal>
          <Select.Content
            className="roster-source-menu"
            position="popper"
            align="start"
            sideOffset={6}
            collisionPadding={10}
          >
            <Select.Viewport className="roster-source-menu-viewport">
              <Select.Item value={EMPTY_FILTER_VALUE} className="roster-source-option">
                <Select.ItemText>全部</Select.ItemText>
                <Select.ItemIndicator className="roster-source-indicator">
                  <Check size={14} strokeWidth={2.4} />
                </Select.ItemIndicator>
              </Select.Item>
              {options.map((option) => (
                <Select.Item key={option} value={option} className="roster-source-option">
                  <Select.ItemText>{option}</Select.ItemText>
                  <Select.ItemIndicator className="roster-source-indicator">
                    <Check size={14} strokeWidth={2.4} />
                  </Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>
    </label>
  );
}

/** 名单视图和工作台使用同一任务口径。 */
export function InterviewListPage() {
  const [params, setParams] = useSearchParams();
  const stageParam = params.get('stage') || 'all';
  const stage = !stageFilters.some((filter) => filter.value === stageParam)
    ? 'all'
    : stageParam;
  const stageScope = getRosterStageScope(stage);
  const stageConfig = getRosterStageConfig(stageScope);
  const stageFilterKeys = filterKeysForScope(stageScope);
  const [term, setTerm] = useState('');
  const [filters, setFilters] = useState<FilterValues>(() =>
    filtersFromParams(params, filterKeysForScope(getRosterStageScope(stage))),
  );
  const [draftFilters, setDraftFilters] = useState<FilterValues>(() =>
    filtersFromParams(params, filterKeysForScope(getRosterStageScope(stage))),
  );
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [pinned, setPinned] = useState<RosterColumnKey[]>(loadPinnedColumns);
  const [hidden, setHidden] = useState<FieldColumnKey[]>(() => {
    const pinnedKeys = new Set(loadPinnedColumns());
    const scope = getRosterStageScope(
      !stageFilters.some((filter) => filter.value === (params.get('stage') || 'all'))
        ? 'all'
        : params.get('stage') || 'all',
    );
    return loadHiddenColumns(getRosterStageConfig(scope)).filter((key) => !pinnedKeys.has(key));
  });
  const [pageSize, setPageSize] = useState(loadPageSize);
  const [page, setPage] = useState(1);
  const jumpInputRef = useRef<HTMLInputElement>(null);
  const rosterGridRef = useRef<HTMLDivElement>(null);
  const [rosterGridWidth, setRosterGridWidth] = useState(0);
  useEffect(() => {
    const el = rosterGridRef.current;
    if (!el) return;
    const sync = () => setRosterGridWidth(el.clientWidth);
    sync();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', sync);
      return () => window.removeEventListener('resize', sync);
    }
    const observer = new ResizeObserver(sync);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const { rows, count, unavailable, preview, warning, isFetching, isError, error, refetch } = useTasks();
  const masked=rows[0]?.studentName==='******';
  useEffect(()=>{if(masked)setTerm('')},[masked])
  const assessment = params.get('assessment');
  const batch = params.get('batch');
  const groupRows = batch
    ? rows.filter((r) => String(r.raw.plan_id) === batch)
    : assessment
      ? rows.filter((r) => assessmentKey(r) === assessment)
      : rows;
  const allowedFilterKeys = new Set(stageFilterKeys);
  const activeFilters = (Object.entries(filters) as Array<[FilterKey, string]>).filter(
    ([key, value]) => allowedFilterKeys.has(key) && value.trim(),
  );
  const filterValue = (key: FilterKey) =>
    allowedFilterKeys.has(key) ? filters[key].trim().toLowerCase() : '';
  const exact = (value: string | undefined, key: FilterKey) => {
    const expected = filterValue(key);
    return !expected || (value || '').trim().toLowerCase() === expected;
  };
  const matches = groupRows.filter((r) => {
    const keyword = term.trim().toLowerCase();
    const createdAt = r.createdAt || '';
    return (
      (!keyword ||
        [r.number || '', r.studentName, r.studentNumber, r.college, r.major, r.source, r.sourceDetail, r.interviewer].some(
          (v) => v.toLowerCase().includes(keyword),
        )) &&
      (!filterValue('number') || (r.number || '').toLowerCase().includes(filterValue('number'))) &&
      (!filterValue('studentName') ||
        r.studentName.toLowerCase().includes(filterValue('studentName'))) &&
      (!filterValue('studentNumber') ||
        r.studentNumber.toLowerCase().includes(filterValue('studentNumber'))) &&
      exact(r.level, 'level') &&
      exact(r.enrollmentYear, 'enrollmentYear') &&
      exact(r.schoolStatus, 'schoolStatus') &&
      exact(r.college, 'college') &&
      exact(r.major, 'major') &&
      exact(r.className, 'className') &&
      exact(r.confirmStatusLabel, 'confirmStatus') &&
      exact(r.reportStatusLabel, 'reportStatus') &&
      exact(r.recordStatusLabel, 'recordStatus') &&
      exact(r.interviewStatusLabel, 'interviewStatus') &&
      exact(r.source, 'source') &&
      exact(r.ivWayLabel, 'interviewWay') &&
      exact(r.ivDepartmentLabel, 'interviewDepartment') &&
      exact(r.interviewer, 'interviewer') &&
      exact(r.ivTypeLabel, 'interviewType') &&
      exact(r.conclusion, 'conclusion') &&
      (!filterValue('createdAtStart') || (createdAt && createdAt >= filters.createdAtStart)) &&
      (!filterValue('createdAtEnd') || (createdAt && createdAt <= filters.createdAtEnd + ' 23:59:59'))
    );
  });
  const filterChoices = {
    level: uniqueValues([...filterOptions.level, ...groupRows.map((r) => r.level)]),
    enrollmentYear: uniqueValues([
      ...filterOptions.enrollmentYear,
      ...groupRows.map((r) => r.enrollmentYear),
    ]),
    schoolStatus: uniqueValues([
      ...filterOptions.schoolStatus,
      ...groupRows.map((r) => r.schoolStatus),
    ]),
    college: uniqueValues(groupRows.map((r) => r.college)),
    major: uniqueValues(groupRows.map((r) => r.major)),
    className: uniqueValues(groupRows.map((r) => r.className)),
    confirmStatus: uniqueValues([
      ...filterOptions.confirmStatus,
      ...groupRows.map((r) => r.confirmStatusLabel),
    ]),
    reportStatus: uniqueValues([
      ...filterOptions.reportStatus,
      ...groupRows.map((r) => r.reportStatusLabel),
    ]),
    recordStatus: uniqueValues([
      ...filterOptions.recordStatus,
      ...groupRows.map((r) => r.recordStatusLabel),
    ]),
    interviewStatus: uniqueValues([
      ...filterOptions.interviewStatus,
      ...groupRows.map((r) => r.interviewStatusLabel),
    ]),
    source: uniqueValues(groupRows.map((r) => r.source)),
    interviewWay: uniqueValues([
      ...filterOptions.interviewWay,
      ...groupRows.map((r) => r.ivWayLabel),
    ]),
    interviewDepartment: uniqueValues([
      ...filterOptions.interviewDepartment,
      ...groupRows.map((r) => r.ivDepartmentLabel),
    ]),
    interviewer: uniqueValues(groupRows.map((r) => r.interviewer)),
    interviewType: uniqueValues(groupRows.map((r) => r.ivTypeLabel)),
    conclusion: uniqueValues(groupRows.map((r) => r.conclusion)),
  };
  const filtered = matches.filter((r) => stage === 'all' || matchesTask(r, stage));
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const current = Math.min(page, pages);
  const visible = filtered.slice((current - 1) * pageSize, current * pageSize);
  const ops = useRosterActions(visible, preview || !isError, preview);
  const visibleColumns = [
    ...COMPACT_COLUMNS,
    ...stageConfig.columns.filter((column) => !hidden.includes(column.key)),
  ];
  const orderedPinned = orderPinnedColumns(pinned);
  const visibleByKey = new Map(visibleColumns.map((column) => [column.key, column]));
  const pinnedSet = new Set(orderedPinned);
  const orderedColumns = [
    ...orderedPinned.map((key) => visibleByKey.get(key)).filter((column) => column !== undefined),
    ...visibleColumns.filter((column) => !pinnedSet.has(column.key)),
  ];
  // 为中间可横向滚动区域保留至少 260px 视口，避免左侧固定列与右侧操作列占满整个宽度导致“滑不动”。
  const maxPinnedWidth =
    rosterGridWidth > 0 ? Math.max(0, rosterGridWidth - 42 - 178 - 260) : Number.POSITIVE_INFINITY;
  let pinnedLeft = 42;
  const columnLayout = orderedColumns.map((column) => {
    const wantsPin = pinned.includes(column.key);
    const isPinned = wantsPin && pinnedLeft - 42 + column.width <= maxPinnedWidth;
    const left = isPinned ? pinnedLeft : undefined;
    if (isPinned) pinnedLeft += column.width;
    return { column, isPinned, left };
  });
  const tableWidth = 42 + 178 + visibleColumns.reduce((total, column) => total + column.width, 0);
  const lastPinnedIndex = columnLayout.reduce((last, item, index) => (item.isPinned ? index : last), -1);
  /** 保存用户的列显隐选择，下次打开名单沿用。 */
  function changeHidden(next: FieldColumnKey[]) {
    setHidden(next);
    try {
      localStorage.setItem(stageConfig.storageKey, JSON.stringify(next));
    } catch {
      /* 仅本次生效 */
    }
  }
  /** 切换列的左侧固定状态；固定列排在最前，并在横向滚动时保持贴左。 */
  function togglePinned(key: RosterColumnKey) {
    const currentPinned = orderPinnedColumns(pinned);
    const wasPinned = currentPinned.includes(key);
    const next = wasPinned ? currentPinned.filter((item) => item !== key) : [...currentPinned, key];
    setPinned(next);
    if (!wasPinned && hidden.includes(key as FieldColumnKey)) {
      const nextHidden = hidden.filter((item) => item !== key);
      setHidden(nextHidden);
      try {
        localStorage.setItem(stageConfig.storageKey, JSON.stringify(nextHidden));
      } catch {
        /* 仅本次生效 */
      }
    }
    try {
      localStorage.setItem(PINNED_STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* 仅本次生效 */
    }
  }
  /** 搜索框输入时立即筛选，不等待回车或失焦。 */
  function handleTermChange(value: string) {
    setTerm(value);
    ops.clear();
    setPage(1);
  }
  /** 根据已加载名单动态派生筛选选项。 */
  function updateDraftFilter(key: FilterKey, value: string) {
    setDraftFilters((current) => ({ ...current, [key]: value }));
  }

  /** 浏览器前进/后退或切换阶段时，只恢复当前阶段允许的筛选条件。 */
  useEffect(() => {
    const next = filtersFromParams(params, stageFilterKeys);
    setFilters(next);
    setDraftFilters(next);
    const pinnedKeys = new Set(pinned);
    setHidden(loadHiddenColumns(stageConfig).filter((key) => !pinnedKeys.has(key)));
    // 阶段切换时重新按新阶段的列偏好初始化即可；pinned 变更由固定操作单独同步。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, stageScope]);

  function goToPage(next: number) {
    ops.clear();
    setPage(Math.min(pages, Math.max(1, Math.trunc(next))));
  }
  function changePageSize(next: number) {
    ops.clear();
    setPageSize(next);
    setPage(1);
    try {
      localStorage.setItem(PAGE_SIZE_STORAGE_KEY, String(next));
    } catch {
      /* 仅本次生效 */
    }
  }
  function jumpToPage() {
    const value = Number(jumpInputRef.current?.value);
    if (Number.isFinite(value)) goToPage(value);
  }
  /** 切换任务时重置选择和页码。 */
  function select(value: string) {
    ops.clear();
    const next = new URLSearchParams(params);
    if (value === 'all') next.delete('stage');
    else next.set('stage', value);
    const nextScope = getRosterStageScope(value === 'all' ? 'all' : value);
    const nextKeys = new Set(filterKeysForScope(nextScope));
    (Object.keys(initialFilters) as FilterKey[]).forEach((key) => {
      if (!nextKeys.has(key)) next.delete('filter.' + key);
    });
    setParams(next);
    setPage(1);
  }
  /** 应用高级筛选，并写入地址栏，方便返回时保留条件。 */
  function applyFilters() {
    ops.clear();
    const nextValues = { ...initialFilters };
    stageFilterKeys.forEach((key) => {
      nextValues[key] = draftFilters[key];
    });
    setFilters(nextValues);
    const next = new URLSearchParams(params);
    (Object.keys(initialFilters) as FilterKey[]).forEach((key) => {
      if (!allowedFilterKeys.has(key)) {
        next.delete('filter.' + key);
        return;
      }
      const value = draftFilters[key].trim();
      if (value) next.set('filter.' + key, value);
      else next.delete('filter.' + key);
    });
    setParams(next);
    setPage(1);
  }

  /** 清空全部筛选，不影响当前任务阶段。 */
  function resetFilters() {
    ops.clear();
    setFilters(initialFilters);
    setDraftFilters(initialFilters);
    const next = new URLSearchParams(params);
    (Object.keys(initialFilters) as FilterKey[]).forEach((key) => next.delete('filter.' + key));
    setParams(next);
    setPage(1);
  }
  return (
    <section className="roster">
      <PageHeader
        title="访谈名单"
        actions={
          <>
            {preview && <Link to="/interviews">退出预览</Link>}
            {ops.planAddAction}
            {ops.createActions}
          </>
        }
      />

      <>
      {batch && (
        <div className="intake-filter">
          <Link to={preview ? '/interviews?preview=1' : '/interviews'}>访谈名单</Link> / 计划 #{batch}
          <Link to="/interviews">全部名单</Link>
        </div>
      )}
      {assessment && (
        <div className="intake-filter">
          <Link to={preview ? '/interviews?preview=1' : '/interviews'}>访谈名单</Link> /{' '}
          {groupRows[0]?.sourceDetail || '来源测评'}
          <button
            aria-label="移除测评筛选"
            onClick={() => {
              ops.clear();
              setPage(1);
              const next = new URLSearchParams(params);
              next.delete('assessment');
              setParams(next);
            }}
          >
            <X size={14} />
          </button>
        </div>
      )}
      {warning && <div className="task-note">{warning}</div>}
      {isError && !preview ? (
        <div className="roster-error">
          <InterviewLoadError error={error} retry={() => refetch()} />
          {import.meta.env.DEV && (
            <Link to="?preview=1">
              预览示例名单 <ArrowRight size={15} />
            </Link>
          )}
        </div>
      ) : (
        <>
          <div className="task-panel">
            <nav aria-label="任务阶段">
              {stageFilters
                .filter(
                  (f) =>
                    f.value !== 'declined' ||
                    stage === f.value ||
                    groupRows.some((r) => matchesTask(r, 'declined')),
                )
                .map((f) => (
                  <button key={f.value} aria-pressed={stage === f.value} onClick={() => select(f.value)}>
                    {f.label}
                    <small>{f.value === 'all' ? matches.length : count(f.value, matches)}</small>
                  </button>
                ))}
            </nav>
            <div className="roster-tools">
              <label>
                <Search size={16} />
                <Input
                  type="search"
                  aria-label="搜索已加载名单"
                  placeholder="搜索姓名、学号、编号、年级或访谈人"
                  value={term}
                  onChange={(e) => handleTermChange(e.target.value)}
                  onInput={(e) => handleTermChange(e.currentTarget.value)}
                />
              </label>
              <Button
                variant="outline"
                size="sm"
                aria-expanded={filtersOpen}
                aria-controls="roster-advanced-filters"
                onClick={() => setFiltersOpen((open) => !open)}
              >
                <SlidersHorizontal size={14} />
                高级筛选
                {activeFilters.length > 0 && <span className="roster-filter-count">{activeFilters.length}</span>}
              </Button>
              <InterviewColumnMenu
                columns={stageConfig.columns}
                compactColumns={COMPACT_COLUMNS}
                hidden={hidden}
                pinned={pinned}
                onChange={changeHidden}
                onTogglePinned={togglePinned}
              />
              <Menu.Root>
                <Menu.Trigger asChild>
                  <Button type="button" variant="outline" size="sm" disabled={!filtered.length}>
                    <Download size={14} />
                    导出
                  </Button>
                </Menu.Trigger>
                <Menu.Portal>
                  <Menu.Content className="row-popup" sideOffset={6}>
                    <Menu.Item
                      onSelect={() => {
                        const exportCols: Array<[string, (r: typeof filtered[number]) => string]> = [
                          ['访谈编号', (r) => r.number || ''],
                          ['姓名', (r) => r.studentName || ''],
                          ['学号', (r) => r.studentNumber || ''],
                          ['性别', (r) => r.gender || ''],
                          ['手机号码', (r) => r.phoneNumber || ''],
                          ['年级', (r) => r.college || ''],
                          ['学部', (r) => r.major || ''],
                          ['班级', (r) => r.className || ''],
                          ['班主任', (r) => r.counselor || ''],
                          ['访谈进度', (r) => r.statusLabel || ''],
                          ['确认状态', (r) => r.confirmStatusLabel || ''],
                          ['报到状态', (r) => r.reportStatusLabel || ''],
                          ['访谈结论', (r) => r.conclusion || ''],
                          ['关注等级', (r) => r.attentionLabel || ''],
                          ['教师评估', (r) => r.riskLabel || ''],
                          ['是否危机', (r) => r.crisisLabel || ''],
                          ['访谈日期', (r) => r.scheduledTime || ''],
                          ['访谈地址', (r) => r.address || ''],
                          ['访谈方式', (r) => r.ivWayLabel || ''],
                          ['访谈类型', (r) => r.ivTypeLabel || ''],
                          ['访谈人', (r) => r.interviewer || ''],
                          ['来源名称', (r) => r.sourceDetail || r.source || ''],
                          ['测评预警等级', (r) => r.assessmentLevel || ''],
                          ['访谈次数', (r) => String(r.interviewCount ?? '')],
                          ['通知次数', (r) => String(r.noticeCount ?? '')],
                          ['创建时间', (r) => r.interviewTime || r.createdAt || ''],
                        ];
                        const escapeCsv = (val: string) => `"${val.replace(/\s+/g, ' ').trim().replace(/"/g, '""')}"`;
                        const lines = [
                          exportCols.map(([h]) => escapeCsv(h)).join(','),
                          ...filtered.map((row) => exportCols.map(([, fn]) => escapeCsv(fn(row))).join(',')),
                        ];
                        const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `访谈名单-${stage || 'all'}-${new Date().toISOString().slice(0, 10)}.csv`;
                        document.body.appendChild(a);
                        a.click();
                        a.remove();
                        URL.revokeObjectURL(url);
                      }}
                    >
                      导出 csv 格式文件
                    </Menu.Item>
                    <Menu.Item
                      onSelect={() => {
                        const exportCols: Array<[string, (r: typeof filtered[number]) => string]> = [
                          ['访谈编号', (r) => r.number || ''],
                          ['姓名', (r) => r.studentName || ''],
                          ['学号', (r) => r.studentNumber || ''],
                          ['性别', (r) => r.gender || ''],
                          ['手机号码', (r) => r.phoneNumber || ''],
                          ['年级', (r) => r.college || ''],
                          ['学部', (r) => r.major || ''],
                          ['班级', (r) => r.className || ''],
                          ['班主任', (r) => r.counselor || ''],
                          ['访谈进度', (r) => r.statusLabel || ''],
                          ['确认状态', (r) => r.confirmStatusLabel || ''],
                          ['报到状态', (r) => r.reportStatusLabel || ''],
                          ['访谈结论', (r) => r.conclusion || ''],
                          ['关注等级', (r) => r.attentionLabel || ''],
                          ['教师评估', (r) => r.riskLabel || ''],
                          ['是否危机', (r) => r.crisisLabel || ''],
                          ['访谈日期', (r) => r.scheduledTime || ''],
                          ['访谈地址', (r) => r.address || ''],
                          ['访谈方式', (r) => r.ivWayLabel || ''],
                          ['访谈类型', (r) => r.ivTypeLabel || ''],
                          ['访谈人', (r) => r.interviewer || ''],
                          ['来源名称', (r) => r.sourceDetail || r.source || ''],
                          ['测评预警等级', (r) => r.assessmentLevel || ''],
                          ['访谈次数', (r) => String(r.interviewCount ?? '')],
                          ['通知次数', (r) => String(r.noticeCount ?? '')],
                          ['创建时间', (r) => r.interviewTime || r.createdAt || ''],
                        ];
                        const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
                        const html = `<html><head><meta charset="utf-8"></head><body><table><thead><tr>${exportCols.map(([h]) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${filtered.map((r) => '<tr>' + exportCols.map(([, fn]) => `<td>${esc(fn(r).replace(/\s+/g, ' ').trim())}</td>`).join('') + '</tr>').join('')}</tbody></table></body></html>`;
                        const blob = new Blob(['\uFEFF' + html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `访谈名单-${stage || 'all'}-${new Date().toISOString().slice(0, 10)}.xls`;
                        document.body.appendChild(a);
                        a.click();
                        a.remove();
                        URL.revokeObjectURL(url);
                      }}
                    >
                      导出 xls 格式文件
                    </Menu.Item>
                  </Menu.Content>
                </Menu.Portal>
              </Menu.Root>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!filtered.length}
                onClick={() => {
                  const printCols: Array<[string, (r: typeof filtered[number]) => string]> = [
                    ['访谈编号', (r) => r.number || ''],
                    ['姓名', (r) => r.studentName || ''],
                    ['学号', (r) => r.studentNumber || ''],
                    ['年级', (r) => r.college || ''],
                    ['班级', (r) => r.className || ''],
                    ['访谈进度', (r) => r.statusLabel || ''],
                    ['访谈结论', (r) => r.conclusion || ''],
                    ['教师评估', (r) => r.riskLabel || ''],
                    ['是否危机', (r) => r.crisisLabel || ''],
                    ['访谈日期', (r) => r.scheduledTime || ''],
                    ['访谈人', (r) => r.interviewer || ''],
                    ['测评预警等级', (r) => r.assessmentLevel || ''],
                  ];
                  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
                  const rowsHtml = filtered
                    .map(
                      (row) =>
                        '<tr>' +
                        printCols.map(([, fn]) => `<td>${esc(fn(row).replace(/\s+/g, ' ').trim())}</td>`).join('') +
                        '</tr>',
                    )
                    .join('');
                  const html = `<!doctype html><html><head><meta charset="utf-8"><title>访谈名单打印</title><style>body{font-family:-apple-system,"Noto Sans SC",sans-serif;padding:24px;color:#182133}h1{font-size:18px;margin:0 0 6px}p{font-size:12px;color:#667085;margin:0 0 16px}table{width:100%;border-collapse:collapse;font-size:11px}th,td{border:1px solid #d6deea;padding:6px 7px;text-align:left;vertical-align:top}th{background:#f5f7fb;font-weight:600;white-space:nowrap}@media print{body{padding:0}}</style></head><body><h1>访谈名单</h1><p>打印时间：${new Date().toLocaleString('zh-CN')} · 共 ${filtered.length} 条</p><table><thead><tr>${printCols.map(([h]) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rowsHtml}</tbody></table></body></html>`;
                  const iframe = document.createElement('iframe');
                  iframe.style.position = 'fixed';
                  iframe.style.right = '0';
                  iframe.style.bottom = '0';
                  iframe.style.width = '0';
                  iframe.style.height = '0';
                  iframe.style.border = '0';
                  iframe.setAttribute('aria-hidden', 'true');
                  document.body.appendChild(iframe);
                  const doc = iframe.contentDocument || iframe.contentWindow?.document;
                  if (doc) {
                    doc.open();
                    doc.write(html);
                    doc.close();
                    setTimeout(() => {
                      iframe.contentWindow?.focus();
                      iframe.contentWindow?.print();
                      setTimeout(() => iframe.remove(), 1000);
                    }, 100);
                  } else {
                    iframe.remove();
                  }
                }}
              >
                <Printer size={14} />
                打印
              </Button>
              <span>
                {filtered.length === rows.length
                  ? `已加载 ${rows.length} 条`
                  : `匹配 ${filtered.length} / ${groupRows.length} 条`}
              </span>
            </div>
            {activeFilters.length > 0 && (
              <div className="roster-filter-summary" aria-label="当前筛选条件">
                <span>已筛选 {activeFilters.length} 项</span>
                {activeFilters.map(([key, value]) => (
                  <button
                    type="button"
                    key={key}
                    aria-label={`移除筛选：${filterLabels[key]}`}
                    onClick={() => {
                      const nextDraft = { ...draftFilters, [key]: '' };
                      setFilters((current) => ({ ...current, [key]: '' }));
                      setDraftFilters(nextDraft);
                      ops.clear();
                      const next = new URLSearchParams(params);
                      next.delete('filter.' + key);
                      setParams(next);
                      setPage(1);
                    }}
                  >
                    {filterLabels[key]}：{value}
                    <X size={12} />
                  </button>
                ))}
              </div>
            )}
            {filtersOpen && (
              <section id="roster-advanced-filters" className="roster-advanced" aria-label="高级筛选">
                <div className="roster-advanced-grid">
                  {STAGE_FILTER_LAYOUTS[stageScope].map((definition) => {
                    if (definition.type === 'text') {
                      return (
                        <label className="roster-advanced-field" key={definition.key}>
                          <span>{definition.label}</span>
                          <Input
                            value={draftFilters[definition.key]}
                            placeholder={definition.placeholder}
                            onChange={(event) =>
                              updateDraftFilter(definition.key, event.target.value)
                            }
                          />
                        </label>
                      );
                    }
                    if (definition.type === 'dateRange') {
                      return (
                        <label
                          className="roster-advanced-field roster-advanced-date"
                          key="createdAtRange"
                        >
                          <span>{definition.label}</span>
                          <div>
                            <Input
                              type="date"
                              aria-label="加入时间起"
                              value={draftFilters.createdAtStart}
                              max={draftFilters.createdAtEnd || undefined}
                              onChange={(event) =>
                                updateDraftFilter('createdAtStart', event.target.value)
                              }
                            />
                            <i>至</i>
                            <Input
                              type="date"
                              aria-label="加入时间止"
                              value={draftFilters.createdAtEnd}
                              min={draftFilters.createdAtStart || undefined}
                              onChange={(event) =>
                                updateDraftFilter('createdAtEnd', event.target.value)
                              }
                            />
                          </div>
                        </label>
                      );
                    }
                    return (
                      <FilterSelect
                        key={definition.key}
                        label={definition.label}
                        value={draftFilters[definition.key]}
                        options={
                          filterChoices[definition.key as keyof typeof filterChoices] ?? []
                        }
                        onChange={(value) => updateDraftFilter(definition.key, value)}
                      />
                    );
                  })}
                </div>
                <div className="roster-advanced-actions">
                  <span>筛选基于已加载名单，共 {groupRows.length} 条</span>
                  <div>
                    <Button variant="outline" size="sm" onClick={resetFilters}>
                      <RotateCcw size={14} />
                      重置
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setFiltersOpen(false)}>
                      收起
                    </Button>
                    <Button size="sm" onClick={applyFilters}>
                      应用筛选
                    </Button>
                  </div>
                </div>
              </section>
            )}
            {ops.toolbar}
            <div className="roster-grid" ref={rosterGridRef}>
              <table style={{ width: '100%', minWidth: `${tableWidth}px` }}>
                <colgroup>
                  <col style={{ width: 42 }} />
                  {columnLayout.map(({ column }) => (
                    <col key={column.key} style={{ width: column.width }} />
                  ))}
                  <col style={{ width: 178 }} />
                </colgroup>
                <thead>
                  <tr>
                    <th className="pick-column" scope="col">
                      {ops.selectAll}
                    </th>
                    {columnLayout.map(({ column, isPinned, left }, index) => (
                      <th
                        key={column.key}
                        scope="col"
                        className={isPinned ? `pinned-column${index === lastPinnedIndex ? ' pinned-boundary' : ''}` : undefined}
                        style={isPinned ? { left } : undefined}
                      >
                        {column.label}
                      </th>
                    ))}
                    <th className="action-column" scope="col">
                      操作
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((r) => (
                    <tr key={r.id}>
                      <td className="pick-column">{ops.checkbox(r)}</td>
                      {columnLayout.map(({ column, isPinned, left }, index) => (
                        <td
                          key={column.key}
                          className={isPinned ? `pinned-column${index === lastPinnedIndex ? ' pinned-boundary' : ''}` : undefined}
                          style={isPinned ? { left } : undefined}
                          data-risk={column.key === 'riskLabel' ? r.riskLevel : undefined}
                        >
                          {renderRosterColumn(r, column.key, preview)}
                        </td>
                      ))}
                      <td className="action-column">
                        <div className="row-actions">
                          {ops.menu(r)}
                          {ops.canView(r) && (
                  <InterviewDetailButton row={r} canView canEdit={ops.canEdit(r)} />
                )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!filtered.length && (
              <p>
                {isError
                  ? '名单读取失败'
                  : isFetching
                    ? '正在加载…'
                    : unavailable(stage)
                      ? '名单未提供完整数据，请查看访谈记录'
                      : '没有匹配的访谈'}
              </p>
            )}
            <footer className="roster-pager">
              <div className="roster-pager-main">
                <Button
                  className="roster-page-arrow"
                  size="icon"
                  variant="ghost"
                  aria-label="上一页"
                  disabled={current === 1}
                  onClick={() => goToPage(current - 1)}
                >
                  <ChevronLeft size={16} />
                </Button>
                <div className="roster-page-links" aria-label="分页">
                  {pageItems(current, pages).map((item, index) =>
                    item === 'ellipsis' ? (
                      <span className="roster-page-ellipsis" key={`ellipsis-${index}`} aria-hidden="true">
                        …
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="roster-page-number"
                        aria-current={item === current ? 'page' : undefined}
                        onClick={() => goToPage(item)}
                        key={item}
                      >
                        {item}
                      </button>
                    ),
                  )}
                </div>
                <Button
                  className="roster-page-arrow"
                  size="icon"
                  variant="ghost"
                  aria-label="下一页"
                  disabled={current === pages}
                  onClick={() => goToPage(current + 1)}
                >
                  <ChevronRight size={16} />
                </Button>
                <span className="roster-page-jump">
                  到第
                  <Input
                    ref={jumpInputRef}
                    key={current}
                    className="roster-page-input"
                    type="text"
                    inputMode="numeric"
                    aria-label="跳转页码"
                    defaultValue={current}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') jumpToPage();
                    }}
                  />
                  页
                  <Button variant="outline" size="sm" className="roster-page-go" onClick={jumpToPage}>
                    确定
                  </Button>
                </span>
                <span className="roster-page-total">共 {filtered.length} 条</span>
                <select
                  className="roster-page-size"
                  aria-label="每页条数"
                  value={pageSize}
                  onChange={(event) => changePageSize(Number(event.target.value))}
                >
                  {PAGE_SIZE_OPTIONS.map((option) => (
                    <option value={option} key={option}>
                      {option} 条/页
                    </option>
                  ))}
                </select>
              </div>
            </footer>
          </div>
        </>
      )}
      </>
    </section>
  );
}
