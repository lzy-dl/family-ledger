/**
 * 简易四则运算：支持 + - × ÷、小数与优先级，不使用 eval。
 * 返回 null 表示表达式非法或除数为 0。
 */
export function evaluateExpression(input: string): number | null {
  const expression = input.replace(/\s+/g, '').replace(/\*/g, '×').replace(/\//g, '÷');
  if (!expression) {
    return null;
  }
  const tokens = expression.match(/\d+(?:\.\d+)?|[+\-×÷]/g);
  if (!tokens || tokens.join('') !== expression) {
    return null;
  }

  let index = 0;
  const peek = () => (index < tokens.length ? tokens[index] : undefined);

  const parseNumber = (): number | null => {
    const token = peek();
    if (!token || !/^\d+(?:\.\d+)?$/.test(token)) {
      return null;
    }
    index += 1;
    return Number(token);
  };

  const parseTerm = (): number | null => {
    let value = parseNumber();
    if (value === null) {
      return null;
    }
    while (peek() === '×' || peek() === '÷') {
      const operator = tokens[index];
      index += 1;
      const right = parseNumber();
      if (right === null) {
        return null;
      }
      if (operator === '÷') {
        if (right === 0) {
          return null;
        }
        value /= right;
      } else {
        value *= right;
      }
    }
    return value;
  };

  const parseExpression = (): number | null => {
    let value = parseTerm();
    if (value === null) {
      return null;
    }
    while (peek() === '+' || peek() === '-') {
      const operator = tokens[index];
      index += 1;
      const right = parseTerm();
      if (right === null) {
        return null;
      }
      value = operator === '+' ? value + right : value - right;
    }
    return value;
  };

  const result = parseExpression();
  if (result === null || index !== tokens.length || !Number.isFinite(result)) {
    return null;
  }
  return result;
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatMoneyValue(value: number): string {
  return roundMoney(value).toFixed(2);
}
