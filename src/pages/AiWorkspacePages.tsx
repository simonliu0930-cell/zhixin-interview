import { useState } from 'react';
import { load, save } from '../sandbox/store';
import { Button } from '../components/ui/button';

export function AiInterviewAssistantPage() {
  const [history, set] = useState(() => load<string[][]>('coach', []));
  return (
    <form
      className="local-form"
      onSubmit={(e) => {
        e.preventDefault();
        const q = String(new FormData(e.currentTarget).get('q')).trim();
        if (!q) return;
        const answer = /考|成绩|学习/.test(q)
          ? '先了解对方如何看待这次成绩。可以问：“哪些努力是你希望被看见的？”'
          : /同伴|同学|朋友/.test(q)
            ? '从具体情境入手：“最近一次你想加入大家时，发生了什么？”'
            : /家长|父母/.test(q)
              ? '可以问：“如果可以有一次不受打断的谈话，你最希望家人听到什么？”'
              : '用开放式问题开始：“今天你最想聊的一件事是什么？”留出停顿，再用自己的话复述。';
        const next = [...history, [q, answer]];
        save('coach', next);
        set(next);
        e.currentTarget.reset();
      }}
    >
      <h2>AI 助教 · 本地模拟</h2>
      <p>试试询问如何聊考试压力、同伴关系或亲子沟通。请勿输入真实资料。</p>
      {history.map(([q, a], i) => (
        <div key={i}>
          <p>{q}</p>
          <aside>{a}</aside>
        </div>
      ))}
      <input name="q" placeholder="如何和学生聊考试压力？" required />
      <Button>发送</Button>
    </form>
  );
}
