import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../lib/api';
import { ExitButton } from './ExitButton';
import { ToastProvider } from './ui';

vi.mock('../lib/api', () => ({
  api: {
    exitApp: vi.fn(),
  },
}));

let closeSpy: ReturnType<typeof vi.spyOn>;

function renderButton() {
  return render(
    <ToastProvider>
      <ExitButton />
    </ToastProvider>,
  );
}

describe('ExitButton', () => {
  beforeEach(() => {
    closeSpy = vi.spyOn(window, 'close').mockImplementation(() => undefined);
    vi.mocked(api.exitApp).mockReset();
    vi.mocked(api.exitApp).mockResolvedValue({ status: 'shutting_down' });
  });

  afterEach(() => {
    closeSpy.mockRestore();
  });

  it('取消时不调用退出接口', () => {
    renderButton();

    fireEvent.click(screen.getByRole('button', { name: '退出程序' }));
    expect(screen.getByRole('dialog', { name: '退出程序' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '取消' }));
    expect(api.exitApp).not.toHaveBeenCalled();
  });

  it('确认后先尝试关闭窗口，再调用退出接口并显示停止提示', async () => {
    renderButton();

    fireEvent.click(screen.getByRole('button', { name: '退出程序' }));
    fireEvent.click(screen.getByRole('button', { name: '退出' }));

    expect(closeSpy).toHaveBeenCalled();
    await waitFor(() => expect(api.exitApp).toHaveBeenCalledTimes(1));
    expect(await screen.findByText('服务已停止', undefined, { timeout: 2000 })).toBeInTheDocument();
  });

  it('退出接口失败时提示错误且不显示停止页', async () => {
    vi.mocked(api.exitApp).mockRejectedValue(new Error('服务未启动'));
    renderButton();

    fireEvent.click(screen.getByRole('button', { name: '退出程序' }));
    fireEvent.click(screen.getByRole('button', { name: '退出' }));

    expect(await screen.findByText('服务未启动', undefined, { timeout: 2000 })).toBeInTheDocument();
    expect(screen.queryByText('服务已停止')).not.toBeInTheDocument();
  });
});
