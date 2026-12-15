import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { todayISO } from '../lib/format';
import type {
  AssetType,
  ExpenseType,
  IncomeRecord,
  Institution,
  Member,
  OpeningBalance,
} from '../types';
import {
  MemberDialog,
  OpeningBalanceDialog,
  RecordDialog,
  TypeManager,
} from './forms';
import type { TypeSection } from './forms';

const MEMBERS: Member[] = [{ id: 'm-1', name: '成员A', role: '本人' }];
const ASSET_TYPES: AssetType[] = [
  { id: 'at-fixed', name: '定期', builtIn: true, order: 1 },
  { id: 'at-demand', name: '活期', builtIn: true, order: 2 },
];
const EXPENSE_TYPES: ExpenseType[] = [{ id: 'et-food', name: '日常吃饭', builtIn: true, order: 1 }];

describe('MemberDialog', () => {
  it('空名称提交时提示错误', () => {
    const { container } = render(
      <MemberDialog open initial={null} onClose={vi.fn()} onSubmit={vi.fn()} />,
    );

    fireEvent.submit(container.querySelector('#member-form') as HTMLFormElement);

    expect(screen.getByRole('alert')).toHaveTextContent('成员名称不能为空');
  });

  it('填写名称后提交并裁剪首尾空格', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const { container } = render(
      <MemberDialog open initial={null} onClose={vi.fn()} onSubmit={onSubmit} />,
    );

    fireEvent.change(screen.getByLabelText('名称'), { target: { value: ' 成员A ' } });
    fireEvent.submit(container.querySelector('#member-form') as HTMLFormElement);

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({ name: '成员A', role: '本人' });
    });
  });

  it('角色快捷选项会填入角色', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const { container } = render(
      <MemberDialog open initial={null} onClose={vi.fn()} onSubmit={onSubmit} />,
    );

    fireEvent.change(screen.getByLabelText('名称'), { target: { value: '成员B' } });
    fireEvent.click(screen.getByRole('button', { name: '配偶' }));
    fireEvent.submit(container.querySelector('#member-form') as HTMLFormElement);

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({ name: '成员B', role: '配偶' });
    });
  });

  it('编辑时回填名称与角色', () => {
    render(
      <MemberDialog
        open
        initial={{ id: 'm-1', name: '成员B', role: '配偶' }}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
      />,
    );

    expect(screen.getByLabelText('名称')).toHaveValue('成员B');
    expect(screen.getByLabelText('角色')).toHaveValue('配偶');
  });

  it('后端错误显示在表单里', async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error('家庭成员名称已存在：成员A'));
    const { container } = render(
      <MemberDialog open initial={null} onClose={vi.fn()} onSubmit={onSubmit} />,
    );

    fireEvent.change(screen.getByLabelText('名称'), { target: { value: '成员A' } });
    fireEvent.submit(container.querySelector('#member-form') as HTMLFormElement);

    expect(await screen.findByText('家庭成员名称已存在：成员A')).toBeInTheDocument();
  });

  it('已有本人时“本人”选项禁用，默认角色为配偶', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const { container } = render(
      <MemberDialog open initial={null} hasOtherOwner onClose={vi.fn()} onSubmit={onSubmit} />,
    );

    expect(screen.getByLabelText('角色')).toHaveValue('配偶');
    expect(screen.getByRole('button', { name: '本人' })).toBeDisabled();

    fireEvent.change(screen.getByLabelText('名称'), { target: { value: '成员C' } });
    fireEvent.submit(container.querySelector('#member-form') as HTMLFormElement);

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({ name: '成员C', role: '配偶' });
    });
  });

  it('已有本人时手输“本人”会被拒绝', () => {
    const onSubmit = vi.fn();
    const { container } = render(
      <MemberDialog open initial={null} hasOtherOwner onClose={vi.fn()} onSubmit={onSubmit} />,
    );

    fireEvent.change(screen.getByLabelText('名称'), { target: { value: '成员C' } });
    fireEvent.change(screen.getByLabelText('角色'), { target: { value: '本人' } });
    fireEvent.submit(container.querySelector('#member-form') as HTMLFormElement);

    expect(screen.getByRole('alert')).toHaveTextContent('已有一位本人');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('只有编辑“本人”时才显示重置密码区', () => {
    const { rerender } = render(
      <MemberDialog
        open
        initial={{ id: 'm-1', name: '成员A', role: '本人' }}
        onResetPassword={vi.fn()}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
      />,
    );
    expect(screen.getByText('重置登录密码')).toBeInTheDocument();

    rerender(
      <MemberDialog
        open
        initial={{ id: 'm-2', name: '成员B', role: '配偶' }}
        onResetPassword={vi.fn()}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
      />,
    );
    expect(screen.queryByText('重置登录密码')).not.toBeInTheDocument();
  });

  it('重置密码要求两次输入一致', () => {
    const onResetPassword = vi.fn();
    render(
      <MemberDialog
        open
        initial={{ id: 'm-1', name: '成员A', role: '本人' }}
        onResetPassword={onResetPassword}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByLabelText('原始密码'), { target: { value: 'old-pass-123' } });
    fireEvent.change(screen.getByLabelText('新密码'), { target: { value: 'new-pass-456' } });
    fireEvent.change(screen.getByLabelText('确认新密码'), { target: { value: 'new-pass-789' } });
    fireEvent.click(screen.getByRole('button', { name: '重置密码' }));

    expect(screen.getByRole('alert')).toHaveTextContent('两次输入的新密码不一致');
    expect(onResetPassword).not.toHaveBeenCalled();
  });
});

