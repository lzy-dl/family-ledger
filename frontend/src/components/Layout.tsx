import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { ExitButton } from './ExitButton';

const NAV_ITEMS = [
  { to: '/', label: '主页' },
  { to: '/members', label: '家庭成员' },
  { to: '/income', label: '收入来源' },
  { to: '/expenses', label: '支出出处' },
];

function NavIcon({ name }: { name: string }) {
  if (name === 'home') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z" />
      </svg>
    );
  }
  if (name === 'members') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="9" cy="8" r="3.2" />
        <path d="M3.5 20c0-3.3 2.5-5.5 5.5-5.5s5.5 2.2 5.5 5.5" />
        <path d="M16 5.2a3 3 0 0 1 0 5.6M17.5 20c0-2.3-.8-4.1-2-5.2 3 0 5 2.2 5 5.2" />
      </svg>
    );
  }
  if (name === 'income') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 4v12" />
        <path d="m7 11 5 5 5-5" />
        <path d="M5 20h14" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 20V8" />
      <path d="m7 13 5-5 5 5" />
      <path d="M5 4h14" />
    </svg>
  );
}

function ThemeIcon({ theme }: { theme: 'light' | 'dark' }) {
  if (theme === 'dark') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="4.2" />
        <path d="M12 2v2.4M12 19.6V22M2 12h2.4M19.6 12H22M4.9 4.9l1.7 1.7M17.4 17.4l1.7 1.7M19.1 4.9l-1.7 1.7M6.6 17.4l-1.7 1.7" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z" />
    </svg>
  );
}

export function Layout({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = typeof localStorage === 'undefined' ? null : localStorage.getItem('fl-theme');
    return saved === 'dark' ? 'dark' : 'light';
  });
  const location = useLocation();

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('fl-theme', theme);
    } catch {
      // 隐私模式下写入可能失败，忽略即可
    }
  }, [theme]);

  const current =
    NAV_ITEMS.find((item) =>
      item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to),
    ) ?? NAV_ITEMS[0];

  const today = new Date();
  const dateText = `${today.getFullYear()}年${today.getMonth() + 1}月${today.getDate()}日 · ${new Intl.DateTimeFormat(
    'zh-CN',
    { weekday: 'long' },
  ).format(today)}`;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            ￥
          </span>
          <div>
            <p className="brand-name">家庭账本</p>
            <p className="brand-sub">Family Ledger</p>
          </div>
        </div>

        <nav className="nav" aria-label="主导航">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
            >
              <span className="nav-icon">
                <NavIcon
                  name={
                    item.to === '/'
                      ? 'home'
                      : item.to === '/members'
                        ? 'members'
                        : item.to === '/income'
                          ? 'income'
                          : 'expenses'
                  }
                />
              </span>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-foot">
          <p>数据保存在本机</p>
          <p className="sidebar-foot-path">data/ledger.json</p>
        </div>
      </aside>

      <main className="main">
        <div className="topbar">
          <div>
            <p className="eyebrow">家庭账本</p>
            <h1>{current.label}</h1>
          </div>
          <div className="topbar-actions">
            <span className="today">{dateText}</span>
            <ExitButton />
            <button
              type="button"
              className="icon-btn theme-toggle"
              aria-label={theme === 'light' ? '切换深色模式' : '切换浅色模式'}
              title={theme === 'light' ? '切换深色模式' : '切换浅色模式'}
              onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
            >
              <ThemeIcon theme={theme} />
            </button>
          </div>
        </div>
        <div className="content">{children}</div>
      </main>
    </div>
  );
}
