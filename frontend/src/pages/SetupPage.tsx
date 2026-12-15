import { useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../components/AuthProvider';

export function SetupPage() {
  const { setup } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (username.trim().length < 2 || username.trim().length > 20) {
      setError('用户名需为 2–20 个字符');
      return;
    }
    if (password.length < 8) {
      setError('密码至少 8 位');
      return;
    }
    if (password !== confirm) {
      setError('两次输入的密码不一致');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await setup(username.trim(), password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : '设置失败');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-screen">
      <form className="auth-card" aria-label="设置账号" onSubmit={submit}>
        <p className="auth-brand">家庭账本 · Family Ledger</p>
        <h1>设置账号</h1>
        <p className="muted">初始密码只用于这一次登录；设置完成后立即作废，之后请用下面的用户名和密码登录。</p>

        <label className="field">
          <span>用户名</span>
          <input
            value={username}
            autoComplete="username"
            placeholder="2–20 个字符"
            onChange={(event) => setUsername(event.target.value)}
          />
        </label>

        <label className="field">
          <span>新密码</span>
          <input
            type="password"
            value={password}
            autoComplete="new-password"
            placeholder="至少 8 位，且不能与初始密码相同"
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>

        <label className="field">
          <span>确认新密码</span>
          <input
            type="password"
            value={confirm}
            autoComplete="new-password"
            onChange={(event) => setConfirm(event.target.value)}
          />
        </label>

        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}

        <div className="auth-actions">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? '保存中…' : '确认'}
          </button>
        </div>
      </form>
    </div>
  );
}
