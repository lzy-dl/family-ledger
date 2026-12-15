import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';
import { ConfirmDialog, useToast } from './ui';

/** 停止本机后端并尝试关闭当前页面；浏览器禁止 close 时显示手动关闭提示。 */
export function ExitButton({ variant = 'icon' }: { variant?: 'icon' | 'text' } = {}) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [stopped, setStopped] = useState(false);
  const timerRef = useRef<number | null>(null);
  const toast = useToast();

  useEffect(
    () => () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    },
    [],
  );

  const closeWindow = () => {
    try {
      window.close();
    } catch {
      // 浏览器可能禁止脚本关闭非脚本打开的窗口
    }
  };

  const confirm = async () => {
    setBusy(true);
    // Edge --app 窗口允许脚本关闭：先关窗口，启动器检测到窗口退出后再停后端。
    // 普通浏览器会拦截 close，600ms 后页面仍在，再调用接口兜底。
    closeWindow();
    timerRef.current = window.setTimeout(async () => {
      try {
        await api.exitApp();
        setStopped(true);
      } catch (err) {
        toast(err instanceof Error ? err.message : '退出失败', 'error');
      } finally {
        setBusy(false);
        setConfirmOpen(false);
      }
    }, 600);
  };

  return (
    <>
      {variant === 'icon' ? (
        <button
          type="button"
          className="icon-btn exit-toggle"
          aria-label="退出程序"
          title="退出程序"
          onClick={() => setConfirmOpen(true)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 3v9" />
            <path d="M6.3 6.3a8 8 0 1 0 11.4 0" />
          </svg>
        </button>
      ) : (
        <button type="button" className="btn btn-secondary" onClick={() => setConfirmOpen(true)}>
          退出
        </button>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title="退出程序"
        message="退出后将停止本机后端服务，并尝试关闭当前页面。确定退出？"
        confirmText="退出"
        busy={busy}
        onConfirm={confirm}
        onCancel={() => setConfirmOpen(false)}
      />

      {stopped ? (
        <div className="exit-overlay" role="alert">
          <div className="exit-card">
            <h2>服务已停止</h2>
            <p>如果浏览器没有自动关闭，请手动关闭此页面。</p>
            <button type="button" className="btn btn-secondary" onClick={closeWindow}>
              关闭页面
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
