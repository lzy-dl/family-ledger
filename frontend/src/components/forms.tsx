import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { todayISO } from '../lib/format';
import {
  validateAmount,
  validateDate,
  validateName,
  validateNote,
  validateOpeningAmount,
} from '../lib/validation';
import type {
  AssetType,
  ExpenseInput,
  ExpenseRecord,
  ExpenseType,
  IncomeInput,
  IncomeRecord,
  Member,
  MemberInput,
  OpeningBalance,
  OpeningBalanceInput,
} from '../types';
import { Modal } from './ui';

const ROLE_PRESETS = ['本人', '配偶', '子女', '父母', '其他'];

// ------------------------------------------------------------------ 成员

export function MemberDialog({
  open,
  initial,
  onClose,
  onSubmit,
}: {
  open: boolean;
  initial: Member | null;
  onClose: () => void;
  onSubmit: (input: MemberInput) => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [role, setRole] = useState('本人');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }
    setName(initial?.name ?? '');
    setRole(initial?.role ?? '本人');
    setError('');
    setBusy(false);
  }, [open, initial]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const nameError = validateName(name, '成员名称');
    if (nameError) {
      setError(nameError);
      return;
    }
    const roleError = validateName(role, '成员角色');
    if (roleError) {
      setError(roleError);
      return;
    }
    setBusy(true);
    try {
      await onSubmit({ name: name.trim(), role: role.trim() });
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存失败');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      title={initial ? '编辑成员' : '添加成员'}
      subtitle="成员可以有自己的收入与支出明细"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            取消
          </button>
          <button type="submit" form="member-form" className="btn btn-primary" disabled={busy}>
            {busy ? '保存中…' : '保存'}
          </button>
        </>
      }
    >
      <form id="member-form" className="form" onSubmit={submit}>
        <label className="field">
          <span>名称</span>
          <input
            value={name}
            maxLength={20}
            placeholder="如：成员A"
            autoFocus
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <label className="field">
          <span>角色</span>
          <input
            value={role}
            maxLength={20}
            placeholder="如：本人 / 配偶"
            onChange={(event) => setRole(event.target.value)}
          />
        </label>
        <div className="chips" aria-label="常用角色">
          {ROLE_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              className={`chip${role === preset ? ' active' : ''}`}
              onClick={() => setRole(preset)}
            >
              {preset}
            </button>
          ))}
        </div>
        <p className="form-hint">角色最多 20 个字符，同名成员会被拒绝。</p>
        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
      </form>
    </Modal>
  );
}

// ------------------------------------------------------------------ 收支记录

