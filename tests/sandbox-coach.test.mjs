import test from 'node:test';
import assert from 'node:assert/strict';

/** Node 环境最小浏览器桩：localStorage / window 定时器 / Blob URL。 */
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};
globalThis.window = {
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (id) => clearTimeout(id),
  setInterval: (fn, ms) => setInterval(fn, ms),
  clearInterval: (id) => clearInterval(id),
};
globalThis.URL.createObjectURL = () => 'blob:sandbox-test';

const { coachBucketKey, readBucket, writeBucket, removeBucket } = await import('../src/lib/aiCoachStorage.ts');
const { fetchWorkIdentity, streamWorkChat, fetchWorkTalks, fetchWorkTalkDetail, renderSandboxMarkdown } = await import('../src/lib/aiWorkApi.ts');
const { prefix } = await import('../src/sandbox/store.ts');

test('助教分桶键按账号+学校+模式隔离，且挂在沙盒重置前缀下', () => {
  const work = coachBucketKey(1, 1, 'work', 'draft');
  const talk = coachBucketKey(1, 1, 'talklab', 'draft');
  const otherSchool = coachBucketKey(1, 2, 'work', 'draft');
  const otherUser = coachBucketKey(2, 1, 'work', 'draft');
  assert.notEqual(work, talk);
  assert.notEqual(work, otherSchool);
  assert.notEqual(work, otherUser);
  assert.ok(work.startsWith(prefix));
  assert.equal(coachBucketKey(0, 1, 'work', 'draft'), '');
});

test('分桶读写删往返一致，解析失败视为无缓存', () => {
  const key = coachBucketKey(1, 1, 'work', 'draft');
  writeBucket(key, '你好');
  assert.equal(readBucket(key), '你好');
  localStorage.setItem(key, '{broken');
  assert.equal(readBucket(key), null);
  removeBucket(key);
  assert.equal(readBucket(key), null);
});

test('沙盒 Markdown 渲染先转义再变换，不注入不可信 HTML', () => {
  const html = renderSandboxMarkdown('<img src=x onerror=alert(1)>\n**重点**\n- 第一条');
  assert.ok(!html.includes('<img'));
  assert.ok(html.includes('&lt;img'));
  assert.ok(html.includes('<strong>重点</strong>'));
  assert.ok(html.includes('<li>第一条</li>'));
});

test('工作台沙盒流式回答生成会话并可回读历史', async () => {
  const identity = await fetchWorkIdentity();
  assert.equal(identity.userId, 1);
  const deltas = [];
  const result = await streamWorkChat({
    identity,
    talkId: 0,
    question: '帮我统计本月的咨询量、测评完成情况和危机干预数据',
    signal: new AbortController().signal,
    callbacks: { onDelta: (d) => deltas.push(d) },
  });
  assert.equal(result.aborted, false);
  assert.ok(result.talkId > 0);
  assert.ok(result.content.includes('沙盒'));
  assert.equal(deltas.join(''), result.content);
  const talks = await fetchWorkTalks(1, 30);
  assert.equal(talks.count, 1);
  const detail = await fetchWorkTalkDetail(result.talkId);
  assert.equal(detail.length, 2);
  assert.equal(detail[0].role, 'user');
  assert.equal(detail[1].role, 'assistant');
});

test('停止生成中止沙盒流并标记 aborted', async () => {
  const identity = await fetchWorkIdentity();
  const controller = new AbortController();
  const promise = streamWorkChat({
    identity,
    talkId: 0,
    question: '基于专业知识库，学生考试焦虑严重时有哪些干预建议？',
    signal: controller.signal,
  });
  setTimeout(() => controller.abort(), 350);
  const result = await promise;
  assert.equal(result.aborted, true);
});