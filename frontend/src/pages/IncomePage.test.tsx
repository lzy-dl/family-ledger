import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../components/ui';
import { api } from '../lib/api';
import type { IncomeRecord, Member } from '../types';
import { IncomePage } from './IncomePage';

vi.mock('../lib/api', () => ({
  api: {
    members: vi.fn(),
    assetTypes: vi.fn(),
    expenseTypes: vi.fn(),
    institutions: vi.fn(),
    incomes: vi.fn(),
  },
}));

const MEMBERS: Member[] = [
  { id: 'm-1', name: '成员A', role: '本人' },
  { id: 'm-2', name: '成员B', role: '配偶' },
];

const INCOME_A: IncomeRecord = {
  id: 'in-1',
  memberId: 'm-1',
  assetTypeId: 'at-fixed',
  amount: 12000,
  date: '2026-12-01',
  note: '工资',
};

const INCOME_B: IncomeRecord = {
  id: 'in-2',
  memberId: 'm-2',
  assetTypeId: 'at-fixed',
  amount: 8000,
  date: '2026-12-02',
  note: '奖金',
};

const INCOME_C: IncomeRecord = {
  id: 'in-3',
  memberId: 'm-1',
  assetTypeId: 'at-fixed',
  amount: 500,
  date: '2026-12-05',
  note: '补贴',
};

function renderPage() {
  return render(
    <ToastProvider>
      <MemoryRouter initialEntries={['/income']}>
        <IncomePage />
      </MemoryRouter>
    </ToastProvider>,
  );
}

describe('IncomePage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 13));
    vi.mocked(api.members).mockResolvedValue(MEMBERS);
    vi.mocked(api.assetTypes).mockResolvedValue([
      { id: 'at-fixed', name: '定期', builtIn: true, order: 1 },
    ]);
    vi.mocked(api.expenseTypes).mockResolvedValue([]);
    vi.mocked(api.institutions).mockResolvedValue([]);
    vi.mocked(api.incomes).mockImplementation(async (memberId: string) =>
      memberId === 'm-1' ? [INCOME_A, INCOME_C] : [INCOME_B],
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('默认显示第一位家庭成员的收入明细', async () => {
    renderPage();

    expect(await screen.findByText('工资')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: '成员A' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: '成员B' })).toHaveAttribute('aria-selected', 'false');
    expect(screen.getAllByText('定期').length).toBeGreaterThan(0);
    expect(screen.getAllByText('¥12,000.00').length).toBeGreaterThan(0);
  });

  it('切换成员后重新加载该成员明细', async () => {
    renderPage();
    await screen.findByText('工资');

    fireEvent.click(screen.getByRole('tab', { name: '成员B' }));

    expect(await screen.findByText('奖金')).toBeInTheDocument();
    expect(screen.queryByText('工资')).not.toBeInTheDocument();
    expect(screen.getByRole('tab', { name: '成员B' })).toHaveAttribute('aria-selected', 'true');
  });

  it('默认显示当月 1 日至今天，可切到某一天', async () => {
    renderPage();
    await screen.findByText('工资');

    expect(screen.getByText('补贴')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('筛选日期日'), { target: { value: '1' } });

    expect(screen.getByText('工资')).toBeInTheDocument();
    expect(screen.queryByText('补贴')).not.toBeInTheDocument();
  });

  it('切到过去的月份按整月筛选', async () => {
    renderPage();
    await screen.findByText('工资');

    fireEvent.change(screen.getByLabelText('筛选日期月'), { target: { value: '11' } });

    expect(await screen.findByText('该时间段没有收入记录')).toBeInTheDocument();
  });

  it('点击记一笔收入打开表单弹窗', async () => {
    renderPage();
    await screen.findByText('工资');

    fireEvent.click(screen.getByRole('button', { name: '记一笔收入' }));

    expect(await screen.findByRole('dialog', { name: '记一笔收入' })).toBeInTheDocument();
    expect(screen.getByLabelText('金额（元）')).toBeInTheDocument();
  });
});
