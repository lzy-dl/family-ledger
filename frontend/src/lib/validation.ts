export const MAX_AMOUNT = 999999999999.99;

const AMOUNT_PATTERN = /^\d+(\.\d{1,2})?$/;

function validateAmountValue(raw: string, label: string, allowZero: boolean): string | null {
  const value = raw.trim();
  if (!value) {
    return `${label}不能为空`;
  }
  if (!AMOUNT_PATTERN.test(value)) {
    return `${label}格式不正确，最多两位小数`;
  }
  const num = Number(value);
  if (num < 0) {
    return `${label}不能为负数`;
  }
  if (!allowZero && num === 0) {
    return `${label}必须大于 0`;
  }
  if (num > MAX_AMOUNT) {
    return `${label}超出上限 999999999999.99`;
  }
  return null;
}

/** 收入 / 支出金额：必须大于 0。 */
export function validateAmount(raw: string, label = '金额'): string | null {
  return validateAmountValue(raw, label, false);
}

/** 期初余额：允许 0。 */
export function validateOpeningAmount(raw: string, label = '期初余额'): string | null {
  return validateAmountValue(raw, label, true);
}

export function validateName(raw: string, label: string): string | null {
  const value = raw.trim();
  if (!value) {
    return `${label}不能为空`;
  }
  if (value.length > 20) {
    return `${label}不能超过 20 个字符`;
  }
  return null;
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function validateDate(raw: string, label = '记录日期'): string | null {
  if (!raw) {
    return `${label}不能为空`;
  }
  if (!DATE_PATTERN.test(raw)) {
    return `${label}格式应为 YYYY-MM-DD`;
  }
  const [year, month, day] = raw.split('-').map(Number);
  const parsed = new Date(year, month - 1, day);
  if (parsed.getFullYear() !== year || parsed.getMonth() !== month - 1 || parsed.getDate() !== day) {
    return `${label}不是有效日期`;
  }
  if (raw < '1970-01-01' || raw > '2100-12-31') {
    return `${label}必须在 1970-01-01 至 2100-12-31 之间`;
  }
  return null;
}

export function validateNote(raw: string): string | null {
  if (raw.trim().length > 100) {
    return '备注不能超过 100 个字符';
  }
  return null;
}
