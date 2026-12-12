import { formatMonthLabel } from '../lib/format';
import type { Member } from '../types';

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

export function MonthFilter({
  value,
  months,
  onChange,
}: {
  value: string;
  months: string[];
  onChange: (month: string) => void;
}) {
  return (
    <label className="month-filter">
      <span>月份</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">全部月份</option>
        {months.map((month) => (
          <option key={month} value={month}>
            {formatMonthLabel(month)}
          </option>
        ))}
      </select>
    </label>
  );
}
