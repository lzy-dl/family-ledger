import { formatCurrency, formatFullDate, monthOf, previousDayISO, todayISO } from '../lib/format';
import type { ExpenseBreakdown, ExpenseCategoryAmount } from '../types';
import { DateSelects } from './filters';
import { EmptyState } from './ui';

const COLORS = ['#ff9f0a', '#ff375f', '#af52de', '#0071e3', '#34c759', '#5ac8fa', '#ffd60a', '#8e8e93'];

export function ExpenseBreakdownPanel({
  breakdown,
  anchorDate,
  loading,
  error,
  onAnchorChange,
}: {
  breakdown: ExpenseBreakdown | null;
  anchorDate: string;
  loading: boolean;
  error: string;
  onAnchorChange: (date: string) => void;
}) {
  const today = todayISO();
  const previous = previousDayISO();
  const currentDay =
    monthOf(previous) === monthOf(today) ? Number(previous.slice(8, 10)) : Number(today.slice(8, 10));
  const currentMonthMaxDay = Number(today.slice(8, 10));

  return (
    <section className="panel expense-breakdown-panel">
      <div className="panel-head">
        <div>
          <h3>支出类型占比</h3>
          <span className="muted">
            {breakdown
              ? `${formatFullDate(breakdown.start)} 至 ${formatFullDate(breakdown.end)}`
              : '按所选日期统计年初至今的支出'}
          </span>
        </div>
        <DateSelects
          value={anchorDate}
          onChange={onAnchorChange}
          mode="range"
          currentDay={currentDay}
          currentMonthMaxDay={currentMonthMaxDay}
          label="统计日期"
        />
      </div>

      {loading ? (
        <div className="loading-line">正在统计支出…</div>
      ) : error ? (
        <div className="error-banner">{error}</div>
      ) : !breakdown || breakdown.categories.length === 0 ? (
        <EmptyState
          icon="🍩"
          title="暂无可统计的支出"
          description="该区间内还没有支出记录。"
        />
      ) : (
        <div className="expense-donut-layout">
          <ExpenseDonut items={breakdown.categories} total={breakdown.total} />
        </div>
      )}
    </section>
  );
}

export function ExpenseDonut({
  items,
  total,
}: {
  items: ExpenseCategoryAmount[];
  total: number;
}) {
  const positive = items.filter((item) => item.amount > 0);
  if (total <= 0 || positive.length === 0) {
    return (
      <EmptyState
        icon="🍩"
        title="暂无可展示的支出"
        description="支出金额为 0 时不会进入占比图。"
      />
    );
  }

  let offset = 0;
  const slices = positive.map((item, index) => {
    const percent = (item.amount / total) * 100;
    const slice = {
      ...item,
      color: COLORS[index % COLORS.length] ?? '#8e8e93',
      percent,
      offset,
    };
    offset += percent;
    return slice;
  });

  return (
    <>
      <div className="donut-box">
        <svg viewBox="0 0 42 42" className="donut" role="img" aria-label="支出类型占比">
          <circle cx="21" cy="21" r="15.9155" fill="none" stroke="var(--panel-muted)" strokeWidth="6" />
          {slices.map((slice) => (
            <circle
              key={slice.expenseTypeId}
              cx="21"
              cy="21"
              r="15.9155"
              fill="none"
              stroke={slice.color}
              strokeWidth="6"
              pathLength={100}
              strokeDasharray={`${slice.percent} ${100 - slice.percent}`}
              strokeDashoffset={-slice.offset}
              transform="rotate(-90 21 21)"
            />
          ))}
        </svg>
        <div className="donut-center">
          <span>支出合计</span>
          <strong>{formatCurrency(total)}</strong>
        </div>
      </div>

      <div className="expense-legend">
        {slices.map((slice) => (
          <div className="legend-row" key={slice.expenseTypeId}>
            <span className="legend-dot" style={{ background: slice.color }} />
            <span className="legend-name">{slice.name}</span>
            <span className="legend-percent">{slice.percent.toFixed(1)}%</span>
          </div>
        ))}
      </div>
    </>
  );
}
