import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MemberTabs, MonthFilter } from '../components/filters';
import { RecordDialog, TypeManager } from '../components/forms';
import type { TypeSection } from '../components/forms';
import { RecordTable } from '../components/RecordTable';
import type { RecordRow } from '../components/RecordTable';
import { ConfirmDialog, EmptyState, PageHeader, useToast } from '../components/ui';
import { api } from '../lib/api';
import { collectMonths, currentMonth, formatCurrency, monthOf } from '../lib/format';
import type {
  AssetType,
  ExpenseInput,
  ExpenseRecord,
  ExpenseType,
  IncomeInput,
  Member,
} from '../types';

export function ExpensesPage() {
  const [members, setMembers] = useState<Member[]>([]);
  const [assetTypes, setAssetTypes] = useState<AssetType[]>([]);
  const [expenseTypes, setExpenseTypes] = useState<ExpenseType[]>([]);
  const [activeMemberId, setActiveMemberId] = useState('');
  const [records, setRecords] = useState<ExpenseRecord[]>([]);
  const [month, setMonth] = useState('');
  const [loading, setLoading] = useState(true);
  const [recordsLoading, setRecordsLoading] = useState(false);
  const [error, setError] = useState('');
  const [reloadToken, setReloadToken] = useState(0);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ExpenseRecord | null>(null);
  const [deleting, setDeleting] = useState<ExpenseRecord | null>(null);
  const [typeManagerOpen, setTypeManagerOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  const loadBase = async () => {
    try {
      const [memberList, assetTypeList, expenseTypeList] = await Promise.all([
        api.members(),
        api.assetTypes(),
        api.expenseTypes(),
      ]);
      setMembers(memberList);
      setAssetTypes(assetTypeList);
      setExpenseTypes(expenseTypeList);
      setActiveMemberId((prev) =>
        prev && memberList.some((member) => member.id === prev) ? prev : (memberList[0]?.id ?? ''),
      );
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadBase();
  }, []);

  useEffect(() => {
    if (!activeMemberId) {
      setRecords([]);
      return;
    }
    let cancelled = false;
    setRecordsLoading(true);
    api
      .expenses(activeMemberId)
      .then((data) => {
        if (!cancelled) {
          setRecords(data);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : '加载支出明细失败');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setRecordsLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [activeMemberId, reloadToken]);

  const openCreate = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  const saveRecord = async (raw: ExpenseInput | IncomeInput) => {
    const input = raw as ExpenseInput;
    if (editing) {
      await api.updateExpense(editing.id, input);
      toast('支出已更新');
    } else {
      await api.createExpense(input);
      toast('支出已记录');
    }
    setDialogOpen(false);
    setEditing(null);
    setReloadToken((token) => token + 1);
  };

  const confirmDelete = async () => {
    if (!deleting) {
      return;
    }
    setBusy(true);
    try {
      await api.deleteExpense(deleting.id);
      toast('支出已删除');
      setDeleting(null);
      setReloadToken((token) => token + 1);
    } catch (err) {
      toast(err instanceof Error ? err.message : '删除失败', 'error');
    } finally {
      setBusy(false);
    }
  };

  const typeSections: TypeSection[] = [
    {
      key: 'asset',
      title: '资产类型',
      hint: '收入与支出扣减共用',
      types: assetTypes,
      onAdd: async (name) => {
        await api.createAssetType(name);
        setAssetTypes(await api.assetTypes());
      },
      onDelete: async (id) => {
        await api.deleteAssetType(id);
        setAssetTypes(await api.assetTypes());
      },
    },
    {
      key: 'expense',
      title: '支出类型',
      hint: '用于支出分类',
      types: expenseTypes,
      onAdd: async (name) => {
        await api.createExpenseType(name);
        setExpenseTypes(await api.expenseTypes());
      },
      onDelete: async (id) => {
        await api.deleteExpenseType(id);
        setExpenseTypes(await api.expenseTypes());
      },
    },
  ];

  const months = collectMonths(records.map((record) => record.date));
  if (!months.includes(currentMonth())) {
    months.unshift(currentMonth());
  }

  const visible = month ? records.filter((record) => monthOf(record.date) === month) : records;
  const total = visible.reduce((sum, record) => sum + record.amount, 0);
  const expenseNames = new Map(expenseTypes.map((type) => [type.id, type.name]));
  const assetNames = new Map(assetTypes.map((type) => [type.id, type.name]));
  const rows: RecordRow[] = visible.map((record) => ({
    id: record.id,
    date: record.date,
    label: expenseNames.get(record.expenseTypeId) ?? '未知类型',
    sub: `扣减：${assetNames.get(record.assetTypeId) ?? '未知资产'}`,
    amount: record.amount,
    note: record.note,
  }));

  return (
    <div className="page">
      <PageHeader
        title="支出出处"
        subtitle="记录支出并从对应资产类型扣减，柱状图实时更新"
        actions={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setTypeManagerOpen(true)}
            >
              管理类型
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={members.length === 0}
              onClick={openCreate}
            >
              记一笔支出
            </button>
          </>
        }
      />

      {error ? <div className="error-banner">{error}</div> : null}

      {loading ? (
        <div className="skeleton-card" />
      ) : members.length === 0 ? (
        <EmptyState
          icon="👨‍👩‍👧"
          title="还没有家庭成员"
          description="先添加成员，支出明细会按成员分页显示。"
          action={
            <Link to="/members" className="btn btn-primary">
              去添加成员
            </Link>
          }
        />
      ) : (
        <>
          <div className="list-toolbar">
            <MemberTabs
              members={members}
              activeId={activeMemberId}
              onChange={(id) => {
                setMonth('');
                setActiveMemberId(id);
              }}
            />
            <div className="list-tools">
              <MonthFilter value={month} months={months} onChange={setMonth} />
              <span className="summary-chip">
                合计 <strong>{formatCurrency(total)}</strong>
              </span>
            </div>
          </div>

          <section className="panel table-panel">
            {recordsLoading ? (
              <div className="loading-line">正在加载支出明细…</div>
            ) : (
              <RecordTable
                rows={rows}
                tone="expense"
                onEdit={(id) => {
                  const record = records.find((item) => item.id === id) ?? null;
                  setEditing(record);
                  setDialogOpen(true);
                }}
                onDelete={(id) => {
                  setDeleting(records.find((item) => item.id === id) ?? null);
                }}
                emptyTitle={month ? '该月份没有支出记录' : '这位成员还没有支出记录'}
                emptyDescription="点击右上角「记一笔支出」开始记录。"
                emptyAction={
                  <button type="button" className="btn btn-primary" onClick={openCreate}>
                    记第一笔支出
                  </button>
                }
              />
            )}
          </section>
        </>
      )}

      <RecordDialog
        open={dialogOpen}
        mode="expense"
        members={members}
        assetTypes={assetTypes}
        expenseTypes={expenseTypes}
        initial={editing}
        defaultMemberId={activeMemberId}
        onClose={() => {
          setDialogOpen(false);
          setEditing(null);
        }}
        onSubmit={saveRecord}
      />

      <TypeManager
        open={typeManagerOpen}
        sections={typeSections}
        onClose={() => setTypeManagerOpen(false)}
      />

      <ConfirmDialog
        open={deleting !== null}
        title="删除支出"
        message="确定删除这条支出记录吗？对应资产余额会恢复。"
        busy={busy}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
