import { describe, expect, it } from 'vitest';
import {
  collectMonths,
  currentMonth,
  formatCurrency,
  formatDateLabel,
  formatMonthLabel,
  monthOf,
  percentOf,
  recentMonths,
  toISODate,
  todayISO,
} from './format';

describe('formatCurrency', () => {
  it('格式化 0 与正数', () => {
    expect(formatCurrency(0)).toBe('¥0.00');
    expect(formatCurrency(1234.5)).toBe('¥1,234.50');
    expect(formatCurrency('12')).toBe('¥12.00');
  });

  it('负数带负号且金额取绝对值', () => {
    expect(formatCurrency(-200)).toBe('-¥200.00');
    expect(formatCurrency(-0.5)).toBe('-¥0.50');
  });

  it('非法值按 0 处理', () => {
    expect(formatCurrency('abc')).toBe('¥0.00');
    expect(formatCurrency(Number.NaN)).toBe('¥0.00');
    expect(formatCurrency(Number.POSITIVE_INFINITY)).toBe('¥0.00');
  });
});

describe('月份与日期', () => {
  it('monthOf 取前 7 位', () => {
    expect(monthOf('2026-12-05')).toBe('2026-12');
  });

  it('formatMonthLabel 输出中文月份', () => {
    expect(formatMonthLabel('2026-12')).toBe('2026年12月');
    expect(formatMonthLabel('2026-01')).toBe('2026年1月');
    expect(formatMonthLabel('bad')).toBe('bad');
  });

  it('formatDateLabel 输出月日', () => {
    expect(formatDateLabel('2026-12-05')).toBe('12月5日');
    expect(formatDateLabel('bad')).toBe('bad');
  });

  it('toISODate 用本地时区补零', () => {
    expect(toISODate(new Date(2026, 11, 5))).toBe('2026-12-05');
    expect(toISODate(new Date(2026, 0, 1))).toBe('2026-01-01');
  });

  it('todayISO 与 currentMonth 格式正确', () => {
    expect(todayISO()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(currentMonth()).toMatch(/^\d{4}-\d{2}$/);
    expect(currentMonth()).toBe(todayISO().slice(0, 7));
  });

  it('recentMonths 跨年倒推', () => {
    expect(recentMonths(3, new Date(2026, 0, 15))).toEqual(['2026-01', '2025-12', '2025-11']);
    expect(recentMonths(2, new Date(2026, 11, 1))).toEqual(['2026-12', '2026-11']);
  });
});

describe('percentOf', () => {
  it('正常比例', () => {
    expect(percentOf(5, 10)).toBe(50);
    expect(percentOf(10, 10)).toBe(100);
  });

  it('分母为 0 / 负数 / 非数字时返回 0', () => {
    expect(percentOf(5, 0)).toBe(0);
    expect(percentOf(5, -1)).toBe(0);
    expect(percentOf(Number.NaN, 10)).toBe(0);
  });

  it('结果夹在 0 到 100 之间', () => {
    expect(percentOf(-5, 10)).toBe(0);
    expect(percentOf(20, 10)).toBe(100);
  });
});

describe('collectMonths', () => {
  it('去重并倒序', () => {
    expect(collectMonths(['2026-12-01', '2026-11-30', '2026-12-05'])).toEqual([
      '2026-12',
      '2026-11',
    ]);
  });

  it('空数组返回空', () => {
    expect(collectMonths([])).toEqual([]);
  });
});
