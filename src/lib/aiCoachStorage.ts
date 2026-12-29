/**
 * AI 助教本地缓存分桶：userId + schoolId + mode 三级隔离，
 * 避免账号、学校、工作台/谈心助教两种模式之间串草稿或串选中会话。
 * 存储不可用（隐私模式等）时静默降级为内存态，不影响对话。
 * 键名统一挂在沙盒前缀下，随「重置演示数据」一并清空。
 */
import { prefix } from '../sandbox/store.ts';

export type CoachMode = 'work' | 'talklab';

const PREFIX = prefix + 'aiCoach.v1';

/** 生成分桶键；身份缺失时返回空串，调用方据此跳过持久化。 */
export function coachBucketKey(
  userId: number,
  schoolId: number,
  mode: CoachMode,
  name: string,
): string {
  if (!userId || !schoolId) return '';
  return `${PREFIX}:${schoolId}:${userId}:${mode}:${name}`;
}

/** 读取分桶 JSON 值，解析失败视为无缓存。 */
export function readBucket<T>(key: string): T | null {
  if (!key) return null;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

/** 写入分桶 JSON 值；存储异常时忽略，不阻塞交互。 */
export function writeBucket(key: string, value: unknown): void {
  if (!key) return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 浏览器禁用存储时仅丢失缓存，不影响功能。
  }
}

/** 删除分桶值（如新建对话清空选中会话）。 */
export function removeBucket(key: string): void {
  if (!key) return;
  try {
    localStorage.removeItem(key);
  } catch {
    // 忽略存储异常。
  }
}