export function RecordDialog({
  open,
  mode,
  members,
  assetTypes,
  expenseTypes,
  initial,
  defaultMemberId,
  onClose,
  onSubmit,
}: {
  open: boolean;
  mode: 'income' | 'expense';
  members: Member[];
  assetTypes: AssetType[];
  expenseTypes: ExpenseType[];
  initial: IncomeRecord | ExpenseRecord | null;
  defaultMemberId?: string;
  onClose: () => void;
  onSubmit: (input: IncomeInput | ExpenseInput) => Promise<void>;
}) {
  const [memberId, setMemberId] = useState('');
  const [assetTypeId, setAssetTypeId] = useState('');
  const [expenseTypeId, setExpenseTypeId] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayISO);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }
    const expenseInitial = mode === 'expense' ? (initial as ExpenseRecord | null) : null;
    setMemberId(initial?.memberId ?? defaultMemberId ?? members[0]?.id ?? '');
    setAssetTypeId(initial?.assetTypeId ?? assetTypes[0]?.id ?? '');
    setExpenseTypeId(expenseInitial?.expenseTypeId ?? expenseTypes[0]?.id ?? '');
    setAmount(initial ? initial.amount.toFixed(2) : '');
    setDate(initial?.date ?? todayISO());
    setNote(initial?.note ?? '');
    setError('');
    setBusy(false);
  }, [open, mode, initial, defaultMemberId, members, assetTypes, expenseTypes]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!memberId) {
      setError('请选择家庭成员');
      return;
    }
    if (!assetTypeId) {
      setError(mode === 'income' ? '请选择资产类型' : '请选择扣减资产类型');
      return;
    }
    if (mode === 'expense' && !expenseTypeId) {
      setError('请选择支出类型');
      return;
    }
    const amountError = validateAmount(amount, mode === 'income' ? '收入金额' : '支出金额');
    if (amountError) {
      setError(amountError);
      return;
    }
    const dateError = validateDate(date);
    if (dateError) {
      setError(dateError);
      return;
    }
    const noteError = validateNote(note);
    if (noteError) {
      setError(noteError);
      return;
    }

    setBusy(true);
    try {
      const base = {
        memberId,
        assetTypeId,
        amount: Number(amount),
        date,
        note: note.trim(),
      };
      if (mode === 'income') {
        await onSubmit(base);
      } else {
        await onSubmit({ ...base, expenseTypeId });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存失败');
    } finally {
      setBusy(false);
    }
  };

  const title = mode === 'income' ? '收入' : '支出';

  return (
    <Modal
      open={open}
      title={`${initial ? '编辑' : '记一笔'}${title}`}
      subtitle={mode === 'income' ? '记入收入后，主页资产余额会立即更新' : '支出会从所选资产类型中扣减'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            取消
          </button>
          <button type="submit" form="record-form" className="btn btn-primary" disabled={busy}>
            {busy ? '保存中…' : '保存'}
          </button>
        </>
      }
    >
      <form id="record-form" className="form" onSubmit={submit}>
        <div className="form-grid">
          <label className="field">
            <span>家庭成员</span>
            <select value={memberId} onChange={(event) => setMemberId(event.target.value)}>
              {members.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.name}
                </option>
              ))}
            </select>
          </label>

          {mode === 'expense' ? (
            <label className="field">
              <span>支出类型</span>
              <select
                value={expenseTypeId}
                onChange={(event) => setExpenseTypeId(event.target.value)}
              >
                {expenseTypes.map((type) => (
                  <option key={type.id} value={type.id}>
                    {type.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          <label className="field">
            <span>{mode === 'income' ? '资产类型' : '扣减资产类型'}</span>
            <select value={assetTypeId} onChange={(event) => setAssetTypeId(event.target.value)}>
              {assetTypes.map((type) => (
                <option key={type.id} value={type.id}>
                  {type.name}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span>金额（元）</span>
            <input
              value={amount}
              inputMode="decimal"
              placeholder="0.00"
              onChange={(event) => setAmount(event.target.value)}
            />
          </label>

          <label className="field">
            <span>记录日期</span>
            <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
          </label>

          <label className="field field-wide">
            <span>备注（可选）</span>
            <input
              value={note}
              maxLength={100}
              placeholder="如：12 月工资"
              onChange={(event) => setNote(event.target.value)}
            />
          </label>
        </div>
        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
      </form>
    </Modal>
  );
}

// ------------------------------------------------------------------ 类型管理

export interface TypeSection {
  key: string;
  title: string;
  hint?: string;
  types: Array<{ id: string; name: string; builtIn: boolean }>;
  onAdd: (name: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function TypeManager({
  open,
  sections,
  onClose,
}: {
  open: boolean;
  sections: TypeSection[];
  onClose: () => void;
}) {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');

  useEffect(() => {
    if (open) {
      setDrafts({});
      setError('');
      setBusy('');
    }
  }, [open]);

  const add = async (section: TypeSection) => {
    const name = (drafts[section.key] ?? '').trim();
    const message = validateName(name, section.title);
    if (message) {
      setError(message);
      return;
    }
    setBusy(`add-${section.key}`);
    try {
      await section.onAdd(name);
      setDrafts((prev) => ({ ...prev, [section.key]: '' }));
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : '添加失败');
    } finally {
      setBusy('');
    }
  };

  const remove = async (section: TypeSection, id: string) => {
    setBusy(`delete-${id}`);
    try {
      await section.onDelete(id);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : '删除失败');
    } finally {
      setBusy('');
    }
  };

  return (
    <Modal
      open={open}
      title="管理类型"
      subtitle="内置类型不可删除；已被记录使用的类型也不能删除"
      onClose={onClose}
      width={560}
      footer={
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          完成
        </button>
      }
    >
      {sections.map((section) => (
        <section key={section.key} className="type-section">
          <div className="panel-head">
            <h3>{section.title}</h3>
            {section.hint ? <span className="muted">{section.hint}</span> : null}
          </div>
          <ul className="type-list">
            {section.types.map((type) => (
              <li key={type.id} className="type-row">
                <span>{type.name}</span>
                {type.builtIn ? (
                  <span className="badge">内置</span>
                ) : (
                  <button
                    type="button"
                    className="link-btn danger"
                    disabled={busy === `delete-${type.id}`}
                    onClick={() => remove(section, type.id)}
                  >
                    删除
                  </button>
                )}
              </li>
            ))}
          </ul>
          <div className="type-add">
            <input
              value={drafts[section.key] ?? ''}
              maxLength={20}
              placeholder={`新增${section.title}`}
              onChange={(event) =>
                setDrafts((prev) => ({ ...prev, [section.key]: event.target.value }))
              }
            />
            <button
              type="button"
              className="btn btn-secondary"
              disabled={busy === `add-${section.key}`}
              onClick={() => add(section)}
            >
              添加
            </button>
          </div>
        </section>
      ))}
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}
    </Modal>
  );
}

// ------------------------------------------------------------------ 期初余额

export function OpeningBalanceDialog({
  open,
  member,
  assetTypes,
  balances,
  onClose,
  onSubmit,
}: {
  open: boolean;
  member: Member | null;
  assetTypes: AssetType[];
  balances: OpeningBalance[];
  onClose: () => void;
  onSubmit: (entries: OpeningBalanceInput[]) => Promise<void>;
}) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open || !member) {
      return;
    }
    const next: Record<string, string> = {};
    assetTypes.forEach((type) => {
      const found = balances.find((balance) => balance.assetTypeId === type.id);
      next[type.id] = (found?.amount ?? 0).toFixed(2);
    });
    setValues(next);
    setError('');
    setBusy(false);
  }, [open, member, assetTypes, balances]);

  if (!member) {
    return null;
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const entries: OpeningBalanceInput[] = [];
    for (const type of assetTypes) {
      const raw = values[type.id] ?? '0';
      const message = validateOpeningAmount(raw, `${type.name}期初余额`);
      if (message) {
        setError(message);
        return;
      }
      entries.push({ memberId: member.id, assetTypeId: type.id, amount: Number(raw) });
    }
    setBusy(true);
    try {
      await onSubmit(entries);
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存失败');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      title={`${member.name} 的期初余额`}
      subtitle="期初余额只计入资产，不计入当月收入"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            取消
          </button>
          <button type="submit" form="opening-form" className="btn btn-primary" disabled={busy}>
            {busy ? '保存中…' : '保存'}
          </button>
        </>
      }
    >
      <form id="opening-form" className="form" onSubmit={submit}>
        <div className="opening-list">
          {assetTypes.map((type) => (
            <label key={type.id} className="opening-row">
              <span>{type.name}</span>
              <input
                value={values[type.id] ?? ''}
                inputMode="decimal"
                placeholder="0.00"
                onChange={(event) =>
                  setValues((prev) => ({ ...prev, [type.id]: event.target.value }))
                }
              />
            </label>
          ))}
        </div>
        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
      </form>
    </Modal>
  );
}
