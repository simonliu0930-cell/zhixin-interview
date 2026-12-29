import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export type ToastKind = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  message: string;
  kind: ToastKind;
}

type Listener = (item: ToastItem) => void;

const listeners = new Set<Listener>();
let nextId = 1;

/** 触发全站统一轻提示 Toast。 */
export function showToast(message: string, kind: ToastKind = 'success') {
  const item: ToastItem = { id: nextId++, message, kind };
  listeners.forEach((fn) => fn(item));
}

if (typeof window !== 'undefined') {
  (window as unknown as { __zhixinShowToast?: typeof showToast }).__zhixinShowToast = showToast;
}

/** 挂载在应用根部的 Toast 容器，浅蓝白现代轻质感。 */
export function ToastHost() {
  const [items, setItems] = useState<ToastItem[]>([]);
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onToast: Listener = (item) => {
      setItems((prev) => [...prev.slice(-3), item]);
      window.setTimeout(() => {
        setItems((prev) => prev.filter((t) => t.id !== item.id));
      }, 2800);
    };
    listeners.add(onToast);
    return () => {
      listeners.delete(onToast);
    };
  }, []);

  useEffect(() => {
    const el = hostRef.current as (HTMLDivElement & { showPopover?: () => void; hidePopover?: () => void }) | null;
    if (!el) return;
    if (items.length > 0) {
      try {
        // 借助 Popover Top Layer，确保 Toast 始终浮在原生 <dialog> 弹窗之上。
        el.hidePopover?.();
        el.showPopover?.();
      } catch {
        // 不支持 popover 的环境回退至 z-index 展示。
      }
    } else {
      try {
        el.hidePopover?.();
      } catch {
        // ignore
      }
    }
  }, [items.length]);

  if (!items.length) return null;

  return (
    <div ref={hostRef} popover="manual" className="zhixin-toast-host" aria-live="polite" aria-atomic="true">
      {items.map((item) => {
        const Icon = item.kind === 'success' ? CheckCircle2 : item.kind === 'error' ? AlertCircle : Info;
        return (
          <div key={item.id} className={`zhixin-toast zhixin-toast-${item.kind}`} role="status">
            <Icon size={16} strokeWidth={2} aria-hidden="true" />
            <span className="zhixin-toast-text">{item.message}</span>
            <button
              type="button"
              className="zhixin-toast-close"
              aria-label="关闭提示"
              onClick={() => setItems((prev) => prev.filter((t) => t.id !== item.id))}
            >
              <X size={13} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
