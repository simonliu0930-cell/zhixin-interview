import type { InterviewListItem } from '../types/interview';
import type { AccountIdentity } from './accountContext';

/** 管理员沿用旧系统规则：超级管理员或管理员角色查看全部任务。 */
export function isAdminAccount(account: Pick<AccountIdentity, 'isSuper' | 'userType'>) {
  return Number(account.isSuper) === 1 || Number(account.userType) === 1;
}

/**
 * 工作台只展示当前访谈人的待办；管理员保留全部。
 * 历史数据中访谈人为空时，按旧列表接口规则归属于添加人。
 */
export function filterDashboardRows(rows: InterviewListItem[], account: AccountIdentity) {
  if (!account.loaded) return [];
  if (isAdminAccount(account)) return rows;
  const accountId = Number(account.accountId);
  if (!Number.isFinite(accountId) || accountId <= 0) return [];
  return rows.filter((row) => {
    const interviewerId = Number(row.raw.interviewer_id ?? 0);
    const ownerId = Number(row.raw.add_id ?? row.raw.iv_add_id ?? 0);
    return interviewerId === accountId || (interviewerId === 0 && ownerId === accountId);
  });
}
