import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { todayISO } from '../lib/format';
import type { AssetType, ExpenseType, Member, OpeningBalance } from '../types';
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
        assetTypeId: 'at-fixed',
        expenseTypeId: 'et-food',
        amount: 50,
        date: todayISO(),
        note: '午饭',
      });
    });
  });

  it('金额为空时提示且不提交', () => {
    const onSubmit = vi.fn();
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

    expect(screen.getByRole('alert')).toHaveTextContent('收入金额不能为空');
    expect(onSubmit).not.toHaveBeenCalled();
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
    expect(screen.getByLabelText('记录日期')).toHaveValue('2026-12-02');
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
    expect(screen.getByLabelText('活期')).toHaveValue('0.00');

    fireEvent.change(screen.getByLabelText('活期'), { target: { value: '50' } });
    fireEvent.submit(container.querySelector('#opening-form') as HTMLFormElement);

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith([
        { memberId: 'm-1', assetTypeId: 'at-fixed', amount: 100 },
        { memberId: 'm-1', assetTypeId: 'at-demand', amount: 50 },
      ]);
    });
  });

  it('非法金额不提交', () => {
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

    fireEvent.change(screen.getByLabelText('定期'), { target: { value: '1.234' } });
    fireEvent.submit(container.querySelector('#opening-form') as HTMLFormElement);

    expect(screen.getByRole('alert')).toHaveTextContent('定期期初余额格式不正确，最多两位小数');
    expect(onSubmit).not.toHaveBeenCalled();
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
