import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LoginPage } from './LoginPage';

const login = vi.fn();
const refresh = vi.fn();
const setup = vi.fn();
let status: { initialized: boolean; mustSetCredentials: boolean; authenticated: boolean };

vi.mock('../components/AuthProvider', () => ({
  useAuth: () => ({ status, bootError: '', refresh, login, setup }),
}));

vi.mock('../components/ExitButton', () => ({
  ExitButton: () => <button type="button">退出</button>,
}));

function renderLogin() {
  return render(
    <MemoryRouter>
      <LoginPage />
    </MemoryRouter>,
  );
}

describe('LoginPage', () => {
  beforeEach(() => {
    login.mockReset();
    refresh.mockReset();
  });

  it('首次登录只校验初始密码，用户名栏禁用', () => {
    status = { initialized: false, mustSetCredentials: true, authenticated: false };
    renderLogin();

    expect(screen.getByText('登录')).toBeInTheDocument();
    expect(screen.getByText(/首次登录只需输入一次性初始密码/)).toBeInTheDocument();
    expect(screen.getByLabelText('用户名')).toBeDisabled();
    expect(screen.getByRole('button', { name: '确认' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '退出' })).toBeInTheDocument();
  });

  it('已初始化后需要用户名，且显示错误提示', async () => {
    status = { initialized: true, mustSetCredentials: false, authenticated: false };
    login.mockRejectedValue(new Error('用户名或密码错误'));
    renderLogin();

    fireEvent.change(screen.getByLabelText('用户名'), { target: { value: '成员A' } });
    fireEvent.change(screen.getByLabelText('密码'), { target: { value: 'wrong-pass' } });
    fireEvent.click(screen.getByRole('button', { name: '确认' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('用户名或密码错误');
    expect(login).toHaveBeenCalledWith('成员A', 'wrong-pass');
  });

  it('登录成功且需要设置账号时进入设置页', async () => {
    status = { initialized: false, mustSetCredentials: true, authenticated: false };
    login.mockResolvedValue(true);
    renderLogin();

    fireEvent.change(screen.getByLabelText('密码'), { target: { value: 'init-pass-123' } });
    fireEvent.click(screen.getByRole('button', { name: '确认' }));

    await waitFor(() => {
      expect(login).toHaveBeenCalledWith('', 'init-pass-123');
    });
  });
});
