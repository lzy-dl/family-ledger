import type { Member } from '../types';

const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

/** 默认只提供 2026 年（个人使用，不保留更早年份）。 */
export const DEFAULT_YEARS = [2026];

export function MemberTabs({
  members,
  activeId,
  onChange,
}: {
  members: Member[];
  activeId: string | null;
  onChange: (id: string) => void;
}) {
  if (members.length === 0) {
    return null;
  }
  return (
    <div className="tabs" role="tablist" aria-label="家庭成员">
      {members.map((member) => (
        <button
          key={member.id}
          type="button"
          role="tab"
          aria-selected={member.id === activeId}
          className={`tab${member.id === activeId ? ' active' : ''}`}
          onClick={() => onChange(member.id)}
        >
          {member.name}
        </button>
      ))}
    </div>
  );
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

/** 某年某月的天数（month 为 1–12）。 */
export function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

/**
 * 年 / 月 / 日 三个下拉，替代系统原生日期输入框。
 * - mode="range"：切月时过去月落到月末、当月落到 currentDay，用于列表筛选与主页；
 * - mode="date"：只把日夹到该月实际天数，用于记录表单。
 */
export interface DateSelectsProps {
  /** yyyy-MM-dd */
  value: string;
  onChange: (value: string) => void;
  years?: number[];
  mode?: 'range' | 'date';
  /** range 模式下当月默认选中的日；不传取今天。 */
  currentDay?: number;
  /** 当月（今天所在月）可选到的最大日；不传则整月可选。 */
  currentMonthMaxDay?: number;
  /** 允许选择的最晚日期（yyyy-MM-dd）；不传则不限制未来日期。 */
  maxDate?: string;
  /** 无障碍标签前缀，如“筛选日期” → 筛选日期年 / 筛选日期月 / 筛选日期日。 */
  label?: string;
}

export function DateSelects({
  value,
  onChange,
  years = DEFAULT_YEARS,
  mode = 'date',
  currentDay,
  currentMonthMaxDay,
  maxDate,
  label = '日期',
}: DateSelectsProps) {
  const [year, month, day] = value.split('-').map(Number);
  const today = new Date();
  const todayYear = today.getFullYear();
  const todayMonth = today.getMonth() + 1;
  const todayDay = today.getDate();
  const [maxYear, maxMonth, maxDay] = (maxDate ?? '').split('-').map(Number);
  const hasMax = Boolean(maxDate);

  const limitOf = (targetYear: number, targetMonth: number): number => {
    let last = daysInMonth(targetYear, targetMonth);
    if (hasMax && targetYear === maxYear && targetMonth === maxMonth) {
      last = Math.min(last, maxDay);
    }
    if (targetYear === todayYear && targetMonth === todayMonth && currentMonthMaxDay) {
      last = Math.min(last, currentMonthMaxDay);
    }
    return last;
  };

  const resolveDay = (targetYear: number, targetMonth: number): number => {
    const limit = limitOf(targetYear, targetMonth);
    if (mode === 'range') {
      const isTodayMonth = targetYear === todayYear && targetMonth === todayMonth;
      return isTodayMonth ? Math.min(currentDay ?? todayDay, limit) : limit;
    }
    return Math.min(day, limit);
  };

  const emit = (targetYear: number, targetMonth: number, targetDay: number) => {
    onChange(`${targetYear}-${pad2(targetMonth)}-${pad2(targetDay)}`);
  };

  const yearOptions = (years.includes(year) ? years : [...years, year].sort((a, b) => a - b)).filter(
    (option) => !hasMax || option <= maxYear,
  );
  const monthOptions =
    hasMax && year === maxYear ? MONTHS.filter((option) => option <= maxMonth) : MONTHS;
  const limit = limitOf(year, month);
  const visibleDay = Math.min(day, limit);

  return (
    <div className="date-selects" role="group" aria-label={label}>
      <select
        aria-label={`${label}年`}
        value={year}
        onChange={(event) => {
          const nextYear = Number(event.target.value);
          emit(nextYear, month, resolveDay(nextYear, month));
        }}
      >
        {yearOptions.map((option) => (
          <option key={option} value={option}>
            {option} 年
          </option>
        ))}
      </select>
      <select
        aria-label={`${label}月`}
        value={month}
        onChange={(event) => {
          const nextMonth = Number(event.target.value);
          emit(year, nextMonth, resolveDay(year, nextMonth));
        }}
      >
        {monthOptions.map((option) => (
          <option key={option} value={option}>
            {option} 月
          </option>
        ))}
      </select>
      <select
        aria-label={`${label}日`}
        value={visibleDay}
        onChange={(event) => emit(year, month, Number(event.target.value))}
      >
        {Array.from({ length: limit }, (_, index) => index + 1).map((option) => (
          <option key={option} value={option}>
            {option} 日
          </option>
        ))}
      </select>
    </div>
  );
}