describe('RecordDialog', () => {
  it('收入：默认成员/类型/日期，提交金额为数字', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const { container } = render(
      <RecordDialog
        open
        mode="income"
        members={MEMBERS}
        assetTypes={ASSET_TYPES}
        expenseTypes={EXPENSE_TYPES}
        initial={null}
        defaultMemberId="m-1"
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    fireEvent.change(screen.getByLabelText('金额（元）'), { target: { value: '100.5' } });
    fireEvent.submit(container.querySelector('#record-form') as HTMLFormElement);

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        memberId: 'm-1',
        institutionId: null,
        assetTypeId: 'at-fixed',
        amount: 100.5,
        date: todayISO(),
        note: '',
      });
    });
  });

  it('支出：必须带支出类型与扣减资产类型', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const { container } = render(
      <RecordDialog
        open
        mode="expense"
        members={MEMBERS}
        assetTypes={ASSET_TYPES}
        expenseTypes={EXPENSE_TYPES}
        initial={null}
        defaultMemberId="m-1"
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    fireEvent.change(screen.getByLabelText('金额（元）'), { target: { value: '50' } });
    fireEvent.change(screen.getByLabelText('备注（可选）'), { target: { value: '午饭' } });
    fireEvent.submit(container.querySelector('#record-form') as HTMLFormElement);

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        memberId: 'm-1',
        institutionId: null,
        assetTypeId: 'at-fixed',
        expenseTypeId: 'et-food',
        amount: 50,
        date: todayISO(),
        note: '午饭',
      });
    });
  });

  it('收入选择金融机构后随表单提交', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const bank: Institution = { id: 'inst-1', name: '招商银行', order: 1 };
    const { container } = render(
      <RecordDialog
        open
        mode="income"
        members={MEMBERS}
        assetTypes={ASSET_TYPES}
        expenseTypes={EXPENSE_TYPES}
        institutions={[bank]}
        initial={null}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    expect(screen.getByLabelText('金融机构')).toHaveValue('inst-1');
    fireEvent.change(screen.getByLabelText('金额（元）'), { target: { value: '10' } });
    fireEvent.submit(container.querySelector('#record-form') as HTMLFormElement);

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ institutionId: 'inst-1' }));
    });
  });

  it('金额为空时按 0 提交，不提示', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const { container } = render(
      <RecordDialog
        open
        mode="income"
        members={MEMBERS}
        assetTypes={ASSET_TYPES}
        expenseTypes={EXPENSE_TYPES}
        initial={null}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    fireEvent.submit(container.querySelector('#record-form') as HTMLFormElement);

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        memberId: 'm-1',
        institutionId: null,
        assetTypeId: 'at-fixed',
        amount: 0,
        date: todayISO(),
        note: '',
      });
    });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('输入 0 时按 0 提交', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const { container } = render(
      <RecordDialog
        open
        mode="income"
        members={MEMBERS}
        assetTypes={ASSET_TYPES}
        expenseTypes={EXPENSE_TYPES}
        initial={null}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    fireEvent.change(screen.getByLabelText('金额（元）'), { target: { value: '0' } });
    fireEvent.submit(container.querySelector('#record-form') as HTMLFormElement);

    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ amount: 0 })));
  });

  it('输入时过滤文字、负号并限制两位小数', () => {
    render(
      <RecordDialog
        open
        mode="income"
        members={MEMBERS}
        assetTypes={ASSET_TYPES}
        expenseTypes={EXPENSE_TYPES}
        initial={null}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
      />,
    );

    const input = screen.getByLabelText('金额（元）');
    fireEvent.change(input, { target: { value: 'abc-12.345' } });
    expect(input).toHaveValue('12.34');

    fireEvent.change(input, { target: { value: '12.3.4' } });
    expect(input).toHaveValue('12.34');

    fireEvent.change(input, { target: { value: '-5' } });
    expect(input).toHaveValue('5');
  });

  it('金额框聚焦时隐藏 0.00，失焦后恢复占位', () => {
    render(
      <RecordDialog
        open
        mode="income"
        members={MEMBERS}
        assetTypes={ASSET_TYPES}
        expenseTypes={EXPENSE_TYPES}
        initial={null}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
      />,
    );

    const input = screen.getByLabelText('金额（元）');
    expect(input).toHaveAttribute('placeholder', '0.00');

    fireEvent.focus(input);
    expect(input).toHaveAttribute('placeholder', '');

    fireEvent.blur(input);
    expect(input).toHaveAttribute('placeholder', '0.00');
  });

  it('输入 0 后失焦回到 placeholder', () => {
    render(
      <RecordDialog
        open
        mode="income"
        members={MEMBERS}
        assetTypes={ASSET_TYPES}
        expenseTypes={EXPENSE_TYPES}
        initial={null}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
      />,
    );

    const input = screen.getByLabelText('金额（元）');
    fireEvent.change(input, { target: { value: '0' } });
    expect(input).toHaveValue('0');

    fireEvent.blur(input);
    expect(input).toHaveValue('');
    expect(input).toHaveAttribute('placeholder', '0.00');
  });

  it('编辑金额为 0 的记录时显示 placeholder', () => {
    const zeroRecord: IncomeRecord = {
      id: 'in-zero',
      memberId: 'm-1',
      institutionId: null,
      assetTypeId: 'at-fixed',
      amount: 0,
      date: '2026-12-01',
      note: '',
    };
    render(
      <RecordDialog
        open
        mode="income"
        members={MEMBERS}
        assetTypes={ASSET_TYPES}
        expenseTypes={EXPENSE_TYPES}
        initial={zeroRecord}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
      />,
    );

    const input = screen.getByLabelText('金额（元）');
    expect(input).toHaveValue('');
    expect(input).toHaveAttribute('placeholder', '0.00');
  });

  it('计算器结果为 0 时金额回到 placeholder', () => {
    render(
      <RecordDialog
        open
        mode="income"
        members={MEMBERS}
        assetTypes={ASSET_TYPES}
        expenseTypes={EXPENSE_TYPES}
        initial={null}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: '计算器' }));
    fireEvent.click(screen.getByRole('button', { name: '2' }));
    fireEvent.click(screen.getByRole('button', { name: '减' }));
    fireEvent.click(screen.getByRole('button', { name: '2' }));
    fireEvent.click(screen.getByRole('button', { name: '等于' }));
    fireEvent.click(screen.getByRole('button', { name: '确认填入' }));

    const input = screen.getByLabelText('金额（元）');
    expect(input).toHaveValue('');
    expect(input).toHaveAttribute('placeholder', '0.00');
  });

  it('计算器确认后把结果填入金额', () => {
    render(
      <RecordDialog
        open
        mode="income"
        members={MEMBERS}
        assetTypes={ASSET_TYPES}
        expenseTypes={EXPENSE_TYPES}
        initial={null}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: '计算器' }));
    fireEvent.click(screen.getByRole('button', { name: '2' }));
    fireEvent.click(screen.getByRole('button', { name: '加' }));
    fireEvent.click(screen.getByRole('button', { name: '3' }));
    fireEvent.click(screen.getByRole('button', { name: '等于' }));
    fireEvent.click(screen.getByRole('button', { name: '确认填入' }));

    expect(screen.getByLabelText('金额（元）')).toHaveValue('5.00');
    expect(screen.queryByRole('group', { name: '计算器' })).not.toBeInTheDocument();
  });

  it('编辑时回填记录字段', () => {
    render(
      <RecordDialog
        open
        mode="expense"
        members={MEMBERS}
        assetTypes={ASSET_TYPES}
        expenseTypes={EXPENSE_TYPES}
        initial={{
          id: 'ex-1',
          memberId: 'm-1',
          expenseTypeId: 'et-food',
          assetTypeId: 'at-demand',
          amount: 25.5,
          date: '2026-12-02',
          note: '午饭',
        }}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
      />,
    );

    expect(screen.getByLabelText('金额（元）')).toHaveValue('25.50');
    expect(screen.getByLabelText('记录日期年')).toHaveValue('2026');
    expect(screen.getByLabelText('记录日期月')).toHaveValue('12');
    expect(screen.getByLabelText('记录日期日')).toHaveValue('2');
    expect(screen.getByLabelText('备注（可选）')).toHaveValue('午饭');
  });
});

