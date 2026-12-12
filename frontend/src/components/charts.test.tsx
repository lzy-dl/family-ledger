import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ExpenseBars, MonthCompare } from './charts';
import type { ExpenseCategoryAmount } from '../types';

const ITEMS: ExpenseCategoryAmount[] = [
  { expenseTypeId: 'et-food', name: '日常吃饭', amount: 100 },
  { expenseTypeId: 'et-transport', name: '交通出行', amount: 50 },
];

describe('ExpenseBars', () => {
  it('渲染每个支出类型与金额', () => {
    render(<ExpenseBars items={ITEMS} />);

    expect(screen.getByText('日常吃饭')).toBeInTheDocument();
    expect(screen.getByText('交通出行')).toBeInTheDocument();
    expect(screen.getByText('¥100.00')).toBeInTheDocument();
    expect(screen.getByText('¥50.00')).toBeInTheDocument();
  });

  it('按最大值换算柱子高度', () => {
    const { container } = render(<ExpenseBars items={ITEMS} />);
    const fills = container.querySelectorAll<HTMLElement>('.bar-fill');

    expect(fills[0].style.height).toBe('100%');
    expect(fills[1].style.height).toBe('50%');
  });

  it('点击柱子回调对应类型', () => {
    const onSelect = vi.fn();
    render(<ExpenseBars items={ITEMS} onSelect={onSelect} />);

    fireEvent.click(screen.getByRole('listitem', { name: /交通出行/ }));

    expect(onSelect).toHaveBeenCalledWith(ITEMS[1]);
  });

  it('没有支出时显示空状态', () => {
    render(<ExpenseBars items={[]} />);

    expect(screen.getByText('本月还没有支出')).toBeInTheDocument();
  });
});

describe('MonthCompare', () => {
  it('展示收入、支出与结余，并按较大值换算宽度', () => {
    const { container } = render(
      <MonthCompare income={1000} expense={500} monthLabel="2026年12月" />,
    );

    expect(screen.getByText('2026年12月')).toBeInTheDocument();
    expect(screen.getByText('¥1,000.00')).toBeInTheDocument();
    expect(screen.getAllByText('¥500.00').length).toBeGreaterThan(0);

    const incomeFill = container.querySelector<HTMLElement>('.compare-fill.income');
    const expenseFill = container.querySelector<HTMLElement>('.compare-fill.expense');
    expect(incomeFill?.style.width).toBe('100%');
    expect(expenseFill?.style.width).toBe('50%');
  });

  it('支出大于收入时结余为负并使用红色样式', () => {
    const { container } = render(
      <MonthCompare income={100} expense={300} monthLabel="2026年12月" />,
    );

    expect(screen.getByText('-¥200.00')).toBeInTheDocument();
    expect(container.querySelector('.compare-net strong')?.className).toContain('expense-text');
  });

  it('全为 0 时宽度为 0，结余为 0', () => {
    const { container } = render(<MonthCompare income={0} expense={0} monthLabel="2026年12月" />);

    expect(container.querySelector<HTMLElement>('.compare-fill.income')?.style.width).toBe('0%');
    expect(screen.getAllByText('¥0.00').length).toBeGreaterThan(0);
  });
});
