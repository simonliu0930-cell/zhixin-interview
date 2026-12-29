export function InterviewLoadError({ retry }: { retry: () => unknown; error: unknown }) {
  return (
    <div role="alert">
      无法读取本地数据，请检查浏览器存储或重置演示数据。<button onClick={() => retry()}>重试</button>
    </div>
  );
}