describe('TypeManager', () => {
  const customType = { id: 'at-stock', name: '股票', builtIn: false };

  function section(overrides: Partial<TypeSection> = {}): TypeSection {
    return {
      key: 'asset',
      title: '资产类型',
      types: [{ id: 'at-fixed', name: '定期', builtIn: true }, customType],
      onAdd: vi.fn().mockResolvedValue(undefined),
      onDelete: vi.fn().mockResolvedValue(undefined),
      ...overrides,
    };
  }

  it('内置类型不可删除，自定义类型可删除', async () => {
    const config = section();
    render(<TypeManager open sections={[config]} onClose={vi.fn()} />);

    expect(screen.getByText('内置')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: '删除' })).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: '删除' }));
    await waitFor(() => expect(config.onDelete).toHaveBeenCalledWith('at-stock'));
  });

  it('添加类型并清空输入', async () => {
    const config = section();
    render(<TypeManager open sections={[config]} onClose={vi.fn()} />);

    const input = screen.getByPlaceholderText('新增资产类型');
    fireEvent.change(input, { target: { value: '黄金' } });
    fireEvent.click(screen.getByRole('button', { name: '添加' }));

    await waitFor(() => expect(config.onAdd).toHaveBeenCalledWith('黄金'));
    expect(input).toHaveValue('');
  });

  it('空名称不调用接口并提示', async () => {
    const config = section();
    render(<TypeManager open sections={[config]} onClose={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: '添加' }));

    expect(screen.getByRole('alert')).toHaveTextContent('资产类型不能为空');
    expect(config.onAdd).not.toHaveBeenCalled();
  });

  it('后端错误显示在弹窗内', async () => {
    const config = section({
      onAdd: vi.fn().mockRejectedValue(new Error('类型名称已存在：黄金')),
    });
    render(<TypeManager open sections={[config]} onClose={vi.fn()} />);

    fireEvent.change(screen.getByPlaceholderText('新增资产类型'), {
      target: { value: '黄金' },
    });
    fireEvent.click(screen.getByRole('button', { name: '添加' }));

    expect(await screen.findByText('类型名称已存在：黄金')).toBeInTheDocument();
  });
});

