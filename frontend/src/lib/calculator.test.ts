import { describe, expect, it } from 'vitest';
import { evaluateExpression, formatMoneyValue, roundMoney } from './calculator';

describe('evaluateExpression', () => {
  it('支持加减乘除与优先级', () => {
    expect(evaluateExpression('2+3')).toBe(5);
    expect(evaluateExpression('2+3×4')).toBe(14);
    expect(evaluateExpression('10÷4')).toBe(2.5);
    expect(evaluateExpression('10-2-3')).toBe(5);
    expect(evaluateExpression('2×3+4×5')).toBe(26);
  });

  it('支持小数', () => {
    expect(evaluateExpression('0.1+0.2')).toBeCloseTo(0.3, 10);
    expect(evaluateExpression('1.5×2')).toBe(3);
  });

  it('除数为 0 或表达式非法时返回 null', () => {
    expect(evaluateExpression('1÷0')).toBeNull();
    expect(evaluateExpression('2+')).toBeNull();
    expect(evaluateExpression('abc')).toBeNull();
    expect(evaluateExpression('1.2.3')).toBeNull();
    expect(evaluateExpression('')).toBeNull();
  });

  it('允许减法得到负数', () => {
    expect(evaluateExpression('2-5')).toBe(-3);
  });
});

describe('money helpers', () => {
  it('四舍五入到两位小数', () => {
    expect(roundMoney(1 / 3)).toBe(0.33);
    expect(roundMoney(2.005)).toBe(2.01);
  });

  it('格式化固定两位小数', () => {
    expect(formatMoneyValue(14)).toBe('14.00');
    expect(formatMoneyValue(0.3)).toBe('0.30');
  });
});
