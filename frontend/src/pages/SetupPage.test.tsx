import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SetupPage } from './SetupPage';

const setup = vi.fn();

vi.mock('../components/AuthProvider', () => ({
  useAuth: () => ({
    status: { initialized: true, mustSetCredentials: true, authenticated: true },
    bootError: '',
    refresh: vi.fn(),
    login: vi.fn(),
    setup,
  }),
}));

function renderSetup() {
  return render(
    <MemoryRouter>
      <SetupPage />
    </MemoryRouter>,
  );
}

describe('SetupPage', () => {
  beforeEach(() => {
    setup.mockReset();
  });

  it('校验用户名长度与两次密码一致', () => {
    renderSetup();

    fireEvent.change(screen.getByLabelText('用户名'), { target: { value: 'A' } });
    fireEvent.change(screen.getByLabelText('新密码'), { target: { value: 'password-123' } });
    fireEvent.change(screen.getByLabelText('确认新密码'), { target: { value: 'password-123' } });
    fireEvent.click(screen.getByRole('button', { name: '确认' }));

    expect(screen.getByRole('alert')).toHaveTextContent('用户名需为 2–20 个字符');
    expect(setup).not.toHaveBeenCalled();
  });

  it('两次密码不一致时提示', () => {
    renderSetup();

    fireEvent.change(screen.getByLabelText('用户名'), { target: { value: '成员A' } });
    fireEvent.change(screen.getByLabelText('新密码'), { target: { value: 'password-123' } });
    fireEvent.change(screen.getByLabelText('确认新密码'), { target: { value: 'password-456' } });
    fireEvent.click(screen.getByRole('button', { name: '确认' }));

    expect(screen.getByRole('alert')).toHaveTextContent('两次输入的密码不一致');
    expect(setup).not.toHaveBeenCalled();
  });

  it('提交成功后调用设置接口', async () => {
    setup.mockResolvedValue(undefined);
    renderSetup();

    fireEvent.change(screen.getByLabelText('用户名'), { target: { value: '成员A' } });
    fireEvent.change(screen.getByLabelText('新密码'), { target: { value: 'password-123' } });
    fireEvent.change(screen.getByLabelText('确认新密码'), { target: { value: 'password-123' } });
    fireEvent.click(screen.getByRole('button', { name: '确认' }));

    await waitFor(() => {
      expect(setup).toHaveBeenCalledWith('成员A', 'password-123');
    });
  });
});
