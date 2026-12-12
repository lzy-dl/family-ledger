import { useCallback, useEffect, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ExpenseBars, MonthCompare } from '../components/charts';
import { PageHeader } from '../components/ui';
import { api } from '../lib/api';
import { formatCurrency, formatMonthLabel } from '../lib/format';
import type { HomeSummary } from '../types';

export function DashboardPage() {
  const [summary, setSummary] = useState<HomeSummary | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    api
      .summary()
      .then(setSummary)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : '加载失败'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const activate = (event: KeyboardEvent, to: string) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      navigate(to);
    }
  };

  if (loading && !summary) {
    return (
      <div className="page">
        <PageHeader title="家庭资产" subtitle="正在读取本机账本…" />
        <div className="skeleton-card" />
        <div className="skeleton-grid">
          <div className="skeleton-card small" />
          <div className="skeleton-card small" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="page">
        <PageHeader title="家庭资产" />
        <div className="error-banner">
          <span>{error}</span>
          <button type="button" className="btn btn-secondary" onClick={load}>
            重试
          </button>
        </div>
      </div>
    );
  }

  if (!summary) {
    return null;
  }

  return (
    <div className="page dashboard">
      <PageHeader
        title="家庭资产"
        subtitle={`${formatMonthLabel(summary.month)} · 收入、支出与结余实时汇总`}
        actions={
          <button type="button" className="btn btn-secondary" onClick={load}>
            刷新
          </button>
        }
      />

      <section
        className="hero-card"
        role="button"
        tabIndex={0}
        aria-label="全部资产余额，点击查看收入来源"
        onClick={() => navigate('/income')}
        onKeyDown={(event) => activate(event, '/income')}
      >
        <div className="hero-top">
          <div>
            <p className="stat-label">全部资产余额</p>
            <p className="hero-amount">{formatCurrency(summary.totalAssets)}</p>
            <p className="hero-hint">
              {summary.memberCount} 位家庭成员 · {summary.monthStart} 至 {summary.monthEnd}
            </p>
          </div>
          <span className="hero-chip">查看收入来源 →</span>
        </div>

        <div className="asset-grid">
          {summary.assetCards.map((card) => (
            <div key={card.assetTypeId} className="asset-card">
              <span className="asset-name">{card.name}</span>
              <strong className={card.amount < 0 ? 'negative' : ''}>
                {formatCurrency(card.amount)}
              </strong>
            </div>
          ))}
        </div>
      </section>

      <div className="dashboard-bottom">
        <section className="panel">
          <MonthCompare
            income={summary.monthlyIncome}
            expense={summary.monthlyExpense}
            monthLabel={`${formatMonthLabel(summary.month)}（${summary.monthStart} 至 ${summary.monthEnd}）`}
          />
        </section>

        <section
          className="panel panel-clickable"
          role="button"
          tabIndex={0}
          aria-label="本月支出构成，点击查看支出出处"
          onClick={() => navigate('/expenses')}
          onKeyDown={(event) => activate(event, '/expenses')}
        >
          <div className="panel-head">
            <h3>本月支出构成</h3>
            <span className="muted">查看支出出处 →</span>
          </div>
          <ExpenseBars items={summary.expenseByType} />
        </section>
      </div>
    </div>
  );
}
