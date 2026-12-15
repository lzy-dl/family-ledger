import { useState } from 'react';
import type { ReactNode } from 'react';
import { formatCurrency } from '../lib/format';
import { EmptyState } from './ui';

export interface RecordRow {
  id: string;
  date: string;
  label: string;
  sub?: string;
  amount: number;
  note: string;
}

type SortKey = 'date' | 'label' | 'amount' | 'note';
type SortDir = 'asc' | 'desc';

const DEFAULT_DIR: Record<SortKey, SortDir> = {
  date: 'desc',
  label: 'asc',
  amount: 'desc',
  note: 'asc',
};

/** 收入 / 支出明细表；点击日期/类型/金额/备注表头切换排序。 */
export function RecordTable({
  rows,
  tone,
  onEdit,
  onDelete,
  emptyTitle,
  emptyDescription,
  emptyAction,
}: {
  rows: RecordRow[];
  tone: 'income' | 'expense';
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  emptyTitle: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
}) {
  const [sortKey, setSortKey] = useState<SortKey>('date');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  if (rows.length === 0) {
    return (
      <EmptyState
        icon={tone === 'income' ? '💰' : '🧾'}
        title={emptyTitle}
        description={emptyDescription}
        action={emptyAction}
      />
    );
  }

  const toggleSort = (key: SortKey) => {
    if (key === sortKey) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
      return;
    }
    setSortKey(key);
    setSortDir(DEFAULT_DIR[key]);
  };

  const sortedRows = [...rows].sort((a, b) => {
    let result = 0;
    if (sortKey === 'date') {
      result = a.date.localeCompare(b.date);
    } else if (sortKey === 'amount') {
      result = a.amount - b.amount;
    } else if (sortKey === 'label') {
      result = a.label.localeCompare(b.label, 'zh-CN');
    } else {
      result = (a.note || '').localeCompare(b.note || '', 'zh-CN');
    }
    if (result === 0) {
      result = a.date.localeCompare(b.date);
    }
    return sortDir === 'asc' ? result : -result;
  });

  const header = (key: SortKey, label: string, className?: string) => {
    const active = sortKey === key;
    return (
      <th
        className={className}
        aria-sort={active ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
      >
        <button type="button" className="sort-btn" onClick={() => toggleSort(key)}>
          {label}
          {active ? <span className="sort-arrow">{sortDir === 'asc' ? '↑' : '↓'}</span> : null}
        </button>
      </th>
    );
  };

  return (
    <div className="table-wrap">
      <table className="record-table">
        <thead>
          <tr>
            {header('date', '日期')}
            {header('label', '类型')}
            {header('amount', '金额', 'num')}
            {header('note', '备注')}
            <th className="actions-head">操作</th>
          </tr>
        </thead>
        <tbody>
          {sortedRows.map((row) => (
            <tr key={row.id}>
              <td className="date-cell">{row.date}</td>
              <td>
                <span>{row.label}</span>
                {row.sub ? <span className="cell-sub">{row.sub}</span> : null}
              </td>
              <td className={`num amount ${tone}`}>{formatCurrency(row.amount)}</td>
              <td className="note-cell">{row.note || '—'}</td>
              <td className="row-actions">
                <button type="button" className="link-btn" onClick={() => onEdit(row.id)}>
                  编辑
                </button>
                <button
                  type="button"
                  className="link-btn danger"
                  onClick={() => onDelete(row.id)}
                >
                  删除
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
