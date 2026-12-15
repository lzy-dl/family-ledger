import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { formatMoneyValue } from '../lib/calculator';
import { todayISO } from '../lib/format';
import {
  isZeroAmount,
  sanitizeAmountInput,
  validateDate,
  validateName,
  validateNote,
  validateOpeningAmount,
  validateRecordAmount,
} from '../lib/validation';
import type {
  AssetType,
  ExpenseInput,
  ExpenseRecord,
  ExpenseType,
  IncomeInput,
  IncomeRecord,
  Institution,
  Member,
  MemberInput,
  OpeningBalance,
  OpeningBalanceInput,
} from '../types';
import { Calculator } from './Calculator';
import { DateSelects } from './filters';
import { Modal } from './ui';

const ROLE_PRESETS = ['本人', '配偶', '子女', '父母', '其他'];
const EMPTY_INSTITUTIONS: Institution[] = [];

// ------------------------------------------------------------------ 成员

export function MemberDialog({
  open,
  initial,
  hasOtherOwner = false,
  onResetPassword,
  onClose,
  onSubmit,
}: {
  open: boolean;
  initial: Member | null;
  hasOtherOwner?: boolean;
  onResetPassword?: (originalPassword: string, newPassword: string) => Promise<void>;
  onClose: () => void;
  onSubmit: (input: MemberInput) => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [role, setRole] = useState('本人');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [originalPassword, setOriginalPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }
    setName(initial?.name ?? '');
    setRole(initial?.role ?? (hasOtherOwner ? '配偶' : '本人'));
    setError('');
    setBusy(false);
    setOriginalPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPasswordError('');
    setPasswordBusy(false);
  }, [open, initial, hasOtherOwner]);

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
    if (role.trim() === '本人' && hasOtherOwner) {
      setError('已有一位本人，请先修改或删除原本人');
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

  const resetPassword = async () => {
    if (!onResetPassword) {
      return;
    }
    if (!originalPassword || !newPassword || !confirmPassword) {
      setPasswordError('请填写原始密码、新密码与确认新密码');
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError('新密码至少 8 位');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('两次输入的新密码不一致');
      return;
    }
    if (newPassword === originalPassword) {
      setPasswordError('新密码不能与原密码相同');
      return;
    }
    setPasswordBusy(true);
    setPasswordError('');
    try {
      await onResetPassword(originalPassword, newPassword);
      setOriginalPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : '重置密码失败');
    } finally {
      setPasswordBusy(false);
    }
  };

  const showPasswordActions =
    Boolean(initial) && initial?.role === '本人' && role.trim() === '本人' && Boolean(onResetPassword);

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
          {ROLE_PRESETS.map((preset) => {
            const ownerDisabled = preset === '本人' && hasOtherOwner;
            return (
              <button
                key={preset}
                type="button"
                className={`chip${role === preset ? ' active' : ''}`}
                disabled={ownerDisabled}
                title={ownerDisabled ? '已有一位本人，请先修改或删除原本人' : undefined}
                onClick={() => setRole(preset)}
              >
                {preset}
              </button>
            );
          })}
        </div>
        <p className="form-hint">
          角色最多 20 个字符，同名成员会被拒绝。{hasOtherOwner ? '“本人”只能有一位。' : ''}
        </p>

        {showPasswordActions ? (
          <div className="password-reset">
            <p className="password-reset-title">重置登录密码</p>
            <label className="field">
              <span>原始密码</span>
              <input
                type="password"
                value={originalPassword}
                autoComplete="current-password"
                onChange={(event) => setOriginalPassword(event.target.value)}
              />
            </label>
            <label className="field">
              <span>新密码</span>
              <input
                type="password"
                value={newPassword}
                autoComplete="new-password"
                onChange={(event) => setNewPassword(event.target.value)}
              />
            </label>
            <label className="field">
              <span>确认新密码</span>
              <input
                type="password"
                value={confirmPassword}
                autoComplete="new-password"
                onChange={(event) => setConfirmPassword(event.target.value)}
              />
            </label>
            {passwordError ? (
              <p className="form-error" role="alert">
                {passwordError}
              </p>
            ) : null}
            <button
              type="button"
              className="btn btn-secondary"
              disabled={passwordBusy}
              onClick={resetPassword}
            >
              {passwordBusy ? '重置中…' : '重置密码'}
            </button>
          </div>
        ) : null}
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
  institutions = EMPTY_INSTITUTIONS,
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
  institutions?: Institution[];
  initial: IncomeRecord | ExpenseRecord | null;
  defaultMemberId?: string;
  onClose: () => void;
  onSubmit: (input: IncomeInput | ExpenseInput) => Promise<void>;
}) {
  const [memberId, setMemberId] = useState('');
  const [institutionId, setInstitutionId] = useState('');
  const [assetTypeId, setAssetTypeId] = useState('');
  const [expenseTypeId, setExpenseTypeId] = useState('');
  const [amount, setAmount] = useState('');
  const [amountFocused, setAmountFocused] = useState(false);
  const [calculatorOpen, setCalculatorOpen] = useState(false);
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
    setInstitutionId(
      initial ? (initial.institutionId ?? '') : (institutions[0]?.id ?? ''),
    );
    setAssetTypeId(initial?.assetTypeId ?? assetTypes[0]?.id ?? '');
    setExpenseTypeId(expenseInitial?.expenseTypeId ?? expenseTypes[0]?.id ?? '');
    setAmount(initial && initial.amount !== 0 ? initial.amount.toFixed(2) : '');
    setAmountFocused(false);
    setCalculatorOpen(false);
    setDate(initial?.date ?? todayISO());
    setNote(initial?.note ?? '');
    setError('');
    setBusy(false);
  }, [open, mode, initial, defaultMemberId, members, assetTypes, expenseTypes, institutions]);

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
    const normalizedAmount = amount.trim().replace(/\.$/, '');
    const amountError = validateRecordAmount(
      normalizedAmount,
      mode === 'income' ? '收入金额' : '支出金额',
    );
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
        institutionId: institutionId || null,
        assetTypeId,
        amount: normalizedAmount === '' ? 0 : Number(normalizedAmount),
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
            <span>金融机构</span>
            <select
              value={institutionId}
              onChange={(event) => setInstitutionId(event.target.value)}
            >
              <option value="">未指定</option>
              {institutions.map((institution) => (
                <option key={institution.id} value={institution.id}>
                  {institution.name}
                </option>
              ))}
            </select>
          </label>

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

          <div className="field">
            <div className="field-head">
              <label htmlFor="record-amount">金额（元）</label>
              <button
                type="button"
                className="link-btn calc-toggle"
                aria-expanded={calculatorOpen}
                onClick={() => setCalculatorOpen((open) => !open)}
              >
                计算器
              </button>
            </div>
            <input
              id="record-amount"
              value={amount}
              inputMode="decimal"
              placeholder={amountFocused ? '' : '0.00'}
              onChange={(event) => setAmount(sanitizeAmountInput(event.target.value))}
              onFocus={() => setAmountFocused(true)}
              onBlur={() => {
                setAmountFocused(false);
                setAmount((prev) => {
                  const next = prev.replace(/\.$/, '');
                  return isZeroAmount(next) ? '' : next;
                });
              }}
            />
            {calculatorOpen ? (
              <Calculator
                initial={amount}
                onClose={() => setCalculatorOpen(false)}
                onConfirm={(value) => {
                  setAmount(value === 0 ? '' : formatMoneyValue(value));
                  setCalculatorOpen(false);
                  setError('');
                }}
              />
            ) : null}
          </div>

          <div className="field">
            <span>记录日期</span>
            <DateSelects
              value={date}
              onChange={setDate}
              mode="date"
              maxDate={todayISO()}
              label="记录日期"
            />
          </div>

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
  title = '管理类型',
  subtitle = '内置类型不可删除；已被记录使用的类型也不能删除',
}: {
  open: boolean;
  sections: TypeSection[];
  onClose: () => void;
  title?: string;
  subtitle?: string;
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
      title={title}
      subtitle={subtitle}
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
  institutions = EMPTY_INSTITUTIONS,
  balances,
  onClose,
  onSubmit,
}: {
  open: boolean;
  member: Member | null;
  assetTypes: AssetType[];
  institutions?: Institution[];
  balances: OpeningBalance[];
  onClose: () => void;
  onSubmit: (entries: OpeningBalanceInput[]) => Promise<void>;
}) {
  const [institutionId, setInstitutionId] = useState('');
  const [values, setValues] = useState<Record<string, string>>({});
  const [focusedTypeId, setFocusedTypeId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const buildValues = (selectedInstitutionId: string) => {
    const next: Record<string, string> = {};
    assetTypes.forEach((type) => {
      const found = balances.find(
        (balance) =>
          balance.assetTypeId === type.id &&
          (balance.institutionId ?? '') === selectedInstitutionId,
      );
      next[type.id] = found && found.amount !== 0 ? found.amount.toFixed(2) : '';
    });
    return next;
  };

  useEffect(() => {
    if (!open || !member) {
      return;
    }
    const firstWithInstitution = balances.find((balance) => balance.institutionId);
    let selected = '';
    if (firstWithInstitution?.institutionId) {
      selected = firstWithInstitution.institutionId;
    } else if (balances.some((balance) => !balance.institutionId)) {
      selected = '';
    } else {
      selected = institutions[0]?.id ?? '';
    }
    setInstitutionId(selected);
    setValues(buildValues(selected));
    setError('');
    setBusy(false);
    // buildValues 依赖 balances/assetTypes，这里按打开状态重新计算即可
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, member, assetTypes, institutions, balances]);

  if (!member) {
    return null;
  }

  const changeInstitution = (value: string) => {
    setInstitutionId(value);
    setValues(buildValues(value));
    setError('');
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const entries: OpeningBalanceInput[] = [];
    for (const type of assetTypes) {
      const rawInput = (values[type.id] ?? '').trim().replace(/\.$/, '');
      const raw = rawInput || '0';
      const message = validateOpeningAmount(raw, `${type.name}期初余额`);
      if (message) {
        setError(message);
        return;
      }
      entries.push({
        memberId: member.id,
        institutionId: institutionId || null,
        assetTypeId: type.id,
        amount: Number(raw),
      });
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
      subtitle="按金融机构填写；期初余额只计入资产，不计入当月收入"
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
        <label className="field">
          <span>金融机构</span>
          <select value={institutionId} onChange={(event) => changeInstitution(event.target.value)}>
            <option value="">未分配</option>
            {institutions.map((institution) => (
              <option key={institution.id} value={institution.id}>
                {institution.name}
              </option>
            ))}
          </select>
        </label>
        <p className="form-hint">选择机构后，填写该机构下各资产类型的期初余额。</p>

        <div className="opening-list">
          {assetTypes.map((type) => (
            <label key={type.id} className="opening-row">
              <span>{type.name}</span>
              <input
                value={values[type.id] ?? ''}
                inputMode="decimal"
                placeholder={focusedTypeId === type.id ? '' : '0.00'}
                onFocus={() => setFocusedTypeId(type.id)}
                onBlur={() => {
                  setFocusedTypeId(null);
                  setValues((prev) => {
                    const next = (prev[type.id] ?? '').replace(/\.$/, '');
                    return { ...prev, [type.id]: isZeroAmount(next) ? '' : next };
                  });
                }}
                onChange={(event) =>
                  setValues((prev) => ({
                    ...prev,
                    [type.id]: sanitizeAmountInput(event.target.value),
                  }))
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
