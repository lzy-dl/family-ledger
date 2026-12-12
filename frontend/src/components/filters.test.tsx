import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MemberTabs, MonthFilter } from './filters';

const MEMBERS = [
  { id: 'm-1', name: '成员A', role: '本人' },
  { id: 'm-2', name: '成员B', role: '配偶' },
];

describe('MemberTabs', () => {
  it('渲染成员分页并标记选中项', () => {
    render(<MemberTabs members={MEMBERS} activeId="m-2" onChange={vi.fn()} />);

    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(2);
    expect(screen.getByRole('tab', { name: '成员A' })).toHaveAttribute('aria-selected', 'false');
    expect(screen.getByRole('tab', { name: '成员B' })).toHaveAttribute('aria-selected', 'true');
  });

  it('点击切换成员', () => {
    const onChange = vi.fn();
    render(<MemberTabs members={MEMBERS} activeId="m-1" onChange={onChange} />);

    fireEvent.click(screen.getByRole('tab', { name: '成员B' }));

    expect(onChange).toHaveBeenCalledWith('m-2');
  });

  it('没有成员时不渲染', () => {
    const { container } = render(<MemberTabs members={[]} activeId={null} onChange={vi.fn()} />);

    expect(container).toBeEmptyDOMElement();
  });
});

describe('MonthFilter', () => {
  it('渲染月份选项并回传选择值', () => {
    const onChange = vi.fn();
    render(
      <MonthFilter value="2026-12" months={['2026-12', '2026-11']} onChange={onChange} />,
    );

    expect(screen.getByRole('option', { name: '2026年12月' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: '2026年11月' })).toBeInTheDocument();

    fireEvent.change(screen.getByRole('combobox'), { target: { value: '2026-11' } });
    expect(onChange).toHaveBeenCalledWith('2026-11');

    fireEvent.change(screen.getByRole('combobox'), { target: { value: '' } });
    expect(onChange).toHaveBeenCalledWith('');
  });
});
