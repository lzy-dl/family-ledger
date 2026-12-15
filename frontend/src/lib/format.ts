const currencyFormatter = new Intl.NumberFormat('zh-CN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** 金额展示：¥1,234.00 / -¥200.00，无效值按 ¥0.00 处理。 */
export function formatCurrency(value: number | string): string {
  const num = typeof value === 'string' ? Number(value) : value;
  if (!Number.isFinite(num)) {
    return '¥0.00';
  }
  const sign = num < 0 ? '-' : '';
  return `${sign}¥${currencyFormatter.format(Math.abs(num))}`;
}

/** 从 yyyy-MM-dd 中取出 yyyy-MM。 */
export function monthOf(date: string): string {
  return date.slice(0, 7);
}

/** 2026-12 → 2026年12月 */
export function formatMonthLabel(month: string): string {
  const [year, m] = month.split('-');
  if (!year || !m) {
    return month;
  }
  return `${year}年${Number(m)}月`;
}

/** 2026-12-01 → 12月1日 */
export function formatDateLabel(date: string): string {
  const [, m, d] = date.split('-');
  if (!m || !d) {
    return date;
  }
  return `${Number(m)}月${Number(d)}日`;
}

/** 用本地时区把 Date 转成 yyyy-MM-dd（不能用 toISOString，会跨时区）。 */
export function toISODate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function todayISO(): string {
  return toISODate(new Date());
}

/** 相对 `from` 偏移 days 天（本地时区），返回 yyyy-MM-dd。 */
export function addDaysISO(days: number, from = new Date()): string {
  return toISODate(new Date(from.getFullYear(), from.getMonth(), from.getDate() + days));
}

/** 系统日期的前一天（主页支出占比的默认基准日）。 */
export function previousDayISO(): string {
  return addDaysISO(-1);
}

/** 2026-12-01 → 2026年12月1日。 */
export function formatFullDate(date: string): string {
  const [year, month, day] = date.split('-');
  if (!year || !month || !day) {
    return date;
  }
  return `${year}年${Number(month)}月${Number(day)}日`;
}

export function currentMonth(): string {
  return monthOf(todayISO());
}

/** 从当前月往前推 count 个月，返回 yyyy-MM 列表（含当前月）。 */
export function recentMonths(count: number, from = new Date()): string[] {
  const months: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const d = new Date(from.getFullYear(), from.getMonth() - i, 1);
    months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  return months;
}

/** 百分比，用于进度条宽度；分母 <= 0 时返回 0。 */
export function percentOf(part: number, total: number): number {
  if (!Number.isFinite(part) || !Number.isFinite(total) || total <= 0) {
    return 0;
  }
  return Math.max(0, Math.min(100, (part / total) * 100));
}

/** 明细里出现过的月份，倒序去重。 */
export function collectMonths(dates: string[]): string[] {
  return Array.from(new Set(dates.map(monthOf))).sort().reverse();
}
