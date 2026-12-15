import { describe, expect, it } from 'vitest';
import {
  sanitizeAmountInput,
  validateAmount,
  validateDate,
  validateName,
  validateNote,
  validateOpeningAmount,
  validateRecordAmount,
} from './validation';

describe('validateAmount', () => {
  it('空值与非数字被拒绝', () => {
    expect(validateAmount('')).toBe('金额不能为空');
    expect(validateAmount('   ')).toBe('金额不能为空');
    expect(validateAmount('abc')).toContain('格式不正确');
    expect(validateAmount('1,000')).toContain('格式不正确');
    expect(validateAmount('1e3')).toContain('格式不正确');
  });

  it('零与负数被拒绝', () => {
    expect(validateAmount('0')).toBe('金额必须大于 0');
    expect(validateAmount('0.00')).toBe('金额必须大于 0');
    expect(validateAmount('-1')).toContain('格式不正确');
  });

  it('超过两位小数被拒绝', () => {
    expect(validateAmount('1.234')).toContain('两位小数');
    expect(validateAmount('0.001')).toContain('两位小数');
  });

  it('上限边界', () => {
    expect(validateAmount('999999999999.99')).toBeNull();
    expect(validateAmount('1000000000000.00')).toBe('金额超出上限 999999999999.99');
  });

  it('合法金额通过', () => {
    expect(validateAmount('1')).toBeNull();
    expect(validateAmount('0.01')).toBeNull();
    expect(validateAmount('100.10')).toBeNull();
    expect(validateAmount(' 250.5 ')).toBeNull();
  });

  it('支持自定义字段名', () => {
    expect(validateAmount('', '收入金额')).toBe('收入金额不能为空');
  });
});

describe('validateOpeningAmount', () => {
  it('允许 0', () => {
    expect(validateOpeningAmount('0')).toBeNull();
    expect(validateOpeningAmount('0.00')).toBeNull();
  });

  it('仍拒绝负数与三位小数', () => {
    expect(validateOpeningAmount('-0.01')).toContain('格式不正确');
    expect(validateOpeningAmount('1.234')).toContain('两位小数');
  });
});

describe('validateRecordAmount', () => {
  it('空值与 0 都允许（空值按 0 记录）', () => {
    expect(validateRecordAmount('')).toBeNull();
    expect(validateRecordAmount('   ')).toBeNull();
    expect(validateRecordAmount('0')).toBeNull();
    expect(validateRecordAmount('0.00')).toBeNull();
    expect(validateRecordAmount('0.')).toBeNull();
  });

  it('负数、文字、三位小数被拒绝', () => {
    expect(validateRecordAmount('-1')).toContain('格式不正确');
    expect(validateRecordAmount('abc')).toContain('格式不正确');
    expect(validateRecordAmount('1.234')).toContain('两位小数');
  });

  it('上限仍然生效', () => {
    expect(validateRecordAmount('999999999999.99')).toBeNull();
    expect(validateRecordAmount('1000000000000.00')).toContain('超出上限');
  });
});

describe('sanitizeAmountInput', () => {
  it('过滤文字、负号与多余符号', () => {
    expect(sanitizeAmountInput('abc-12.3')).toBe('12.3');
    expect(sanitizeAmountInput('-5')).toBe('5');
    expect(sanitizeAmountInput('1,000')).toBe('1000');
  });

  it('只保留第一个小数点并限制两位小数', () => {
    expect(sanitizeAmountInput('12.3456')).toBe('12.34');
    expect(sanitizeAmountInput('12.3.4')).toBe('12.34');
    expect(sanitizeAmountInput('..5')).toBe('0.5');
  });

  it('空字符串保持为空', () => {
    expect(sanitizeAmountInput('')).toBe('');
    expect(sanitizeAmountInput('abc')).toBe('');
  });
});

describe('validateName', () => {
  it('空值与超长被拒绝', () => {
    expect(validateName('', '成员名称')).toBe('成员名称不能为空');
    expect(validateName('   ', '成员名称')).toBe('成员名称不能为空');
    expect(validateName('a'.repeat(21), '成员名称')).toContain('20');
  });

  it('边界长度通过', () => {
    expect(validateName('a'.repeat(20), '成员名称')).toBeNull();
    expect(validateName('成员A', '成员名称')).toBeNull();
  });
});

describe('validateDate', () => {
  it('空值与格式错误被拒绝', () => {
    expect(validateDate('')).toBe('记录日期不能为空');
    expect(validateDate('2026-2-3')).toContain('YYYY-MM-DD');
    expect(validateDate('abc')).toContain('YYYY-MM-DD');
  });

  it('不存在的日期被拒绝', () => {
    expect(validateDate('2026-02-31')).toBe('记录日期不是有效日期');
    expect(validateDate('2023-02-29')).toBe('记录日期不是有效日期');
    expect(validateDate('2024-02-29')).toBeNull();
  });

  it('范围边界', () => {
    expect(validateDate('1969-12-31')).toContain('1970-01-01');
    expect(validateDate('2101-01-01')).toContain('2100-12-31');
    expect(validateDate('1970-01-01')).toBeNull();
    expect(validateDate('2100-12-31')).toBeNull();
  });
});

describe('validateNote', () => {
  it('100 字以内通过', () => {
    expect(validateNote('')).toBeNull();
    expect(validateNote('a'.repeat(100))).toBeNull();
  });

  it('超过 100 字被拒绝', () => {
    expect(validateNote('a'.repeat(101))).toBe('备注不能超过 100 个字符');
  });
});
