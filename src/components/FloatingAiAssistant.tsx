import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import aiRobot from '../assets/ai-robot.png';

const ROBOT_SIZE = 56;

/** 悬浮 AI 助手入口（沙盒）：可纵向拖拽的小机器人，点击跳转站内全屏 AI 工作台，零真实 /aichat 依赖。 */
export function FloatingAiAssistant() {
  const navigate = useNavigate();
  const [top, setTop] = useState<number | null>(null);
  const dragState = useRef<{ startY: number; startTop: number; moved: boolean } | null>(null);

  useEffect(() => {
    if (top === null) return;
    const clampTop = () => {
      setTop((current) =>
        current === null ? null : Math.max(12, Math.min(current, window.innerHeight - ROBOT_SIZE - 12)),
      );
    };
    window.addEventListener('resize', clampTop);
    return () => window.removeEventListener('resize', clampTop);
  }, [top]);

  /** 记录拖拽起点，移动超过阈值时不触发跳转。 */
  function startDrag(event: ReactPointerEvent<HTMLButtonElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    dragState.current = { startY: event.clientY, startTop: rect.top, moved: false };
    setTop(rect.top);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  /** 仅允许纵向拖拽，并始终限制在可视区域内。 */
  function moveRobot(event: ReactPointerEvent<HTMLButtonElement>) {
    const state = dragState.current;
    if (!state) return;
    if (event.buttons === 0) {
      dragState.current = null;
      return;
    }
    const nextTop = state.startTop + event.clientY - state.startY;
    if (Math.abs(event.clientY - state.startY) > 5) state.moved = true;
    setTop(Math.max(12, Math.min(nextTop, window.innerHeight - ROBOT_SIZE - 12)));
  }

  /** 结束拖拽并保留 moved 标记，供紧随其后的 click 判断。 */
  function endDrag(event: ReactPointerEvent<HTMLButtonElement>) {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  /** 拖拽结束后的点击不跳转，普通点击才打开站内 AI 工作台。 */
  function openAssistant() {
    if (dragState.current?.moved) {
      dragState.current.moved = false;
      return;
    }
    dragState.current = null;
    navigate('/ai-workbench');
  }

  return (
    <button
      type="button"
      className="fixed right-1 bottom-[74px] z-40 size-14 touch-none select-none rounded-full outline-none transition-transform hover:-translate-y-1 focus-visible:ring-4 focus-visible:ring-primary/25 md:bottom-3"
      style={top === null ? undefined : { top, bottom: 'auto' }}
      onPointerDown={startDrag}
      onPointerMove={moveRobot}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onClick={openAssistant}
      aria-label="打开 AI 助手"
      title="AI 助手"
    >
      <img
        className="size-full drop-shadow-[0_12px_18px_rgba(107,147,245,0.3)]"
        src={aiRobot}
        alt=""
        draggable={false}
      />
    </button>
  );
}