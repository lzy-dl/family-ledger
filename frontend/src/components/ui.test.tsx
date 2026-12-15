import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  ConfirmDialog,
  EmptyState,
  Modal,
  PageHeader,
  ToastProvider,
  useToast,
} from './ui';

describe('PageHeader', () => {
  it('渲染标题、副标题与操作区', () => {
    render(<PageHeader title="收入来源" subtitle="副标题" actions={<button>新增</button>} />);

    expect(screen.getByRole('heading', { name: '收入来源' })).toBeInTheDocument();
    expect(screen.getByText('副标题')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '新增' })).toBeInTheDocument();
  });

  it('不传标题时只渲染副标题与操作区', () => {
    render(<PageHeader subtitle="副标题" actions={<button>新增</button>} />);

    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    expect(screen.getByText('副标题')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '新增' })).toBeInTheDocument();
  });
});

describe('EmptyState', () => {
  it('渲染标题、描述与操作', () => {
    render(
      <EmptyState title="暂无数据" description="先添加一条记录" action={<button>去添加</button>} />,
    );

    expect(screen.getByText('暂无数据')).toBeInTheDocument();
    expect(screen.getByText('先添加一条记录')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '去添加' })).toBeInTheDocument();
  });
});

describe('Modal', () => {
  it('关闭时不渲染内容', () => {
    render(
      <Modal open={false} title="标题" onClose={vi.fn()}>
        <p>内容</p>
      </Modal>,
    );

    expect(screen.queryByText('内容')).not.toBeInTheDocument();
  });

  it('打开时渲染，ESC 与关闭按钮都会回调', () => {
    const onClose = vi.fn();
    render(
      <Modal open title="标题" onClose={onClose} footer={<button>确定</button>}>
        <p>内容</p>
      </Modal>,
    );

    expect(screen.getByText('内容')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '确定' })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: '关闭' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('点击遮罩关闭，点击内容不关闭', () => {
    const onClose = vi.fn();
    const { container } = render(
      <Modal open title="标题" onClose={onClose}>
        <p>内容</p>
      </Modal>,
    );

    fireEvent.mouseDown(screen.getByText('内容'));
    expect(onClose).not.toHaveBeenCalled();

    const overlay = container.querySelector('.modal-overlay');
    if (overlay) {
      fireEvent.mouseDown(overlay);
    }
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('ConfirmDialog', () => {
  it('确认与取消分别回调', () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(
      <ConfirmDialog
        open
        title="删除成员"
        message="确定删除吗？"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: '取消' }));
    expect(onCancel).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: '删除' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});

function ToastTrigger() {
  const show = useToast();
  return (
    <button type="button" onClick={() => show('已保存', 'success')}>
      触发
    </button>
  );
}

describe('ToastProvider', () => {
  it('显示提示并在 2.8 秒后消失', () => {
    vi.useFakeTimers();
    render(
      <ToastProvider>
        <ToastTrigger />
      </ToastProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: '触发' }));
    expect(screen.getByText('已保存')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(screen.queryByText('已保存')).not.toBeInTheDocument();

    vi.useRealTimers();
  });
});
