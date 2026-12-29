import test from 'node:test';
import assert from 'node:assert/strict';
import { getRosterStageConfig, getRosterStageScope, orderPinnedColumns } from '../src/lib/rosterColumns.ts';
import {
  canAddInterviewRecord,
  canEditInterviewRecord,
  canSendInterviewNotice,
  recordActionLabel,
} from '../src/lib/interviewActions.ts';
test('新增置顶列始终排在原始固定列之后', () => {
  assert.deepEqual(
    orderPinnedColumns(['className', 'number', 'compactStudent', 'studentName', 'enrollmentYear']),
    ['compactStudent', 'className', 'number', 'studentName', 'enrollmentYear'],
  );
});

test('线上已确认记录无报到状态也允许新增访谈记录，离线未报到仍阻断', () => {
  assert.equal(
    canAddInterviewRecord({
      hasRecord: false,
      raw: { confirm_status: 3, report_status: 1, iv_way: 1, status: 2 },
    }),
    true,
  );
  assert.equal(
    canAddInterviewRecord({
      hasRecord: false,
      raw: { confirm_status: 3, report_status: 1, iv_way: 2, status: 2 },
    }),
    false,
  );
  assert.equal(
    canAddInterviewRecord({
      hasRecord: false,
      raw: { confirm_status: 3, report_status: 2, iv_way: 2, status: 2 },
    }),
    true,
  );
});
test('已有记录走编辑入口，不再重复新增', () => {
  const row = {
    hasRecord: true,
    raw: { confirm_status: 3, report_status: 2, iv_way: 1, status: 2, is_renewal: 1 },
  };
  assert.equal(canAddInterviewRecord(row), false);
  assert.equal(canEditInterviewRecord(row), true);
});

test('待补记录允许补充记录并使用补充记录文案', () => {
  const row = {
    hasRecord: false,
    raw: { confirm_status: 3, report_status: 2, iv_way: 2, status: 1, record_status: 1 },
  };
  assert.equal(canAddInterviewRecord(row), true);
  assert.equal(recordActionLabel('addiv', row), '补充记录');
});

test('发送通知只允许未确认且未达到通知上限的记录，不因列表未返回手机号而误屏蔽', () => {
  assert.equal(
    canSendInterviewNotice({
      hasRecord: false,
      raw: { confirm_status: 1 },
      noticeCount: 0,
      phoneNumber: '—',
    }),
    true,
  );
  assert.equal(
    canSendInterviewNotice({
      hasRecord: true,
      raw: { confirm_status: 3 },
      noticeCount: 0,
      phoneNumber: '—',
    }),
    false,
  );
  assert.equal(
    canSendInterviewNotice({
      hasRecord: false,
      raw: { confirm_status: 1 },
      noticeCount: 3,
      phoneNumber: '—',
    }),
    false,
  );
  assert.equal(
    canSendInterviewNotice({
      hasRecord: false,
      raw: { confirm_status: 1 },
      noticeCount: 0,
      phoneNumber: '-',
    }),
    true,
  );
});

test('访谈名单按旧版三张表拆分阶段列配置', () => {
  assert.equal(getRosterStageScope('confirm'), 'confirm');
  assert.equal(getRosterStageScope('declined'), 'confirm');
  assert.equal(getRosterStageScope('report'), 'report');
  assert.equal(getRosterStageScope('interview'), 'interview');
  assert.equal(getRosterStageScope('record'), 'interview');
  assert.equal(getRosterStageScope('done'), 'interview');

  const confirmKeys = getRosterStageConfig('confirm').columns.map((column) => column.key);
  const reportKeys = getRosterStageConfig('report').columns.map((column) => column.key);
  const interviewKeys = getRosterStageConfig('interview').columns.map((column) => column.key);

  assert.equal(confirmKeys.includes('noticeCount'), true);
  assert.equal(confirmKeys.includes('confirmStatusLabel'), true);
  assert.equal(confirmKeys.includes('conclusion'), false);

  assert.equal(reportKeys.includes('reportStatusLabel'), true);
  assert.equal(reportKeys.includes('conclusion'), false);
  assert.equal(reportKeys.includes('recordStatusLabel'), false);
  assert.equal(reportKeys.includes('confirmStatusLabel'), false);
  assert.equal(reportKeys.includes('noticeCount'), false);

  assert.equal(interviewKeys.includes('phoneNumber'), true);
  assert.equal(interviewKeys.includes('conclusion'), true);
  assert.equal(interviewKeys.includes('recordStatusLabel'), true);
  assert.equal(interviewKeys.includes('crisisLabel'), true);
});

test('工作台按当前访谈范围展示：管理员看全部，普通账号仅看本人任务', async () => {
  const { filterDashboardRows, isAdminAccount } = await import('../src/lib/dashboardScope.ts');
  const rows = [
    { id: 1, raw: { interviewer_id: 42, add_id: 7 } },
    { id: 2, raw: { interviewer_id: 0, add_id: 42 } },
    { id: 3, raw: { interviewer_id: 0, add_id: 9 } },
    { id: 4, raw: { interviewer_id: 99, add_id: 42 } },
  ];
  const teacher = {
    name: '普通老师',
    role: '普通老师',
    schoolName: '测试大学',
    accountId: 42,
    isSuper: 2,
    userType: 3,
    loaded: true,
  };
  const admin = { ...teacher, accountId: 1, isSuper: 1, userType: 1 };

  assert.equal(isAdminAccount(admin), true);
  assert.deepEqual(
    filterDashboardRows(rows, admin).map((row) => row.id),
    [1, 2, 3, 4],
  );
  assert.deepEqual(
    filterDashboardRows(rows, teacher).map((row) => row.id),
    [1, 2],
  );
  assert.deepEqual(filterDashboardRows(rows, { ...teacher, loaded: false }), []);
});
import { seed, project, transition, book } from '../src/sandbox/store.ts';
test('隐私展示不改写学生档案', () => {
  const rows = seed();
  assert.equal(new Set(rows.map((r) => r.studentNumber)).size, 24);
  const masked = project(rows[0], true);
  assert.equal(masked.studentNumber, '******');
  assert.equal(masked.studentName, '******');
  assert.notEqual(rows[0].studentName, masked.studentName);
});
test('预约与原档案分离，可确认报到并跟进', () => {
  const items = seed(),
    original = items[0];
  book(items, original.studentId, '2027-01-01 12:00', '回访');
  const row = items[0];
  assert.equal(row.stage, 'confirm');
  transition(row, 'report');
  assert.equal(row.raw.confirm_status, 3);
  transition(row, 'interview');
  assert.ok(canAddInterviewRecord(row));
  transition(row, 'risk', 'orange');
  assert.ok(row.hasRecord);
  assert.equal(original.hasRecord, false);
});
