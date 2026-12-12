import { useEffect, useState } from 'react';
import { MemberDialog, OpeningBalanceDialog } from '../components/forms';
import { ConfirmDialog, EmptyState, PageHeader, useToast } from '../components/ui';
import { api } from '../lib/api';
import { formatCurrency } from '../lib/format';
import type {
  AssetType,
  Member,
  MemberInput,
  OpeningBalance,
  OpeningBalanceInput,
} from '../types';

export function MembersPage() {
  const [members, setMembers] = useState<Member[]>([]);
  const [assetTypes, setAssetTypes] = useState<AssetType[]>([]);
  const [balances, setBalances] = useState<OpeningBalance[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Member | null>(null);
  const [deleting, setDeleting] = useState<Member | null>(null);
  const [openingMember, setOpeningMember] = useState<Member | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  const load = async () => {
    try {
      const [memberList, typeList, balanceList] = await Promise.all([
        api.members(),
        api.assetTypes(),
        api.openingBalances(),
      ]);
      setMembers(memberList);
      setAssetTypes(typeList);
      setBalances(balanceList);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  const openEdit = (member: Member) => {
    setEditing(member);
    setDialogOpen(true);
  };

  const closeDialog = () => {
    setDialogOpen(false);
    setEditing(null);
  };

  const saveMember = async (input: MemberInput) => {
    if (editing) {
      await api.updateMember(editing.id, input);
      toast('成员信息已更新');
    } else {
      await api.createMember(input);
      toast('成员已添加');
    }
    closeDialog();
    await load();
  };

  const confirmDelete = async () => {
    if (!deleting) {
      return;
    }
    setBusy(true);
    try {
      await api.deleteMember(deleting.id);
      toast('成员及其全部收支记录已删除');
      setDeleting(null);
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : '删除失败', 'error');
    } finally {
      setBusy(false);
    }
  };

  const saveOpening = async (entries: OpeningBalanceInput[]) => {
    await Promise.all(entries.map((entry) => api.saveOpeningBalance(entry)));
    toast('期初余额已保存');
    setOpeningMember(null);
    await load();
  };

  const openingTotal = (memberId: string) =>
    balances
      .filter((balance) => balance.memberId === memberId)
      .reduce((sum, balance) => sum + balance.amount, 0);

  return (
    <div className="page">
      <PageHeader
        title="家庭成员"
        subtitle="添加成员、维护角色，并为每人设置期初余额"
        actions={
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            添加成员
          </button>
        }
      />

      {error ? <div className="error-banner">{error}</div> : null}

      {loading ? (
        <div className="skeleton-grid">
          <div className="skeleton-card small" />
          <div className="skeleton-card small" />
          <div className="skeleton-card small" />
        </div>
      ) : members.length === 0 ? (
        <EmptyState
          icon="👨‍👩‍👧"
          title="还没有家庭成员"
          description="添加第一位成员后，收入与支出页面会自动生成对应的分页。"
          action={
            <button type="button" className="btn btn-primary" onClick={openCreate}>
              添加第一位成员
            </button>
          }
        />
      ) : (
        <div className="member-grid">
          {members.map((member) => (
            <article key={member.id} className="member-card">
              <div className="member-top">
                <span className="avatar" aria-hidden="true">
                  {member.name.slice(0, 1)}
                </span>
                <div>
                  <h3>{member.name}</h3>
                  <p>{member.role}</p>
                </div>
              </div>
              <div className="member-meta">
                <span>期初资产</span>
                <strong>{formatCurrency(openingTotal(member.id))}</strong>
              </div>
              <div className="member-actions">
                <button type="button" className="link-btn" onClick={() => openEdit(member)}>
                  编辑
                </button>
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => setOpeningMember(member)}
                >
                  期初余额
                </button>
                <button
                  type="button"
                  className="link-btn danger"
                  onClick={() => setDeleting(member)}
                >
                  删除
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <MemberDialog
        open={dialogOpen}
        initial={editing}
        onClose={closeDialog}
        onSubmit={saveMember}
      />

      <OpeningBalanceDialog
        open={openingMember !== null}
        member={openingMember}
        assetTypes={assetTypes}
        balances={balances.filter((balance) => balance.memberId === openingMember?.id)}
        onClose={() => setOpeningMember(null)}
        onSubmit={saveOpening}
      />

      <ConfirmDialog
        open={deleting !== null}
        title="删除成员"
        message={
          deleting
            ? `确定删除「${deleting.name}」吗？该成员名下的收入、支出与期初余额会一并删除，且无法恢复。`
            : ''
        }
        busy={busy}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
