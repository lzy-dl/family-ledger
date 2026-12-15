import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DateSelects, MemberTabs } from './filters';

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

describe('DateSelects', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 13));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('渲染年 / 月 / 日三个下拉，年份默认只有 2026', () => {
    render(<DateSelects value="2026-12-13" onChange={vi.fn()} />);

    expect(screen.getByRole('group', { name: '日期' })).toBeInTheDocument();
    expect(screen.getByLabelText('日期年')).toHaveValue('2026');
    expect(screen.getByLabelText('日期月')).toHaveValue('12');
    expect(screen.getByLabelText('日期日')).toHaveValue('13');
    expect(screen.getAllByRole('option', { name: /^2026 年$/ })).toHaveLength(1);
  });

  it('range 模式：切到过去的月自动落到月末', () => {
    const onChange = vi.fn();
    render(
      <DateSelects
        value="2026-12-12"
        onChange={onChange}
        mode="range"
        currentDay={12}
        currentMonthMaxDay={13}
      />,
    );

    fireEvent.change(screen.getByLabelText('日期月'), { target: { value: '11' } });

    expect(onChange).toHaveBeenCalledWith('2026-11-30');
  });

  it('range 模式：切回当月落到 currentDay', () => {
    const onChange = vi.fn();
    render(
      <DateSelects
        value="2026-11-30"
        onChange={onChange}
        mode="range"
        currentDay={12}
        currentMonthMaxDay={13}
      />,
    );

    fireEvent.change(screen.getByLabelText('日期月'), { target: { value: '12' } });

    expect(onChange).toHaveBeenCalledWith('2026-12-12');
  });

  it('只改日时其它字段不变', () => {
    const onChange = vi.fn();
    render(<DateSelects value="2026-12-13" onChange={onChange} mode="range" currentMonthMaxDay={13} />);

    fireEvent.change(screen.getByLabelText('日期日'), { target: { value: '5' } });

    expect(onChange).toHaveBeenCalledWith('2026-12-05');
  });

  it('date 模式：切月时把日夹到该月实际天数', () => {
    const onChange = vi.fn();
    render(<DateSelects value="2026-12-31" onChange={onChange} mode="date" />);

    fireEvent.change(screen.getByLabelText('日期月'), { target: { value: '2' } });

    expect(onChange).toHaveBeenCalledWith('2026-02-28');
  });

  it('当月超过上限的日期不出现在下拉里', () => {
    render(<DateSelects value="2026-12-13" onChange={vi.fn()} mode="range" currentMonthMaxDay={13} />);

    const dayOptions = screen.getByLabelText('日期日').querySelectorAll('option');
    expect(dayOptions).toHaveLength(13);
  });

  it('maxDate 限制月份与日不越过上限', () => {
    render(
      <DateSelects value="2026-06-10" onChange={vi.fn()} mode="date" maxDate="2026-06-15" />,
    );

    expect(screen.getByLabelText('日期月').querySelectorAll('option')).toHaveLength(6);
    expect(screen.getByLabelText('日期日').querySelectorAll('option')).toHaveLength(15);
  });

  it('maxDate 落在当月时只列到今天', () => {
    render(
      <DateSelects value="2026-12-05" onChange={vi.fn()} mode="date" maxDate="2026-12-13" />,
    );

    expect(screen.getByLabelText('日期日').querySelectorAll('option')).toHaveLength(13);
  });
});
