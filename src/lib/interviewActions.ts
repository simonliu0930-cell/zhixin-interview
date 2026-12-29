/** 访谈记录相关入口的纯规则，供权限判定与回归测试共用。 */
export type InterviewActionRow = {
  hasRecord: boolean;
  raw: Record<string, unknown>;
  noticeCount?: number | null;
  phoneNumber?: string;
};

/** 已结束但尚未填写记录，需要在“待补记录”任务中补充记录。 */
export function isRecordMakeup(row: InterviewActionRow) {
  return !row.hasRecord && Number(row.raw.status) === 1;
}

/** 已确认且满足访谈前置条件的记录可新增访谈记录，线上访谈无需报到。 */
export function canAddInterviewRecord(row: InterviewActionRow) {
  if (row.hasRecord) return false;
  // 已结束但未填写的记录仍允许补录，用于修复“待补记录”任务中的缺口。
  if (isRecordMakeup(row)) return true;
  return (
    Number(row.raw.confirm_status) === 3 &&
    Number(row.raw.status) !== 1 &&
    (Number(row.raw.report_status) === 2 || Number(row.raw.iv_way) === 1)
  );
}

/** 已有记录且未结束的续访记录可编辑访谈记录。 */
export function canEditInterviewRecord(row: InterviewActionRow) {
  return (
    row.hasRecord &&
    Number(row.raw.status) !== 1 &&
    [1, 2].includes(Number(row.raw.is_renewal))
  );
}

/** 待补记录使用“补充记录”文案，普通新增仍为“访谈记录”。 */
export function recordActionLabel(action: 'addiv' | 'editiv', row: InterviewActionRow) {
  if (action === 'addiv') return isRecordMakeup(row) ? '补充记录' : '访谈记录';
  return '编辑记录';
}

/** 发送通知只针对未确认且未达到通知上限的记录；手机号由后端按业务数据校验。 */
export function canSendInterviewNotice(row: InterviewActionRow) {
  if (Number(row.raw.confirm_status) !== 1) return false;
  return Number(row.noticeCount ?? 0) < 3;
}
