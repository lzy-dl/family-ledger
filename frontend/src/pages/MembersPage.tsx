import { useEffect, useState } from 'react';
import { MemberDialog, OpeningBalanceDialog, TypeManager } from '../components/forms';
import type { TypeSection } from '../components/forms';
import { ConfirmDialog, EmptyState, PageHeader, useToast } from '../components/ui';
import { api } from '../lib/api';
import { formatCurrency } from '../lib/format';
import type {
  AssetType,
  Institution,
  Member,
  MemberInput,
  OpeningBalance,
  OpeningBalanceInput,
} from '../types';

export function MembersPage() {
  const [members, setMembers] = useState<Member[]>([]);
  const [assetTypes, setAssetTypes] = useState<AssetType[]>([]);
  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [balances, setBalances] = useState<OpeningBalance[]>([]);
  const [typeManagerOpen, setTypeManagerOpen] = useState(false);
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
      const [memberList, typeList, balanceList, institutionList] = await Promise.all([
        api.members(),
        api.assetTypes(),
        api.openingBalances(),
        api.institutions(),
      ]);
      setMembers(memberList);
      setAssetTypes(typeList);
      setBalances(balanceList);
      setInstitutions(institutionList);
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

  const resetPassword = async (originalPassword: string, newPassword: string) => {
    await api.resetPassword(originalPassword, newPassword);
    toast('密码已更新');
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

  const institutionSections: TypeSection[] = [
    {
      key: 'institution',
      title: '金融机构',
      hint: '资产所在的银行/券商',
      types: institutions.map((institution) => ({
        id: institution.id,
        name: institution.name,
        builtIn: false,
      })),
      onAdd: async (name) => {
        await api.createInstitution(name);
        setInstitutions(await api.institutions());
      },
      onDelete: async (id) => {
        await api.deleteInstitution(id);
        setInstitutions(await api.institutions());
      },
    },
  ];

  return (
    <div className="page">
      <PageHeader
        subtitle="添加成员、维护角色，并为每人设置期初余额"
        actions={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setTypeManagerOpen(true)}
            >
              金融机构
            </button>
            <button type="button" className="btn btn-primary" onClick={openCreate}>
              添加成员
            </button>
          </>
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
        hasOtherOwner={members.some(
          (member) => member.role === '本人' && member.id !== editing?.id,
        )}
        onResetPassword={resetPassword}
        onClose={closeDialog}
        onSubmit={saveMember}
      />

      <OpeningBalanceDialog
        open={openingMember !== null}
        member={openingMember}
        assetTypes={assetTypes}
        institutions={institutions}
        balances={balances.filter((balance) => balance.memberId === openingMember?.id)}
        onClose={() => setOpeningMember(null)}
        onSubmit={saveOpening}
      />

      <TypeManager
        open={typeManagerOpen}
        sections={institutionSections}
        onClose={() => setTypeManagerOpen(false)}
        title="金融机构"
        subtitle="添加银行/券商后，可在收入、支出、期初余额中选择"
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
