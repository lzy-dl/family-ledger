import { formatCurrency, percentOf } from '../lib/format';
import type { ExpenseCategoryAmount } from '../types';
import { EmptyState } from './ui';

/** 本月支出类型柱状图，点击任意柱子跳转支出页。 */
export function ExpenseBars({
  items,
  onSelect,
}: {
  items: ExpenseCategoryAmount[];
  onSelect?: (item: ExpenseCategoryAmount) => void;
}) {
  if (items.length === 0) {
    return (
      <EmptyState
        icon="📊"
        title="本月还没有支出"
        description="记录一笔支出后，这里会显示各类型的柱状对比。"
      />
    );
  }

  const max = items.reduce((acc, item) => Math.max(acc, item.amount), 0);

  return (
    <div className="bars" role="list">
      {items.map((item) => {
        const height = max > 0 ? Math.max(4, percentOf(item.amount, max)) : 4;
        return (
          <button
            key={item.expenseTypeId}
            type="button"
            className="bar-col"
            role="listitem"
            aria-label={`${item.name}，${formatCurrency(item.amount)}`}
            onClick={() => onSelect?.(item)}
          >
            <span className="bar-amount">{formatCurrency(item.amount)}</span>
            <span className="bar-track">
              <span className="bar-fill" style={{ height: `${height}%` }} />
            </span>
            <span className="bar-name" title={item.name}>
              {item.name}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** 本月收入 / 支出双条对比 + 结余。 */
export function MonthCompare({
  income,
  expense,
  monthLabel,
}: {
  income: number;
  expense: number;
  monthLabel: string;
}) {
  const max = Math.max(income, expense, 0);
  const net = income - expense;

  return (
    <div className="compare">
      <div className="panel-head">
        <h3>本月收支对比</h3>
        <span className="muted">{monthLabel}</span>
      </div>

      <div className="compare-row">
        <span className="compare-label">收入</span>
        <span className="compare-track">
          <span
            className="compare-fill income"
            style={{ width: `${percentOf(income, max)}%` }}
          />
        </span>
        <span className="compare-value income-text">{formatCurrency(income)}</span>
      </div>

      <div className="compare-row">
        <span className="compare-label">支出</span>
        <span className="compare-track">
          <span
            className="compare-fill expense"
            style={{ width: `${percentOf(expense, max)}%` }}
          />
        </span>
        <span className="compare-value expense-text">{formatCurrency(expense)}</span>
      </div>

      <div className="compare-net">
        <span>本月结余</span>
        <strong className={net >= 0 ? 'income-text' : 'expense-text'}>
          {formatCurrency(net)}
        </strong>
      </div>
    </div>
  );
}
