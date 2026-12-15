import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Calculator } from './Calculator';

describe('Calculator', () => {
  it('计算 2+3×4 后确认填入 14', () => {
    const onConfirm = vi.fn();
    render(<Calculator onConfirm={onConfirm} />);

    fireEvent.click(screen.getByRole('button', { name: '2' }));
    fireEvent.click(screen.getByRole('button', { name: '加' }));
    fireEvent.click(screen.getByRole('button', { name: '3' }));
    fireEvent.click(screen.getByRole('button', { name: '乘' }));
    fireEvent.click(screen.getByRole('button', { name: '4' }));
    fireEvent.click(screen.getByRole('button', { name: '等于' }));

    expect(screen.getByText('14.00')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '确认填入' }));

    expect(onConfirm).toHaveBeenCalledWith(14);
  });

  it('除数为 0 时提示且不能确认', () => {
    render(<Calculator onConfirm={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: '1' }));
    fireEvent.click(screen.getByRole('button', { name: '除' }));
    fireEvent.click(screen.getByRole('button', { name: '0' }));
    fireEvent.click(screen.getByRole('button', { name: '等于' }));

    expect(screen.getByRole('alert')).toHaveTextContent('表达式无效或除数为 0');
    expect(screen.getByRole('button', { name: '确认填入' })).toBeDisabled();
  });

  it('结果为负数时提示且不能确认', () => {
    render(<Calculator onConfirm={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: '2' }));
    fireEvent.click(screen.getByRole('button', { name: '减' }));
    fireEvent.click(screen.getByRole('button', { name: '5' }));
    fireEvent.click(screen.getByRole('button', { name: '等于' }));

    expect(screen.getByRole('alert')).toHaveTextContent('结果不能为负数');
    expect(screen.getByRole('button', { name: '确认填入' })).toBeDisabled();
  });

  it('从当前金额开始计算', () => {
    render(<Calculator initial="10.50" onConfirm={vi.fn()} />);

    expect(screen.getByText('10.50')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '加' }));
    fireEvent.click(screen.getByRole('button', { name: '2' }));
    fireEvent.click(screen.getByRole('button', { name: '等于' }));

    expect(screen.getByText('12.50')).toBeInTheDocument();
  });

  it('清空与退格', () => {
    render(<Calculator onConfirm={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: '1' }));
    fireEvent.click(screen.getByRole('button', { name: '2' }));
    fireEvent.click(screen.getByRole('button', { name: '退格' }));
    expect(screen.getByText('1', { selector: '.calc-expression' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '清空' }));
    expect(screen.getByText('0', { selector: '.calc-expression' })).toBeInTheDocument();
  });
});
