import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ExpenseBreakdown } from '../types';
import { ExpenseBreakdownPanel, ExpenseDonut } from './ExpenseBreakdownPanel';

const BREAKDOWN: ExpenseBreakdown = {
  period: 'year',
  label: '2026年',
  start: '2026-01-01',
  end: '2026-12-12',
  total: 100,
  categories: [
    { expenseTypeId: 'et-food', name: '日常吃饭', amount: 60 },
    { expenseTypeId: 'et-transport', name: '交通出行', amount: 40 },
  ],
};

describe('ExpenseBreakdownPanel', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 13));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('展示年初至基准日的支出类型占比', () => {
    const onAnchorChange = vi.fn();
    render(
      <ExpenseBreakdownPanel
        breakdown={BREAKDOWN}
        anchorDate="2026-12-12"
        loading={false}
        error=""
        onAnchorChange={onAnchorChange}
      />,
    );

    expect(screen.getByText('支出类型占比')).toBeInTheDocument();
    expect(screen.getByText('2026年1月1日 至 2026年12月12日')).toBeInTheDocument();
    expect(screen.getAllByText('日常吃饭').length).toBeGreaterThan(0);
    expect(screen.getByText('60.0%')).toBeInTheDocument();
    expect(screen.getByText('40.0%')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('统计日期日'), { target: { value: '5' } });
    expect(onAnchorChange).toHaveBeenCalledWith('2026-12-05');
  });

  it('空数据显示空状态', () => {
    render(
      <ExpenseBreakdownPanel
        breakdown={{ ...BREAKDOWN, total: 0, categories: [] }}
        anchorDate="2026-12-12"
        loading={false}
        error=""
        onAnchorChange={vi.fn()}
      />,
    );

    expect(screen.getByText('暂无可统计的支出')).toBeInTheDocument();
  });

  it('支出为 0 时环形图不展示', () => {
    render(<ExpenseDonut items={[]} total={0} />);

    expect(screen.getByText('暂无可展示的支出')).toBeInTheDocument();
  });
});