describe('OpeningBalanceDialog', () => {
  const balances: OpeningBalance[] = [{ memberId: 'm-1', assetTypeId: 'at-fixed', amount: 100 }];

  it('回填已有余额，提交所有资产类型', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const { container } = render(
      <OpeningBalanceDialog
        open
        member={MEMBERS[0]}
        assetTypes={ASSET_TYPES}
        balances={balances}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    expect(screen.getByLabelText('定期')).toHaveValue('100.00');
    expect(screen.getByLabelText('活期')).toHaveValue('');
    expect(screen.getByLabelText('活期')).toHaveAttribute('placeholder', '0.00');

    fireEvent.change(screen.getByLabelText('活期'), { target: { value: '50' } });
    fireEvent.submit(container.querySelector('#opening-form') as HTMLFormElement);

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith([
        { memberId: 'm-1', institutionId: null, assetTypeId: 'at-fixed', amount: 100 },
        { memberId: 'm-1', institutionId: null, assetTypeId: 'at-demand', amount: 50 },
      ]);
    });
  });

  it('超出上限的期初金额不提交', () => {
    const onSubmit = vi.fn();
    const { container } = render(
      <OpeningBalanceDialog
        open
        member={MEMBERS[0]}
        assetTypes={ASSET_TYPES}
        balances={[]}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    fireEvent.change(screen.getByLabelText('定期'), { target: { value: '9999999999999' } });
    fireEvent.submit(container.querySelector('#opening-form') as HTMLFormElement);

    expect(screen.getByRole('alert')).toHaveTextContent('定期期初余额超出上限');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('期初金额 0 显示 placeholder，聚焦隐藏、失焦恢复', () => {
    render(
      <OpeningBalanceDialog
        open
        member={MEMBERS[0]}
        assetTypes={ASSET_TYPES}
        balances={[{ memberId: 'm-1', assetTypeId: 'at-fixed', amount: 0 }]}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
      />,
    );

    const input = screen.getByLabelText('定期');
    expect(input).toHaveValue('');
    expect(input).toHaveAttribute('placeholder', '0.00');

    fireEvent.focus(input);
    expect(input).toHaveAttribute('placeholder', '');

    fireEvent.change(input, { target: { value: '0' } });
    fireEvent.blur(input);
    expect(input).toHaveValue('');
    expect(input).toHaveAttribute('placeholder', '0.00');
  });

  it('按选择的金融机构保存期初余额', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const bank: Institution = { id: 'inst-1', name: '招商银行', order: 1 };
    const { container } = render(
      <OpeningBalanceDialog
        open
        member={MEMBERS[0]}
        assetTypes={ASSET_TYPES}
        institutions={[bank]}
        balances={[]}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    expect(screen.getByLabelText('金融机构')).toHaveValue('inst-1');
    fireEvent.change(screen.getByLabelText('定期'), { target: { value: '500' } });
    fireEvent.submit(container.querySelector('#opening-form') as HTMLFormElement);

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith([
        { memberId: 'm-1', institutionId: 'inst-1', assetTypeId: 'at-fixed', amount: 500 },
        { memberId: 'm-1', institutionId: 'inst-1', assetTypeId: 'at-demand', amount: 0 },
      ]);
    });
  });

  it('没有成员时不渲染', () => {
    const { container } = render(
      <OpeningBalanceDialog
        open
        member={null}
        assetTypes={ASSET_TYPES}
        balances={[]}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
      />,
    );

    expect(container).toBeEmptyDOMElement();
  });
});
