import { useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../components/AuthProvider';
import { ExitButton } from '../components/ExitButton';

export function LoginPage() {
  const { status, bootError, refresh, login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!status) {
    return (
      <div className="auth-screen">
        <div className="auth-card">
          <p className="auth-brand">家庭账本</p>
          <p>{bootError || '正在连接本机服务…'}</p>
          {bootError ? (
            <button type="button" className="btn btn-secondary" onClick={() => void refresh()}>
              重试
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  const bootstrap = !status.initialized;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!password) {
      setError('请输入密码');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const mustSet = await login(username, password);
      navigate(mustSet ? '/setup' : '/', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : '登录失败');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-screen">
      <form className="auth-card" aria-label="登录" onSubmit={submit}>
        <p className="auth-brand">家庭账本 · Family Ledger</p>
        <h1>登录</h1>
        {bootstrap ? (
          <p className="muted">首次登录只需输入一次性初始密码，登录后立即设置账号。</p>
        ) : null}

        <label className="field">
          <span>用户名</span>
          <input
            value={username}
            disabled={bootstrap}
            autoComplete="username"
            placeholder={bootstrap ? '首次登录无需用户名' : '请输入用户名'}
            onChange={(event) => setUsername(event.target.value)}
          />
        </label>

        <label className="field">
          <span>密码</span>
          <input
            type="password"
            value={password}
            autoComplete="current-password"
            autoFocus
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>

        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}

        <div className="auth-actions">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? '登录中…' : '确认'}
          </button>
          <ExitButton variant="text" />
        </div>
      </form>
    </div>
  );
}
