import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../lib/api';
import type { HomeSummary } from '../types';
import { DashboardPage } from './DashboardPage';

vi.mock('../lib/api', () => ({
  api: {
    summary: vi.fn(),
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
  memberCount: 2,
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
    vi.mocked(api.summary).mockReset();
  });

  it('展示总资产、资产小计、收支对比与支出柱状图', async () => {
    vi.mocked(api.summary).mockResolvedValue(SUMMARY);
    renderPage();

    expect((await screen.findAllByText('¥14,835.50')).length).toBeGreaterThan(0);
    expect(screen.getByText('¥12,000.00')).toBeInTheDocument();
    expect(screen.getByText('¥2,835.50')).toBeInTheDocument();
    expect(screen.getByText('¥15,000.00')).toBeInTheDocument();
    expect(screen.getByText('日常吃饭')).toBeInTheDocument();
    expect(screen.getByText('2 位家庭成员 · 2026-12-01 至 2026-12-12')).toBeInTheDocument();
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
