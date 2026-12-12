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

/** 收入 / 支出明细表。 */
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

  return (
    <div className="table-wrap">
      <table className="record-table">
        <thead>
          <tr>
            <th>日期</th>
            <th>类型</th>
            <th className="num">金额</th>
            <th>备注</th>
            <th className="actions-head">操作</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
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
