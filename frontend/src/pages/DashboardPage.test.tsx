import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../lib/api';
import type { ExpenseBreakdown, HomeSummary } from '../types';
import { DashboardPage } from './DashboardPage';

vi.mock('../lib/api', () => ({
  api: {
    summary: vi.fn(),
    expenseBreakdown: vi.fn(),
    members: vi.fn(),
    incomes: vi.fn(),
    assetTypes: vi.fn(),
    expenseTypes: vi.fn(),
  },
}));

const SUMMARY: HomeSummary = {
  month: '2026-12',
  monthStart: '2026-12-01',
  monthEnd: '2026-12-12',
  totalAssets: 14835.5,
  assetCards: [
    { assetTypeId: 'at-fixed', name: '定期', amount: 12000 },
    { assetTypeId: 'at-demand', name: '活期', amount: 2835.5 },
    { assetTypeId: 'at-wealth', name: '理财产品', amount: 0 },
  ],
  monthlyIncome: 15000,
  monthlyExpense: 164.5,
  net: 14835.5,
  expenseByType: [
    { expenseTypeId: 'et-food', name: '日常吃饭', amount: 128.5 },
    { expenseTypeId: 'et-transport', name: '交通出行', amount: 36 },
  ],
  institutions: [
    {
      institutionId: 'inst-1',
      name: '招商银行',
      total: 12000,
      assets: [
        { assetTypeId: 'at-fixed', name: '定期', amount: 12000 },
        { assetTypeId: 'at-demand', name: '活期', amount: 0 },
        { assetTypeId: 'at-wealth', name: '理财产品', amount: 0 },
      ],
    },
    {
      institutionId: null,
      name: '未分配',
      total: 2835.5,
      assets: [
        { assetTypeId: 'at-fixed', name: '定期', amount: 0 },
        { assetTypeId: 'at-demand', name: '活期', amount: 2835.5 },
        { assetTypeId: 'at-wealth', name: '理财产品', amount: 0 },
      ],
    },
  ],
  memberCount: 2,
};

const BREAKDOWN: ExpenseBreakdown = {
  period: 'year',
  label: '2026年',
  start: '2026-01-01',
  end: '2026-12-12',
  total: 164.5,
  categories: [
    { expenseTypeId: 'et-food', name: '日常吃饭', amount: 128.5 },
    { expenseTypeId: 'et-transport', name: '交通出行', amount: 36 },
  ],
};

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/income" element={<div>收入页占位</div>} />
        <Route path="/expenses" element={<div>支出页占位</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('DashboardPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 13));
    vi.mocked(api.summary).mockReset();
    vi.mocked(api.expenseBreakdown).mockReset();
    vi.mocked(api.expenseBreakdown).mockResolvedValue(BREAKDOWN);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('展示总资产、资产小计、收支对比与支出柱状图', async () => {
    vi.mocked(api.summary).mockResolvedValue(SUMMARY);
    renderPage();

    expect((await screen.findAllByText('¥14,835.50')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('¥12,000.00').length).toBeGreaterThan(0);
    expect(screen.getAllByText('¥2,835.50').length).toBeGreaterThan(0);
    expect(screen.getByText('¥15,000.00')).toBeInTheDocument();
    expect(screen.getAllByText('日常吃饭').length).toBeGreaterThan(0);
    expect(screen.getByText('2 位家庭成员 · 2026-12-01 至 2026-12-12')).toBeInTheDocument();
    expect(screen.getByText('金融机构资产')).toBeInTheDocument();
    expect(screen.getAllByText('招商银行').length).toBeGreaterThan(0);
    expect(screen.getAllByText('未分配').length).toBeGreaterThan(0);
    expect(screen.getByText('支出类型占比')).toBeInTheDocument();
    expect(screen.getByText('78.1%')).toBeInTheDocument();
  });

  it('支出占比默认统计年初至昨天，切换月份后重新统计', async () => {
    vi.mocked(api.summary).mockResolvedValue(SUMMARY);
    renderPage();

    await screen.findByText('支出类型占比');
    expect(api.expenseBreakdown).toHaveBeenLastCalledWith('year', '2026-12-12');

    fireEvent.change(screen.getByLabelText('统计日期月'), { target: { value: '11' } });

    expect(api.expenseBreakdown).toHaveBeenLastCalledWith('year', '2026-11-30');
  });

  it('点击资产区域跳转收入来源页', async () => {
    vi.mocked(api.summary).mockResolvedValue(SUMMARY);
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: /全部资产余额/ }));

    expect(await screen.findByText('收入页占位')).toBeInTheDocument();
  });

  it('点击支出柱状图区域跳转支出出处页', async () => {
    vi.mocked(api.summary).mockResolvedValue(SUMMARY);
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: /本月支出构成/ }));

    expect(await screen.findByText('支出页占位')).toBeInTheDocument();
  });

  it('加载失败展示错误并可重试', async () => {
    vi.mocked(api.summary).mockRejectedValueOnce(new Error('无法连接后端服务'));
    renderPage();

    expect(await screen.findByText('无法连接后端服务')).toBeInTheDocument();

    vi.mocked(api.summary).mockResolvedValue(SUMMARY);
    fireEvent.click(screen.getByRole('button', { name: '重试' }));

    expect((await screen.findAllByText('¥14,835.50')).length).toBeGreaterThan(0);
  });
});
