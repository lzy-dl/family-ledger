import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { RecordTable } from './RecordTable';

const ROWS = [
  {
    id: 'in-1',
    date: '2026-12-01',
    label: '定期',
    sub: '工资',
    amount: 1000,
    note: '12 月工资',
  },
];

describe('RecordTable', () => {
  it('渲染明细行与金额', () => {
    render(
      <RecordTable
        rows={ROWS}
        tone="income"
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        emptyTitle="暂无"
      />,
    );

    expect(screen.getByText('2026-12-01')).toBeInTheDocument();
    expect(screen.getByText('定期')).toBeInTheDocument();
    expect(screen.getByText('工资')).toBeInTheDocument();
    expect(screen.getByText('¥1,000.00')).toBeInTheDocument();
    expect(screen.getByText('12 月工资')).toBeInTheDocument();
    expect(screen.getByText('¥1,000.00')).toHaveClass('income');
  });

  it('编辑与删除回调携带行 id', () => {
    const onEdit = vi.fn();
    const onDelete = vi.fn();
    render(
      <RecordTable
        rows={ROWS}
        tone="income"
        onEdit={onEdit}
        onDelete={onDelete}
        emptyTitle="暂无"
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: '编辑' }));
    expect(onEdit).toHaveBeenCalledWith('in-1');

    fireEvent.click(screen.getByRole('button', { name: '删除' }));
    expect(onDelete).toHaveBeenCalledWith('in-1');
  });

  it('空数据展示空状态与操作', () => {
    render(
      <RecordTable
        rows={[]}
        tone="expense"
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        emptyTitle="还没有支出"
        emptyDescription="点击按钮记录"
        emptyAction={<button>记一笔</button>}
      />,
    );

    expect(screen.getByText('还没有支出')).toBeInTheDocument();
    expect(screen.getByText('点击按钮记录')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '记一笔' })).toBeInTheDocument();
  });

  it('备注为空时显示占位符', () => {
    render(
      <RecordTable
        rows={[{ ...ROWS[0], note: '' }]}
        tone="expense"
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        emptyTitle="暂无"
      />,
    );

    expect(screen.getByText('—')).toBeInTheDocument();
  });
});
