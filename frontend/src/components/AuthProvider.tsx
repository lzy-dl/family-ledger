import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { api } from '../lib/api';
import { UNAUTHORIZED_EVENT, loadToken, saveToken } from '../lib/auth';
import type { AuthStatus } from '../types';

interface AuthContextValue {
  status: AuthStatus | null;
  bootError: string;
  refresh: () => Promise<void>;
  login: (username: string, password: string) => Promise<boolean>;
  setup: (username: string, newPassword: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus | null>(null);
  const [bootError, setBootError] = useState('');

  const refresh = useCallback(async () => {
    try {
      const next = await api.authStatus();
      setStatus(next);
      setBootError('');
    } catch (err) {
      setBootError(err instanceof Error ? err.message : '无法连接后端服务');
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const handler = () => {
      void refresh();
    };
    window.addEventListener(UNAUTHORIZED_EVENT, handler);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, handler);
  }, [refresh]);

  const login = useCallback(
    async (username: string, password: string) => {
      const result = await api.login(username, password);
      saveToken(result.token);
      await refresh();
      return result.mustSetCredentials;
    },
    [refresh],
  );

  const setup = useCallback(
    async (username: string, newPassword: string) => {
      await api.setup(username, newPassword);
      await refresh();
    },
    [refresh],
  );

  const value = useMemo(
    () => ({ status, bootError, refresh, login, setup }),
    [status, bootError, refresh, login, setup],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth 必须在 AuthProvider 内使用');
  }
  return context;
}

export function hasToken(): boolean {
  return loadToken() !== null;
}
